// ============================================================
// src/deepspeed/adaptive-precision.ts — Adaptive Precision (MoQ)
// مستوحى من Mixture of Quantization في DeepSpeed:
// اختيار ديناميكي لدقة النموذج حسب المهمة
// ============================================================

import { MODEL_REGISTRY, type LLMModelConfig } from '../types/llm';
import { logger } from '../lib/logger';

/**
 * مستوى الدقة — مثل quantization bits في MoQ
 * من 4-bit (أسرع وأرخص) إلى 16-bit (أبطأ وأغلى)
 */
export type PrecisionLevel = 'ultra_low' | 'low' | 'medium' | 'high' | 'ultra_high';

/**
 * ملف تعريف الدقة لكل مستوى
 */
interface PrecisionProfile {
  level: PrecisionLevel;
  /** مفتاح النموذج في MODEL_REGISTRY */
  modelKey: string;
  /** عدد البتات المعادل (للمقارنة مع quantization) */
  equivalentBits: number;
  /** الحد الأقصى للتوكنز */
  maxTokens: number;
  /** درجة الحرارة */
  temperature: number;
  /** تمكين Extended Thinking */
  enableThinking: boolean;
  /** ميزانية التفكير */
  thinkingBudget: number;
  /** التكلفة النسبية (1.0 = الأساس) */
  relativeCost: number;
}

/**
 * مقاييس المهمة — لتحديد الدقة المطلوبة
 */
export interface TaskMetrics {
  /** تعقيد اللغة (0-1) */
  linguisticComplexity: number;
  /** الحاجة للدقة (0-1) */
  precisionRequired: number;
  /** الحساسية للأخطاء (0-1) */
  errorSensitivity: number;
  /** الحاجة للإبداع (0-1) */
  creativityNeeded: number;
  /** طول الإخراج المتوقع */
  expectedOutputLength: number;
}

/**
 * نتيجة اختيار الدقة
 */
export interface PrecisionDecision {
  level: PrecisionLevel;
  profile: PrecisionProfile;
  confidence: number;
  reason: string;
  /** القيمة الخاصة (eigenvalue) — مقياس الحساسية */
  eigenvalue: number;
  /** هل يجب التبديل لدقة أعلى */
  shouldUpscale: boolean;
}

/**
 * سجل الأداء — لتتبع الجودة في كل مستوى
 */
interface PerformanceRecord {
  level: PrecisionLevel;
  quality: number;
  latencyMs: number;
  cost: number;
  timestamp: number;
}

/**
 * Adaptive Precision Selector — مستوحى من MoQ في DeepSpeed
 *
 * في DeepSpeed MoQ:
 * - يبدأ بـ 16-bit ويقلل تدريجياً حتى 4-8 bit
 * - يستخدم eigenvalue لقياس حساسية كل طبقة
 * - الطبقات الحساسة تبقى بدقة عالية
 * - الطبقات غير الحساسة تُضغط أكثر
 *
 * في Symbol AI:
 * - المهام البسيطة → Haiku (4-bit equivalent) — أسرع 10x
 * - المهام المعقدة → Sonnet (16-bit equivalent) — أعلى جودة
 * - التبديل الديناميكي حسب eigenvalue المهمة
 */
export class AdaptivePrecisionSelector {
  private profiles: Map<PrecisionLevel, PrecisionProfile> = new Map();
  private performanceHistory: PerformanceRecord[] = [];
  private eigenvalues: Map<PrecisionLevel, number[]> = new Map();

  constructor() {
    this.initializeProfiles();
  }

  /**
   * تهيئة ملفات الدقة — مثل quantization levels
   */
  private initializeProfiles(): void {
    this.profiles.set('ultra_low', {
      level: 'ultra_low',
      modelKey: 'claude-haiku',
      equivalentBits: 4,
      maxTokens: 500,
      temperature: 0.3,
      enableThinking: false,
      thinkingBudget: 0,
      relativeCost: 0.05,
    });

    this.profiles.set('low', {
      level: 'low',
      modelKey: 'claude-haiku',
      equivalentBits: 8,
      maxTokens: 2000,
      temperature: 0.5,
      enableThinking: false,
      thinkingBudget: 0,
      relativeCost: 0.1,
    });

    this.profiles.set('medium', {
      level: 'medium',
      modelKey: 'claude-sonnet',
      equivalentBits: 12,
      maxTokens: 4000,
      temperature: 0.5,
      enableThinking: false,
      thinkingBudget: 0,
      relativeCost: 0.5,
    });

    this.profiles.set('high', {
      level: 'high',
      modelKey: 'claude-sonnet',
      equivalentBits: 16,
      maxTokens: 8000,
      temperature: 0.3,
      enableThinking: true,
      thinkingBudget: 4000,
      relativeCost: 1.0,
    });

    this.profiles.set('ultra_high', {
      level: 'ultra_high',
      modelKey: 'claude-sonnet',
      equivalentBits: 16,
      maxTokens: 16000,
      temperature: 0.2,
      enableThinking: true,
      thinkingBudget: 8000,
      relativeCost: 2.0,
    });
  }

