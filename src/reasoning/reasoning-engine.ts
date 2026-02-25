// ============================================================
// src/reasoning/reasoning-engine.ts — محرك التفكير
// ============================================================

import { z } from 'zod';
import type { RequestId } from '../types/core';
import type { LLMResponse } from '../types/llm';
import type { KnowledgeResult } from '../types/knowledge';
import type { Message } from '../types/core';
import type { ReasoningStrategy } from '../types/reasoning';
import { LLMManager } from '../llm/llm-manager';
import { logger } from '../lib/logger';

const ReasoningOutputSchema = z.object({
  steps: z.array(z.object({
    step: z.number(),
    type: z.enum(['observe', 'hypothesize', 'analyze', 'conclude', 'question']),
    content: z.string(),
    confidence: z.number().min(0).max(1),
  })).optional().default([]),
  conclusion: z.string().optional().default(''),
  confidence: z.number().min(0).max(1).optional().default(0.5),
  followUpQuestions: z.array(z.string()).optional().default([]),
  uncertainties: z.array(z.string()).optional().default([]),
}).passthrough();

export interface ReasoningResult {
  strategy: ReasoningStrategy;
  steps: z.infer<typeof ReasoningOutputSchema>['steps'];
  conclusion: string;
  confidence: number;
  uncertainties: string[];
  followUpQuestions: string[];
  rawThinking?: string;
}

export class ReasoningEngine {
  constructor(private llm: LLMManager) {}

  async reason(
    message: string,
    context: { kbResults: KnowledgeResult[]; history: Message[] },
    requestId: RequestId,
    forceStrategy?: ReasoningStrategy,
  ): Promise<ReasoningResult> {
    const strategy = forceStrategy || this.selectStrategy(message);

    logger.info({ strategy, requestId }, 'Reasoning started');

    const response = await this.llm.chat({
      model: 'claude-sonnet',
      systemPrompt: this.buildSystemPrompt(strategy),
      messages: [{
        role: 'user',
        content: this.buildPrompt(strategy, message, context),
      }],
      thinking: { enabled: true, budgetTokens: 8000 },
      requestId,
    });

    return this.parseWithFallback(response, strategy);
  }

  selectStrategy(message: string): ReasoningStrategy {
    const lower = message.toLowerCase();
    const patterns: [RegExp, ReasoningStrategy][] = [
      [/لماذا|ما السبب|كيف حدث|ما العلاقة/, 'chain_of_thought'],
      [/أيهما|مقارنة|اختيار|أفضل خيار|قرار/, 'tree_of_thought'],
      [/علمني|اشرح لي|ما معنى|وضح/, 'socratic'],
      [/راجع|قيّم|ما رأيك في|نقد|تحليل نقدي/, 'devils_advocate'],
      [/ابتكر|من الصفر|حل جديد|إبداع/, 'first_principles'],
      [/مثل|يشبه|شبّه لي|مقارنة مع مجال/, 'analogical'],
      [/مشروع|نظام كبير|خطة شاملة|صمم|بنية/, 'decomposition'],
    ];

    for (const [pattern, strategy] of patterns) {
      if (pattern.test(lower)) return strategy;
    }
    return 'chain_of_thought';
  }

  private buildSystemPrompt(strategy: ReasoningStrategy): string {
    return `أنت محرك التفكير الداخلي لـ Symbol AI.
مهمتك: تحليل عميق للسؤال باستخدام استراتيجية "${strategy}".

قواعد صارمة:
1. فكر بعمق حقيقي — لا تقدم إجابات سطحية
2. حدد ما تعرفه وما لا تعرفه بصراحة
3. قيّم ثقتك في كل خطوة (0-1)
4. اقترح أسئلة متابعة إذا السياق ناقص
5. أجب بـ JSON صالح — لا نص قبله ولا بعده

الشكل المطلوب:
{
  "steps": [{"step": 1, "type": "observe|hypothesize|analyze|conclude|question", "content": "...", "confidence": 0.X}],
  "conclusion": "الاستنتاج النهائي",
  "confidence": 0.X,
  "followUpQuestions": ["..."],
  "uncertainties": ["..."]
}`;
  }

  private buildPrompt(
    strategy: ReasoningStrategy,
    message: string,
    context: { kbResults: KnowledgeResult[]; history: Message[] },
  ): string {
    const kbContext = context.kbResults.length > 0
      ? '\n\nالسياق المعرفي المتاح:\n' + context.kbResults.map(r => `- ${r.document.content.substring(0, 200)}`).join('\n')
      : '';

    const strategyInstructions: Record<ReasoningStrategy, string> = {
      chain_of_thought: 'فكّر خطوة بخطوة. كل خطوة مبنية على السابقة.',
      tree_of_thought: 'استكشف 2-3 مسارات مختلفة للإجابة، قيّم كلاً منها، واختر الأفضل.',
      socratic: 'صغ أسئلة متدرجة تقود المستخدم للفهم بدلاً من إعطاء الإجابة مباشرة.',
      first_principles: 'أزل كل الافتراضات. ما الحقائق الثابتة؟ أعد بناء الحل من الصفر.',
      decomposition: 'فكك المشكلة لمكونات. حدد التبعيات. رتب التنفيذ.',
      devils_advocate: 'تحدَّ الفكرة. ما الافتراضات المخفية؟ ما أسوأ سيناريو؟ ما البدائل؟',
      analogical: 'ابحث عن تشبيهات قوية من مجالات مختلفة تساعد في الفهم.',
    };

    return `الاستراتيجية: ${strategy}
التعليمات: ${strategyInstructions[strategy]}

السؤال: "${message}"
${kbContext}

أجب بـ JSON فقط.`;
  }

  private parseWithFallback(response: LLMResponse, strategy: ReasoningStrategy): ReasoningResult {
    // Attempt 1: Direct JSON parse
    try {
      const cleaned = response.content
        .replace(/```json\s*/g, '')
        .replace(/```\s*/g, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      const validated = ReasoningOutputSchema.parse(parsed);

      return {
        strategy,
        steps: validated.steps,
        conclusion: validated.conclusion,
        confidence: validated.confidence,
        uncertainties: validated.uncertainties,
        followUpQuestions: validated.followUpQuestions,
        rawThinking: response.thinking,
      };
    } catch (_parseError) {
      logger.warn('Reasoning JSON parse failed — trying extraction');
    }

    // Attempt 2: Extract JSON from text
    try {
      const jsonMatch = response.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        const validated = ReasoningOutputSchema.parse(parsed);
        return {
          strategy,
          ...validated,
          rawThinking: response.thinking,
        };
      }
    } catch { /* continue to fallback */ }

    // Fallback: Use content as-is
    return {
      strategy,
      steps: [{
        step: 1,
        type: 'analyze' as const,
        content: response.content,
        confidence: 0.5,
      }],
      conclusion: response.content,
      confidence: 0.5,
      uncertainties: ['لم أتمكن من هيكلة التفكير — هذا هو التحليل الخام'],
      followUpQuestions: [],
      rawThinking: response.thinking,
    };
  }
}
