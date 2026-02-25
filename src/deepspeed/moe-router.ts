// ============================================================
// src/deepspeed/moe-router.ts — Mixture of Experts Router
// مستوحى من DeepSpeed-MoE: توجيه ذكي للطلبات عبر خبراء متخصصين
// تقليل تكلفة المعالجة 5x عبر التنشيط المتفرق (sparse activation)
// ============================================================

import type { ReasoningStrategy } from '../types/reasoning';
import { logger } from '../lib/logger';
import { estimateTokens } from '../lib/utils';

/**
 * خبير متخصص — مثل expert في DeepSpeed-MoE
 * كل خبير لديه مجال تخصص ومعالجة مختلفة
 */
export interface Expert {
  id: string;
  name: string;
  domain: string;
  /** وزن البوابة الأولي — يتعلم مع الوقت */
  gateWeight: number;
  /** الاستراتيجيات المدعومة */
  strategies: ReasoningStrategy[];
  /** الكلمات المفتاحية للتنشيط */
  activationPatterns: RegExp[];
  /** نموذج LLM المفضل */
  preferredModel: string;
  /** حد أقصى للتوكنز */
  maxTokenBudget: number;
  /** درجة حرارة LLM المفضلة */
  temperature: number;
  /** عدد مرات التنشيط — للتعلم */
  activationCount: number;
  /** متوسط جودة الاستجابة */
  avgQuality: number;
}

/**
 * نتيجة البوابة — مثل gating function في MoE
 */
export interface GatingResult {
  /** الخبير المختار (top-1) */
  primaryExpert: Expert;
  /** خبير احتياطي (top-2) للاسترجاع */
  fallbackExpert: Expert | null;
  /** درجة البوابة — مدى ملاءمة الخبير */
  gateScore: number;
  /** جميع الدرجات لكل خبير */
  allScores: Map<string, number>;
  /** هل تم تنشيط أكثر من خبير (top-k > 1)؟ */
  multiExpertActivated: boolean;
  /** عدد الخبراء المفعلين */
  activeExpertCount: number;
}

/**
 * إحصائيات التحميل — مثل load balancing في DeepSpeed-MoE
 */
export interface LoadBalanceStats {
  totalRequests: number;
  expertDistribution: Record<string, number>;
  imbalanceFactor: number;
  /** أكثر خبير تحميلاً */
  hottestExpert: string;
  /** أقل خبير تحميلاً */
  coldestExpert: string;
}

/**
 * MoE Router — Mixture of Experts للتوجيه الذكي
 *
 * مستوحى من DeepSpeed-MoE:
 * - Top-1 gating: ينشط خبير واحد فقط لكل طلب (مثل 1.3B+MoE-128)
 * - حسابات الطلب تبقى بحجم النموذج الأساسي
 * - تخفيض تكلفة 5x مع الحفاظ على الجودة
 * - load balancing لتوزيع الحمل بالتساوي
 */
export class MoERouter {
  private experts: Expert[] = [];
  private routingHistory: Map<string, { expertId: string; quality: number }[]> = new Map();
  private auxiliaryLossWeight = 0.01; // وزن خسارة التوازن

  constructor() {
    this.initializeExperts();
  }

