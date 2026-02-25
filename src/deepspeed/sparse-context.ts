// ============================================================
// src/deepspeed/sparse-context.ts — Sparse Context Manager
// مستوحى من DeepSpeed Sparse Attention:
// تسلسلات 10x أطول مع تنفيذ 6x أسرع
// ============================================================

import type { Message } from '../types/core';
import { estimateTokens } from '../lib/utils';
import { logger } from '../lib/logger';

/**
 * نمط الانتباه المتفرق — Sparse Attention Pattern
 */
export type AttentionPattern = 'local' | 'global' | 'random' | 'strided';

/**
 * كتلة انتباه — مثل block في Sparse Attention
 */
interface AttentionBlock {
  startIdx: number;
  endIdx: number;
  pattern: AttentionPattern;
  score: number; // أهمية الكتلة
}

/**
 * إعدادات السياق المتفرق
 */
interface SparseConfig {
  /** حجم النافذة المحلية — local attention window */
  localWindowSize: number;
  /** عدد التوكنز العالمية — global summary tokens */
  globalTokenCount: number;
  /** نسبة الانتباه العشوائي */
  randomAttentionRatio: number;
  /** حجم الكتلة — block size */
  blockSize: number;
}

/**
 * نتيجة السياق المتفرق
 */
export interface SparseContextResult {
  /** الرسائل المختارة */
  selectedMessages: Message[];
  /** ملخص الرسائل المحذوفة */
  summaryTokens: string[];
  /** التوكنز الأصلية */
  originalTokens: number;
  /** التوكنز بعد التحسين */
  sparseTokens: number;
  /** نسبة التحسين */
  sparsityRatio: number;
  /** الأنماط المستخدمة */
  patternsUsed: AttentionPattern[];
}

/**
 * Sparse Context Manager — مستوحى من DeepSpeed Sparse Attention
 *
 * في DeepSpeed:
 * - Dense attention: O(n²) ذاكرة وحساب
 * - Sparse attention: O(wn) حيث w < n — تقليل جذري
 * - أنماط: local (أقرب الجيران), global (ملخصات), random (تنوع)
 * - النتيجة: 10x أطول تسلسلات، 6x أسرع
 *
 * في Symbol AI:
 * - محادثات طويلة (100+ رسالة) تستنفد السياق
 * - نطبق sparse attention لاختيار أهم الرسائل
 * - Local: آخر N رسالة (السياق القريب)
 * - Global: ملخصات المحادثة (النقاط الرئيسية)
 * - Random: عينات عشوائية (لتغطية الموضوعات)
 */
export class SparseContextManager {
  private config: SparseConfig;

  constructor(config?: Partial<SparseConfig>) {
    this.config = {
      localWindowSize: config?.localWindowSize ?? 8,
      globalTokenCount: config?.globalTokenCount ?? 3,
      randomAttentionRatio: config?.randomAttentionRatio ?? 0.1,
      blockSize: config?.blockSize ?? 4,
    };
  }

  /**
   * ★ تطبيق Sparse Attention على تاريخ المحادثة
   *
   * بدلاً من إرسال كل الرسائل (O(n²) attention):
   * 1. Local: آخر localWindowSize رسالة — أهم سياق
   * 2. Global: ملخصات summary tokens — النقاط الرئيسية
   * 3. Random: عينات من الرسائل القديمة — تغطية
   *
   * هذا يحول O(n²) → O(wn) حيث w = local + global + random
   */
  applySparseAttention(
    messages: Message[],
    maxTokenBudget: number,
  ): SparseContextResult {
    const originalTokens = messages.reduce((s, m) => s + estimateTokens(m.content), 0);

    // إذا كانت الرسائل قليلة، لا حاجة للتفريق
    if (messages.length <= this.config.localWindowSize) {
      return {
        selectedMessages: messages,
        summaryTokens: [],
        originalTokens,
        sparseTokens: originalTokens,
        sparsityRatio: 0,
        patternsUsed: ['local'],
      };
    }

    const blocks = this.createAttentionBlocks(messages);
    const selected: Message[] = [];
    const summaryTokens: string[] = [];
    const patternsUsed = new Set<AttentionPattern>();
    let usedTokens = 0;

    // 1. LOCAL — آخر N رسالة (أعلى أولوية)
    const localStart = Math.max(0, messages.length - this.config.localWindowSize);
    for (let i = localStart; i < messages.length; i++) {
      const tokens = estimateTokens(messages[i].content);
      if (usedTokens + tokens <= maxTokenBudget) {
        selected.push(messages[i]);
        usedTokens += tokens;
        patternsUsed.add('local');
      }
    }

    // 2. GLOBAL — ملخصات من كتل مبكرة (summary tokens)
    const globalBlocks = blocks
      .filter(b => b.pattern === 'global')
      .sort((a, b) => b.score - a.score)
      .slice(0, this.config.globalTokenCount);

    for (const block of globalBlocks) {
      const blockMessages = messages.slice(block.startIdx, block.endIdx + 1);
      const summary = this.createBlockSummary(blockMessages);
      const summaryTokenCount = estimateTokens(summary);

      if (usedTokens + summaryTokenCount <= maxTokenBudget) {
        summaryTokens.push(summary);
        usedTokens += summaryTokenCount;
        patternsUsed.add('global');
      }
    }

    // 3. RANDOM — عينات عشوائية من الرسائل القديمة
    const randomCount = Math.floor(messages.length * this.config.randomAttentionRatio);
    const randomIndices = this.selectRandomIndices(
      0, localStart, randomCount, messages.length
    );

    for (const idx of randomIndices) {
      const tokens = estimateTokens(messages[idx].content);
      if (usedTokens + tokens <= maxTokenBudget) {
        // تجنب التكرار
        if (!selected.find(m => m.id === messages[idx].id)) {
          selected.push(messages[idx]);
          usedTokens += tokens;
          patternsUsed.add('random');
        }
      }
    }

    // ترتيب حسب الزمن الأصلي
    selected.sort((a, b) => {
      const idxA = messages.findIndex(m => m.id === a.id);
      const idxB = messages.findIndex(m => m.id === b.id);
      return idxA - idxB;
    });

    const sparseTokens = usedTokens;
    const sparsityRatio = originalTokens > 0 ? 1 - (sparseTokens / originalTokens) : 0;

    logger.debug({
      original: messages.length,
      selected: selected.length,
      summaries: summaryTokens.length,
      sparsity: (sparsityRatio * 100).toFixed(1) + '%',
    }, 'Sparse attention applied');

    return {
      selectedMessages: selected,
      summaryTokens,
      originalTokens,
      sparseTokens,
      sparsityRatio,
      patternsUsed: [...patternsUsed],
    };
  }

