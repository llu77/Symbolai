// ============================================================
// src/core/intent-router.ts — Intent Classification
// ============================================================

import type { RequestId } from '../types/core';
import type { ContextWindow } from '../types/memory';
import type { ReasoningStrategy } from '../types/reasoning';
import { LLMManager } from '../llm/llm-manager';
import { logger } from '../lib/logger';

export interface Intent {
  type: 'general_chat' | 'data_analysis' | 'question' | 'task' | 'creative' | 'debug';
  complexity: 'simple' | 'moderate' | 'complex';
  needsReasoning: boolean;
  needsTools: string[];
  needsWebSearch: boolean;
  reasoningStrategy: ReasoningStrategy;
  entities: Record<string, unknown>;
}

export class IntentRouter {
  constructor(private llm: LLMManager | null) {}

  async classify(
    message: string,
    context: ContextWindow | null,
    requestId: RequestId
  ): Promise<Intent> {
    // Fast heuristic classification (no LLM call needed for simple cases)
    const lower = message.toLowerCase();
    const wordCount = message.split(/\s+/).length;

    // Simple greetings
    if (wordCount <= 5 && /^(مرحب|سلام|هلا|أهلا|hi|hello|hey)/i.test(lower)) {
      return {
        type: 'general_chat',
        complexity: 'simple',
        needsReasoning: false,
        needsTools: [],
        needsWebSearch: false,
        reasoningStrategy: 'chain_of_thought',
        entities: {},
      };
    }

    // Data analysis patterns
    if (/حلل|أداء|إيراد|تقرير|فرع|revenue|analytics|report/i.test(lower)) {
      return {
        type: 'data_analysis',
        complexity: 'complex',
        needsReasoning: true,
        needsTools: this.detectManusTools(lower),
        needsWebSearch: false,
        reasoningStrategy: 'decomposition',
        entities: this.extractEntities(lower),
      };
    }

    // Questions
    if (/لماذا|كيف|ما هو|ما هي|هل|وضح|اشرح|why|how|what/i.test(lower)) {
      return {
        type: 'question',
        complexity: wordCount > 20 ? 'complex' : 'moderate',
        needsReasoning: wordCount > 10,
        needsTools: [],
        needsWebSearch: /أحدث|جديد|2024|2025|2026|latest|recent/i.test(lower),
        reasoningStrategy: this.selectReasoningStrategy(lower),
        entities: {},
      };
    }

    // Creative
    if (/فكرة|ابتكر|صمم|اكتب|أنشئ|create|design|write/i.test(lower)) {
      return {
        type: 'creative',
        complexity: 'moderate',
        needsReasoning: true,
        needsTools: [],
        needsWebSearch: false,
        reasoningStrategy: 'first_principles',
        entities: {},
      };
    }

    // Debug
    if (/خطأ|bug|error|مشكلة|لا يعمل|fix|debug/i.test(lower)) {
      return {
        type: 'debug',
        complexity: 'complex',
        needsReasoning: true,
        needsTools: [],
        needsWebSearch: true,
        reasoningStrategy: 'chain_of_thought',
        entities: {},
      };
    }

    // Default
    return {
      type: 'general_chat',
      complexity: wordCount > 30 ? 'complex' : 'moderate',
      needsReasoning: wordCount > 15,
      needsTools: [],
      needsWebSearch: false,
      reasoningStrategy: 'chain_of_thought',
      entities: {},
    };
  }

  private detectManusTools(text: string): string[] {
    const tools: string[] = [];
    if (/إيراد|revenue/i.test(text)) tools.push('manus_get_revenue');
    if (/حجز|موعد|appointment|booking/i.test(text)) tools.push('manus_get_appointments');
    if (/تحليل|analytics/i.test(text)) tools.push('manus_get_analytics');
    if (/عميل|customer/i.test(text)) tools.push('manus_get_customer');
    return tools;
  }

  private extractEntities(text: string): Record<string, unknown> {
    const entities: Record<string, unknown> = {};
    if (/طويق|tuwaiq/i.test(text)) entities.branch = 'tuwaiq';
    if (/لبن|laban/i.test(text)) entities.branch = 'laban';
    if (/هذا الشهر|this month/i.test(text)) entities.period = 'this_month';
    if (/هذا الأسبوع|this week/i.test(text)) entities.period = 'this_week';
    return entities;
  }

  private selectReasoningStrategy(text: string): ReasoningStrategy {
    if (/لماذا|ما السبب|كيف حدث/i.test(text)) return 'chain_of_thought';
    if (/أيهما|مقارنة|اختيار|أفضل/i.test(text)) return 'tree_of_thought';
    if (/علمني|اشرح|ما معنى/i.test(text)) return 'socratic';
    if (/راجع|قيّم|نقد/i.test(text)) return 'devils_advocate';
    if (/ابتكر|من الصفر|حل جديد/i.test(text)) return 'first_principles';
    if (/مشروع|نظام|خطة|صمم/i.test(text)) return 'decomposition';
    return 'chain_of_thought';
  }
}