  /**
   * تهيئة الخبراء المتخصصين
   * مثل إضافة 128 expert على كل طبقة feedforward ثانية
   */
  private initializeExperts(): void {
    this.experts = [
      {
        id: 'expert_analytical',
        name: 'المحلل العميق',
        domain: 'analysis',
        gateWeight: 1.0,
        strategies: ['chain_of_thought', 'decomposition', 'first_principles'],
        activationPatterns: [
          /حلل|تحليل|تفكيك|analysis|analyze|breakdown/i,
          /لماذا|ما السبب|كيف حدث|why|how|cause/i,
          /مقارنة|compare|versus|مقابل/i,
        ],
        preferredModel: 'claude-sonnet',
        maxTokenBudget: 8000,
        temperature: 0.3,
        activationCount: 0,
        avgQuality: 0.7,
      },
      {
        id: 'expert_creative',
        name: 'المبتكر',
        domain: 'creative',
        gateWeight: 1.0,
        strategies: ['first_principles', 'analogical', 'tree_of_thought'],
        activationPatterns: [
          /ابتكر|إبداع|فكرة|create|innovate|imagine/i,
          /صمم|تصميم|design|prototype/i,
          /اكتب|قصة|محتوى|write|story|content/i,
        ],
        preferredModel: 'claude-sonnet',
        maxTokenBudget: 6000,
        temperature: 0.8,
        activationCount: 0,
        avgQuality: 0.7,
      },
      {
        id: 'expert_data',
        name: 'خبير البيانات',
        domain: 'data',
        gateWeight: 1.0,
        strategies: ['decomposition', 'chain_of_thought'],
        activationPatterns: [
          /بيانات|data|إحصائيات|statistics/i,
          /إيراد|revenue|أرباح|profit|مبيعات|sales/i,
          /تقرير|report|dashboard|لوحة/i,
          /فرع|branch|طويق|لبن/i,
        ],
        preferredModel: 'claude-sonnet',
        maxTokenBudget: 6000,
        temperature: 0.2,
        activationCount: 0,
        avgQuality: 0.7,
      },
      {
        id: 'expert_code',
        name: 'خبير البرمجة',
        domain: 'code',
        gateWeight: 1.0,
        strategies: ['decomposition', 'chain_of_thought', 'first_principles'],
        activationPatterns: [
          /كود|code|برمجة|programming/i,
          /خطأ|bug|error|debug|إصلاح|fix/i,
          /دالة|function|class|API|بنية/i,
          /python|javascript|typescript|sql/i,
        ],
        preferredModel: 'claude-sonnet',
        maxTokenBudget: 8000,
        temperature: 0.2,
        activationCount: 0,
        avgQuality: 0.7,
      },
      {
        id: 'expert_educator',
        name: 'المعلم',
        domain: 'education',
        gateWeight: 1.0,
        strategies: ['socratic', 'analogical', 'chain_of_thought'],
        activationPatterns: [
          /علمني|اشرح|وضح|teach|explain|clarify/i,
          /ما معنى|ما هو|ما هي|what is|define/i,
          /مثال|example|كيف أستخدم|how to use/i,
        ],
        preferredModel: 'claude-sonnet',
        maxTokenBudget: 6000,
        temperature: 0.5,
        activationCount: 0,
        avgQuality: 0.7,
      },
      {
        id: 'expert_critic',
        name: 'الناقد',
        domain: 'critique',
        gateWeight: 1.0,
        strategies: ['devils_advocate', 'chain_of_thought'],
        activationPatterns: [
          /راجع|قيّم|نقد|review|evaluate|critique/i,
          /ما رأيك|opinion|رأي|تقييم/i,
          /عيوب|مشاكل|مخاطر|risks|drawbacks/i,
        ],
        preferredModel: 'claude-sonnet',
        maxTokenBudget: 6000,
        temperature: 0.4,
        activationCount: 0,
        avgQuality: 0.7,
      },
      {
        id: 'expert_quick',
        name: 'المجيب السريع',
        domain: 'quick_response',
        gateWeight: 1.2, // وزن أعلى قليلاً للأسئلة البسيطة
        strategies: ['chain_of_thought'],
        activationPatterns: [
          /^(مرحب|سلام|هلا|أهلا|hi|hello|hey|شكر)/i,
          /^(نعم|لا|أوكي|ok|yes|no|تمام)/i,
        ],
        preferredModel: 'claude-haiku',
        maxTokenBudget: 2000,
        temperature: 0.6,
        activationCount: 0,
        avgQuality: 0.7,
      },
    ];
  }