  /**
   * إنشاء كتل الانتباه — Attention Blocks
   *
   * مثل block-sparse computation في DeepSpeed:
   * كل كتلة من الرسائل تحصل على نمط وأهمية
   */
  private createAttentionBlocks(messages: Message[]): AttentionBlock[] {
    const blocks: AttentionBlock[] = [];
    const blockSize = this.config.blockSize;

    for (let i = 0; i < messages.length; i += blockSize) {
      const endIdx = Math.min(i + blockSize - 1, messages.length - 1);
      const blockMessages = messages.slice(i, endIdx + 1);

      // حساب أهمية الكتلة
      const score = this.calculateBlockScore(blockMessages, i, messages.length);

      // تحديد النمط
      let pattern: AttentionPattern;
      if (i >= messages.length - this.config.localWindowSize) {
        pattern = 'local'; // كتل أخيرة — محلية
      } else if (score > 0.6) {
        pattern = 'global'; // كتل مهمة — عالمية
      } else {
        pattern = 'strided'; // كتل عادية — متخطية
      }

      blocks.push({ startIdx: i, endIdx, pattern, score });
    }

    return blocks;
  }

  /**
   * حساب أهمية الكتلة — Block Importance Score
   */
  private calculateBlockScore(blockMessages: Message[], blockStart: number, totalMessages: number): number {
    let score = 0;

    // 1. موضع الكتلة — الأحدث أهم
    const recency = blockStart / Math.max(1, totalMessages);
    score += recency * 0.3;

    // 2. تنوع الأدوار — كتلة فيها user + assistant أهم
    const roles = new Set(blockMessages.map(m => m.role));
    score += roles.size > 1 ? 0.2 : 0;

    // 3. طول المحتوى — محتوى أطول = أكثر معلومات
    const avgLength = blockMessages.reduce((s, m) => s + m.content.length, 0) / blockMessages.length;
    score += Math.min(0.3, avgLength / 500);

    // 4. علامات أهمية — أسئلة، قرارات، أخطاء
    const importanceMarkers = /\?|؟|مهم|خطأ|قرار|important|error|decision/i;
    const hasImportance = blockMessages.some(m => importanceMarkers.test(m.content));
    score += hasImportance ? 0.2 : 0;

    return Math.min(1.0, score);
  }

  /**
   * إنشاء ملخص كتلة — Block Summary (Global Token)
   *
   * مثل global summary tokens في DeepSpeed Sparse Attention:
   * كتلة كاملة تُلخص في "summary token" واحد
   */
  private createBlockSummary(messages: Message[]): string {
    if (messages.length === 0) return '';

    const parts: string[] = [];

    for (const msg of messages) {
      const role = msg.role === 'user' ? 'المستخدم' : 'المساعد';
      const truncated = msg.content.substring(0, 80);
      parts.push(`${role}: ${truncated}${msg.content.length > 80 ? '...' : ''}`);
    }

    return `[ملخص سابق] ${parts.join(' | ')}`;
  }

  /**
   * اختيار عشوائي لمؤشرات — Random Index Selection
   */
  private selectRandomIndices(start: number, end: number, count: number, seed: number): number[] {
    if (end <= start) return [];

    const indices: number[] = [];
    const range = end - start;
    const actualCount = Math.min(count, range);

    // Deterministic selection using stride
    const stride = Math.max(1, Math.floor(range / actualCount));
    for (let i = start; i < end && indices.length < actualCount; i += stride) {
      indices.push(i);
    }

    return indices;
  }
}