  /**
   * ★ اختيار الدقة المناسبة — Dynamic Precision Selection
   *
   * مثل MoQ scheduling:
   * 1. حساب eigenvalue المهمة (حساسية الدقة)
   * 2. مطابقة مع مستوى الدقة المناسب
   * 3. تعديل حسب الأداء التاريخي
   */
  selectPrecision(message: string, taskMetrics?: Partial<TaskMetrics>): PrecisionDecision {
    // حساب مقاييس المهمة
    const metrics = this.computeTaskMetrics(message, taskMetrics);

    // حساب eigenvalue — مقياس الحساسية
    const eigenvalue = this.computeEigenvalue(metrics);

    // اختيار المستوى الأساسي
    let level = this.eigenvalueToLevel(eigenvalue);

    // تعديل حسب الأداء التاريخي
    level = this.adjustByHistory(level, metrics);

    const profile = this.profiles.get(level)!;

    // تحديد ما إذا كان يجب الترقية
    const shouldUpscale = this.shouldUpscale(level, metrics);

    const decision: PrecisionDecision = {
      level,
      profile,
      confidence: this.computeConfidence(eigenvalue, level),
      reason: this.explainDecision(level, metrics, eigenvalue),
      eigenvalue,
      shouldUpscale,
    };

    // تسجيل eigenvalue
    const history = this.eigenvalues.get(level) || [];
    history.push(eigenvalue);
    if (history.length > 50) history.shift();
    this.eigenvalues.set(level, history);

    logger.debug({
      level,
      eigenvalue: eigenvalue.toFixed(3),
      model: profile.modelKey,
      thinking: profile.enableThinking,
    }, 'Precision selected');

    return decision;
  }

  /**
   * حساب مقاييس المهمة تلقائياً
   */
  private computeTaskMetrics(message: string, override?: Partial<TaskMetrics>): TaskMetrics {
    const lower = message.toLowerCase();
    const wordCount = message.split(/\s+/).length;

    // تعقيد لغوي
    const technicalTerms = (lower.match(/algorithm|api|database|model|architecture|system|خوارزمية|نظام|معمارية|بنية/gi) || []).length;
    const linguisticComplexity = Math.min(1.0, (wordCount / 50) * 0.5 + (technicalTerms / 5) * 0.5);

    // الحاجة للدقة
    const precisionIndicators = /بالضبط|تحديداً|دقيق|exactly|precise|specific|رقم|نسبة|percentage/i;
    const precisionRequired = precisionIndicators.test(lower) ? 0.8 : 0.4;

    // حساسية الأخطاء
    const criticalPatterns = /إنتاج|مالي|أمان|صحي|قانوني|production|financial|security|health|legal/i;
    const errorSensitivity = criticalPatterns.test(lower) ? 0.9 : 0.3;

    // الإبداع
    const creativePatterns = /ابتكر|فكرة|إبداع|تخيل|اقترح|create|imagine|suggest|brainstorm/i;
    const creativityNeeded = creativePatterns.test(lower) ? 0.8 : 0.2;

    // طول الإخراج المتوقع
    const longOutputPatterns = /اشرح بالتفصيل|قائمة|خطة شاملة|مقال|explain in detail|comprehensive|essay/i;
    const expectedOutputLength = longOutputPatterns.test(lower) ? 4000 : wordCount > 20 ? 2000 : 500;

    return {
      linguisticComplexity: override?.linguisticComplexity ?? linguisticComplexity,
      precisionRequired: override?.precisionRequired ?? precisionRequired,
      errorSensitivity: override?.errorSensitivity ?? errorSensitivity,
      creativityNeeded: override?.creativityNeeded ?? creativityNeeded,
      expectedOutputLength: override?.expectedOutputLength ?? expectedOutputLength,
    };
  }

  /**
   * ★ حساب Eigenvalue — مقياس الحساسية
   *
   * مثل eigenvalue في MoQ:
   * - eigenvalue عالي = المهمة حساسة للدقة (تحتاج دقة عالية)
   * - eigenvalue منخفض = يمكن ضغطها بأمان
   *
   * λ = w_1·complexity + w_2·precision + w_3·sensitivity + w_4·creativity
   */
  private computeEigenvalue(metrics: TaskMetrics): number {
    const eigenvalue = (
      metrics.linguisticComplexity * 0.25 +
      metrics.precisionRequired * 0.30 +
      metrics.errorSensitivity * 0.30 +
      metrics.creativityNeeded * 0.15
    );

    return Math.max(0, Math.min(1.0, eigenvalue));
  }