  /**
   * ★ دالة البوابة — Top-K Gating Function
   *
   * مثل gating function في DeepSpeed-MoE:
   * G(x) = Softmax(TopK(x · W_g))
   * حيث W_g هي أوزان البوابة وx هو مدخل الطلب
   */
  route(
    message: string,
    context?: {
      conversationLength?: number;
      previousExpertId?: string;
      userPreference?: string;
    },
    topK: number = 1,
  ): GatingResult {
    const scores = this.computeGateScores(message, context);
    const sorted = [...scores.entries()].sort((a, b) => b[1] - a[1]);

    if (sorted.length === 0) {
      throw new Error('No experts available');
    }

    const primaryExpert = this.experts.find(e => e.id === sorted[0][0])!;
    const fallbackExpert = sorted.length > 1
      ? this.experts.find(e => e.id === sorted[1][0]) || null
      : null;

    // تحديث إحصائيات التنشيط
    primaryExpert.activationCount++;
    if (topK > 1 && fallbackExpert) {
      fallbackExpert.activationCount++;
    }

    // تطبيق خسارة التوازن (auxiliary loss)
    this.applyLoadBalancingLoss();

    const result: GatingResult = {
      primaryExpert,
      fallbackExpert,
      gateScore: sorted[0][1],
      allScores: scores,
      multiExpertActivated: topK > 1,
      activeExpertCount: Math.min(topK, sorted.length),
    };

    logger.debug({
      expert: primaryExpert.id,
      score: sorted[0][1].toFixed(3),
      domain: primaryExpert.domain,
    }, 'MoE routing decision');

    return result;
  }

  /**
   * حساب درجات البوابة لكل خبير
   * Score = Σ(pattern_match * gate_weight) + context_bonus + balance_bonus
   */
  private computeGateScores(
    message: string,
    context?: {
      conversationLength?: number;
      previousExpertId?: string;
      userPreference?: string;
    },
  ): Map<string, number> {
    const scores = new Map<string, number>();
    const messageTokens = estimateTokens(message);
    const lower = message.toLowerCase();

    for (const expert of this.experts) {
      let score = 0;

      // 1. Pattern matching score (0-1)
      let patternMatches = 0;
      for (const pattern of expert.activationPatterns) {
        if (pattern.test(lower)) {
          patternMatches++;
        }
      }
      const patternScore = patternMatches > 0
        ? Math.min(1.0, patternMatches / expert.activationPatterns.length * 2)
        : 0;
      score += patternScore * 0.5;

      // 2. Gate weight (learned over time)
      score *= expert.gateWeight;

      // 3. Token budget fitness — حجم الطلب يناسب الخبير
      const tokenFitness = messageTokens <= expert.maxTokenBudget / 2 ? 1.0 : 0.7;
      score *= tokenFitness;

      // 4. Context bonus — استمرارية المحادثة مع نفس الخبير
      if (context?.previousExpertId === expert.id) {
        score += 0.15; // coherence bonus
      }

      // 5. Quality bonus — الخبراء ذوو الأداء الأفضل يحصلون على أولوية
      score += expert.avgQuality * 0.1;

      // 6. Load balancing penalty — معاقبة الخبراء المحملين بكثرة
      const totalActivations = this.experts.reduce((s, e) => s + e.activationCount, 0);
      if (totalActivations > 0) {
        const expectedShare = 1 / this.experts.length;
        const actualShare = expert.activationCount / totalActivations;
        if (actualShare > expectedShare * 1.5) {
          score -= this.auxiliaryLossWeight * (actualShare - expectedShare);
        }
      }

      // Minimum score for non-matching experts
      if (score <= 0 && patternMatches === 0) {
        score = 0.01; // tiny score for fallback availability
      }

      scores.set(expert.id, Math.max(0, score));
    }

    // Softmax normalization
    return this.softmax(scores);
  }

