// ============================================================
// src/proactive/proactive-engine.ts — Proactive Intelligence
// ============================================================

import type { Message, ProactiveAction } from '../types/core';
import type { MemoryEntry } from '../types/memory';
import { LLMManager } from '../llm/llm-manager';
import { z } from 'zod';
import { logger } from '../lib/logger';
import type { RequestId } from '../types/core';

const ProactiveDecisionSchema = z.object({
  action: z.enum([
    'clarifying_question', 'suggestion', 'warning',
    'connection', 'summary', 'follow_up', 'none'
  ]),
  content: z.string(),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
});

interface ProactiveContext {
  currentMessage: string;
  conversationHistory: Message[];
  memories: MemoryEntry[];
  previousTopics: string[];
}

export class ProactiveEngine {
  constructor(private llm: LLMManager) {}

  async evaluate(context: ProactiveContext): Promise<ProactiveAction> {
    // Quick check: long conversation → summary
    if (context.conversationHistory.length > 0 && context.conversationHistory.length % 15 === 0) {
      return {
        type: 'summary',
        content: 'دعني ألخص ما ناقشناه حتى الآن...',
        confidence: 0.9,
        reasoning: 'المحادثة طويلة وتحتاج تلخيص',
      };
    }

    try {
      const response = await this.llm.chat({
        model: 'claude-haiku',
        systemPrompt: `أنت محرك المبادرة لـ Symbol AI.
حلل الرسالة والسياق وقرر: هل يجب أن يبادر Symbol بشيء؟

القرارات الممكنة:
- clarifying_question: السؤال غامض أو يحتمل تفسيرات
- suggestion: هناك فرصة لاقتراح مفيد
- warning: تناقض مع معلومات سابقة أو خطر محتمل
- connection: الموضوع مرتبط بمحادثة/ذاكرة سابقة
- follow_up: يمكن متابعة موضوع سابق لم يكتمل
- none: لا حاجة للمبادرة

أجب بـ JSON فقط: {"action":"...", "content":"...", "confidence":0.X, "reasoning":"..."}`,
        messages: [{
          role: 'user',
          content: `الرسالة: "${context.currentMessage}"

آخر ${Math.min(3, context.conversationHistory.length)} رسائل:
${context.conversationHistory.slice(-3).map(m => `[${m.role}]: ${m.content.substring(0, 100)}`).join('\n')}

ذاكرة ذات صلة:
${context.memories.slice(0, 5).map(m => `- ${m.content}`).join('\n') || 'لا توجد'}

مواضيع سابقة:
${context.previousTopics.slice(0, 5).join(', ') || 'لا توجد'}

أجب بـ JSON فقط.`,
        }],
        maxTokens: 300,
        requestId: 'proactive' as RequestId,
      });

      const cleaned = response.content.replace(/```json\s*/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      const validated = ProactiveDecisionSchema.parse(parsed);

      return {
        type: validated.action as ProactiveAction['type'],
        content: validated.content,
        confidence: validated.confidence,
        reasoning: validated.reasoning,
      };
    } catch (err) {
      logger.warn({ err }, 'Proactive evaluation failed');
      return { type: 'suggestion', content: '', confidence: 0, reasoning: 'فشل التقييم' };
    }
  }
}