  /**
   * تحويل eigenvalue لمستوى دقة
   *
   * مثل MoQ scheduling:
   * - eigenvalue < 0.2 → ultra_low (4-bit)
   * - eigenvalue < 0.4 → low (8-bit)
   * - eigenvalue < 0.6 → medium (12-bit)
   * - eigenvalue < 0.8 → high (16-bit)
   * - eigenvalue >= 0.8 → ultra_high (16-bit + thinking)
   */
  private eigenvalueToLevel(eigenvalue: number): PrecisionLevel {
    if (eigenvalue < 0.2) return 'ultra_low';
    if (eigenvalue < 0.4) return 'low';
    if (eigenvalue < 0.6) return 'medium';
    if (eigenvalue < 0.8) return 'high';
    return 'ultra_high';
  }

  /**
   * تعديل المستوى حسب الأداء التاريخي
   */
  private adjustByHistory(level: PrecisionLevel, metrics: TaskMetrics): PrecisionLevel {
    const recentRecords = this.performanceHistory
      .filter(r => r.level === level)
      .slice(-10);

    if (recentRecords.length < 3) return level; // not enough data

    const avgQuality = recentRecords.reduce((s, r) => s + r.quality, 0) / recentRecords.length;

    // إذا الجودة ضعيفة مع هذا المستوى، ارفع الدقة
    if (avgQuality < 0.5 && level !== 'ultra_high') {
      const levels: PrecisionLevel[] = ['ultra_low', 'low', 'medium', 'high', 'ultra_high'];
      const currentIdx = levels.indexOf(level);
      return levels[currentIdx + 1];
    }

    return level;
  }

  /**
   * هل يجب ترقية الدقة أثناء التنفيذ
   */
  private shouldUpscale(level: PrecisionLevel, metrics: TaskMetrics): boolean {
    return level !== 'ultra_high' && metrics.errorSensitivity > 0.8;
  }

  /**
   * حساب الثقة في القرار
   */
  private computeConfidence(eigenvalue: number, level: PrecisionLevel): number {
    // أقوى الثقة عندما يكون eigenvalue بعيداً عن الحدود
    const boundaries = [0, 0.2, 0.4, 0.6, 0.8, 1.0];
    let minDistance = 1.0;

    for (const b of boundaries) {
      minDistance = Math.min(minDistance, Math.abs(eigenvalue - b));
    }

    return Math.min(1.0, 0.5 + minDistance * 5);
  }

  /**
   * شرح قرار الدقة
   */
  private explainDecision(level: PrecisionLevel, metrics: TaskMetrics, eigenvalue: number): string {
    const reasons: string[] = [];

    if (metrics.errorSensitivity > 0.7) reasons.push('مهمة حساسة للأخطاء');
    if (metrics.linguisticComplexity > 0.6) reasons.push('تعقيد لغوي عالي');
    if (metrics.creativityNeeded > 0.6) reasons.push('تحتاج إبداع');
    if (metrics.precisionRequired > 0.7) reasons.push('تحتاج دقة عالية');
    if (eigenvalue < 0.3) reasons.push('مهمة بسيطة — ضغط آمن');

    return reasons.length > 0 ? reasons.join(', ') : 'مستوى افتراضي';
  }

  /**
   * تسجيل نتيجة الأداء — لتحسين القرارات المستقبلية
   */
  recordPerformance(level: PrecisionLevel, quality: number, latencyMs: number, cost: number): void {
    this.performanceHistory.push({
      level,
      quality,
      latencyMs,
      cost,
      timestamp: Date.now(),
    });

    if (this.performanceHistory.length > 200) {
      this.performanceHistory.shift();
    }
  }

  /**
   * الحصول على ملف دقة معين
   */
  getProfile(level: PrecisionLevel): PrecisionProfile | undefined {
    return this.profiles.get(level);
  }

  /**
   * إحصائيات التكلفة المقدرة
   */
  getCostSavingsEstimate(): { avgCostReduction: number; avgPrecision: string } {
    if (this.performanceHistory.length === 0) {
      return { avgCostReduction: 0, avgPrecision: 'medium' };
    }

    const avgCost = this.performanceHistory.reduce((s, r) => s + r.cost, 0) / this.performanceHistory.length;
    const highCostProfile = this.profiles.get('high')!;
    const avgCostReduction = 1 - (avgCost / Math.max(0.001, highCostProfile.relativeCost));

    // Most common precision level
    const levelCounts = new Map<PrecisionLevel, number>();
    for (const r of this.performanceHistory) {
      levelCounts.set(r.level, (levelCounts.get(r.level) || 0) + 1);
    }
    const avgPrecision = [...levelCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'medium';

    return { avgCostReduction, avgPrecision };
  }
}