  /**
   * Softmax — تحويل الدرجات لاحتمالات
   * مثل Softmax(TopK(x · W_g)) في MoE
   */
  private softmax(scores: Map<string, number>): Map<string, number> {
    const values = [...scores.values()];
    const maxVal = Math.max(...values);
    let sumExp = 0;

    const expScores = new Map<string, number>();
    for (const [key, val] of scores) {
      const exp = Math.exp(val - maxVal); // stability trick
      expScores.set(key, exp);
      sumExp += exp;
    }

    const result = new Map<string, number>();
    for (const [key, exp] of expScores) {
      result.set(key, sumExp > 0 ? exp / sumExp : 1 / scores.size);
    }

    return result;
  }

  /**
   * خسارة التوازن — Auxiliary Load Balancing Loss
   *
   * مثل DeepSpeed-MoE: فرض توزيع متوازن للحمل عبر الخبراء
   * L_aux = α · N · Σ(f_i · P_i)
   * حيث f_i هي نسبة الطلبات للخبير i و P_i احتمال اختياره
   */
  private applyLoadBalancingLoss(): void {
    const totalActivations = this.experts.reduce((s, e) => s + e.activationCount, 0);
    if (totalActivations < 10) return; // لا تعدل الأوزان مبكراً

    const expectedShare = 1 / this.experts.length;

    for (const expert of this.experts) {
      const actualShare = expert.activationCount / totalActivations;
      const imbalance = actualShare - expectedShare;

      // تعديل وزن البوابة تدريجياً
      if (imbalance > 0.1) {
        expert.gateWeight *= (1 - this.auxiliaryLossWeight);
      } else if (imbalance < -0.1) {
        expert.gateWeight *= (1 + this.auxiliaryLossWeight);
      }

      // حدود الوزن
      expert.gateWeight = Math.max(0.5, Math.min(2.0, expert.gateWeight));
    }
  }

  /**
   * تحديث جودة الخبير — من ملاحظات المستخدم
   * يحسّن التوجيه مع الوقت (مثل fine-tuning في MoE)
   */
  updateExpertQuality(expertId: string, quality: number): void {
    const expert = this.experts.find(e => e.id === expertId);
    if (!expert) return;

    // Exponential moving average
    const alpha = 0.1;
    expert.avgQuality = alpha * quality + (1 - alpha) * expert.avgQuality;

    // Track routing history
    const history = this.routingHistory.get(expertId) || [];
    history.push({ expertId, quality });
    if (history.length > 100) history.shift();
    this.routingHistory.set(expertId, history);

    logger.debug({
      expertId,
      newQuality: expert.avgQuality.toFixed(3),
    }, 'Expert quality updated');
  }

  /**
   * إحصائيات التوازن — لمراقبة توزيع الحمل
   */
  getLoadBalanceStats(): LoadBalanceStats {
    const totalRequests = this.experts.reduce((s, e) => s + e.activationCount, 0);
    const distribution: Record<string, number> = {};

    let maxCount = 0;
    let minCount = Infinity;
    let hottestExpert = '';
    let coldestExpert = '';

    for (const expert of this.experts) {
      distribution[expert.id] = expert.activationCount;
      if (expert.activationCount > maxCount) {
        maxCount = expert.activationCount;
        hottestExpert = expert.id;
      }
      if (expert.activationCount < minCount) {
        minCount = expert.activationCount;
        coldestExpert = expert.id;
      }
    }

    const imbalanceFactor = totalRequests > 0 ? maxCount / Math.max(1, minCount) : 1;

    return {
      totalRequests,
      expertDistribution: distribution,
      imbalanceFactor,
      hottestExpert,
      coldestExpert,
    };
  }

  /** الحصول على خبير بالمعرف */
  getExpert(id: string): Expert | undefined {
    return this.experts.find(e => e.id === id);
  }

  /** الحصول على جميع الخبراء */
  getAllExperts(): Expert[] {
    return [...this.experts];
  }
}
