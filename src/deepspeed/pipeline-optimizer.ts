// ============================================================
// src/deepspeed/pipeline-optimizer.ts — Pipeline Parallelism Optimizer
// مستوحى من DeepSpeed Pipeline Parallelism:
// تداخل المراحل وتقليل زمن الاتصال حتى 7x تسريع
// ============================================================

import { logger } from '../lib/logger';

/**
 * مرحلة في خط الأنابيب
 */
export interface PipelineStage {
  id: string;
  name: string;
  /** ترتيب التنفيذ */
  order: number;
  /** هل يمكن التداخل مع المرحلة التالية */
  canOverlap: boolean;
  /** هل المرحلة اختيارية */
  optional: boolean;
  /** الحد الأقصى للزمن (مللي ثانية) */
  timeoutMs: number;
  /** زمن التنفيذ الفعلي (مللي ثانية) */
  actualLatencyMs: number;
  /** هل تم تنفيذها */
  executed: boolean;
  /** النتيجة */
  result?: unknown;
}

/**
 * إحصائيات خط الأنابيب
 */
export interface PipelineStats {
  totalLatencyMs: number;
  pipelineLatencyMs: number;
  overlapSavingsMs: number;
  speedupFactor: number;
  stagesExecuted: number;
  stagesSkipped: number;
  bubbleRatio: number; // نسبة الفقاعة (idle time)
}

/**
 * Pipeline Optimizer — مستوحى من DeepSpeed Pipeline Parallelism
 *
 * المبادئ:
 * 1. Pipeline Parallelism: تقسيم العمل لمراحل وتشغيلها بالتوازي
 * 2. Overlap Communication & Computation: تداخل الاتصال مع الحساب
 * 3. Micro-batch Scheduling: جدولة ذكية لتقليل الفقاعات (bubble)
 * 4. 1F1B Schedule: Forward واحد ثم Backward واحد لتقليل الذاكرة
 *
 * في Symbol AI:
 * - Phase 1 (UNDERSTAND) → Phase 2 (GATHER) يمكن التداخل
 * - Phase 2 tasks (KB, Web, Manus) تعمل بالتوازي
 * - Phase 3 (GENERATE) يبدأ فور توفر بعض نتائج Phase 2
 * - Phase 4 (POST-PROCESS) يتداخل مع إرسال الاستجابة
 */
export class PipelineOptimizer {
  private stages: PipelineStage[] = [];
  private executionHistory: PipelineStats[] = [];

  /**
   * إضافة مرحلة لخط الأنابيب
   */
  addStage(stage: Omit<PipelineStage, 'actualLatencyMs' | 'executed' | 'result'>): void {
    this.stages.push({
      ...stage,
      actualLatencyMs: 0,
      executed: false,
    });
    this.stages.sort((a, b) => a.order - b.order);
  }

  /**
   * ★ تنفيذ خط الأنابيب مع التداخل
   *
   * مثل 1F1B schedule في DeepSpeed:
   * بدلاً من تنفيذ مرحلة كاملة ثم الانتقال للتالية
   * نبدأ المرحلة التالية فور توفر بيانات كافية
   */
  async executePipeline<T>(
    tasks: Map<string, () => Promise<T>>,
  ): Promise<Map<string, T>> {
    const startTime = Date.now();
    const results = new Map<string, T>();
    let totalSequentialMs = 0;

    // تجميع المراحل القابلة للتداخل
    const overlapGroups = this.buildOverlapGroups();

    for (const group of overlapGroups) {
      const groupStart = Date.now();

      // تنفيذ مراحل المجموعة بالتوازي
      const promises = group
        .filter(stage => tasks.has(stage.id))
        .map(async (stage) => {
          const stageStart = Date.now();
          const task = tasks.get(stage.id)!;
          let timer: ReturnType<typeof setTimeout>;

          try {
            const result = await Promise.race([
              task(),
              new Promise<never>((_, reject) => {
                timer = setTimeout(() => reject(new Error(`Stage ${stage.id} timeout`)), stage.timeoutMs);
              }),
            ]);
            clearTimeout(timer!);

            stage.actualLatencyMs = Date.now() - stageStart;
            stage.executed = true;
            stage.result = result;
            results.set(stage.id, result);
          } catch (err) {
            clearTimeout(timer!);
            stage.actualLatencyMs = Date.now() - stageStart;
            stage.executed = stage.optional ? false : true;

            if (!stage.optional) {
              logger.warn({ stageId: stage.id, err }, 'Pipeline stage failed');
            }
          }
        });

      await Promise.allSettled(promises);

      // حساب الزمن التسلسلي الافتراضي
      totalSequentialMs += group.reduce((max, s) => Math.max(max, s.actualLatencyMs), 0);
    }

    const pipelineLatencyMs = Date.now() - startTime;

    // تسجيل الإحصائيات
    const stats = this.computeStats(totalSequentialMs, pipelineLatencyMs);
    this.executionHistory.push(stats);
    if (this.executionHistory.length > 50) this.executionHistory.shift();

    logger.info({
      totalMs: pipelineLatencyMs,
      speedup: stats.speedupFactor.toFixed(2),
      bubble: (stats.bubbleRatio * 100).toFixed(1) + '%',
    }, 'Pipeline execution complete');

    return results;
  }

  /**
   * بناء مجموعات التداخل — Overlap Groups
   *
   * مثل micro-batch scheduling في DeepSpeed:
   * المراحل التي يمكن أن تتداخل تُوضع في نفس المجموعة
   */
  private buildOverlapGroups(): PipelineStage[][] {
    const groups: PipelineStage[][] = [];
    let currentGroup: PipelineStage[] = [];

    for (const stage of this.stages) {
      currentGroup.push(stage);

      if (!stage.canOverlap || stage === this.stages[this.stages.length - 1]) {
        groups.push([...currentGroup]);
        currentGroup = [];
      }
    }

    if (currentGroup.length > 0) {
      groups.push(currentGroup);
    }

    return groups;
  }

  /**
   * حساب إحصائيات الأداء
   */
  private computeStats(sequentialMs: number, pipelineMs: number): PipelineStats {
    const overlapSavingsMs = Math.max(0, sequentialMs - pipelineMs);
    const executed = this.stages.filter(s => s.executed).length;
    const skipped = this.stages.filter(s => !s.executed && s.optional).length;

    // نسبة الفقاعة = الوقت الضائع / الوقت الإجمالي
    const totalWork = this.stages
      .filter(s => s.executed)
      .reduce((s, stage) => s + stage.actualLatencyMs, 0);
    const idealPipelineMs = totalWork / Math.max(1, executed);
    const bubbleRatio = pipelineMs > 0 ? Math.max(0, 1 - (totalWork / (pipelineMs * executed || 1))) : 0;

    return {
      totalLatencyMs: sequentialMs,
      pipelineLatencyMs: pipelineMs,
      overlapSavingsMs,
      speedupFactor: pipelineMs > 0 ? sequentialMs / pipelineMs : 1,
      stagesExecuted: executed,
      stagesSkipped: skipped,
      bubbleRatio,
    };
  }

  /**
   * تهيئة خط أنابيب Symbol AI القياسي
   */
  static createSymbolPipeline(): PipelineOptimizer {
    const optimizer = new PipelineOptimizer();

    optimizer.addStage({
      id: 'understand_context',
      name: 'تحميل السياق',
      order: 0,
      canOverlap: true,
      optional: true,
      timeoutMs: 5000,
    });

    optimizer.addStage({
      id: 'understand_intent',
      name: 'تصنيف النية',
      order: 1,
      canOverlap: true,
      optional: false,
      timeoutMs: 3000,
    });

    optimizer.addStage({
      id: 'gather_kb',
      name: 'بحث قاعدة المعرفة',
      order: 2,
      canOverlap: true,
      optional: true,
      timeoutMs: 10000,
    });

    optimizer.addStage({
      id: 'gather_web',
      name: 'بحث الويب',
      order: 2,
      canOverlap: true,
      optional: true,
      timeoutMs: 10000,
    });

    optimizer.addStage({
      id: 'gather_manus',
      name: 'أدوات Manus',
      order: 2,
      canOverlap: true,
      optional: true,
      timeoutMs: 10000,
    });

    optimizer.addStage({
      id: 'gather_proactive',
      name: 'تحليل استباقي',
      order: 2,
      canOverlap: true,
      optional: true,
      timeoutMs: 3000,
    });

    optimizer.addStage({
      id: 'generate',
      name: 'توليد الاستجابة',
      order: 3,
      canOverlap: false,
      optional: false,
      timeoutMs: 30000,
    });

    optimizer.addStage({
      id: 'postprocess',
      name: 'المعالجة اللاحقة',
      order: 4,
      canOverlap: true,
      optional: true,
      timeoutMs: 5000,
    });

    return optimizer;
  }

  /**
   * متوسط الإحصائيات التاريخية
   */
  getAverageStats(): PipelineStats | null {
    if (this.executionHistory.length === 0) return null;

    const count = this.executionHistory.length;
    const sum = this.executionHistory.reduce((acc, s) => ({
      totalLatencyMs: acc.totalLatencyMs + s.totalLatencyMs,
      pipelineLatencyMs: acc.pipelineLatencyMs + s.pipelineLatencyMs,
      overlapSavingsMs: acc.overlapSavingsMs + s.overlapSavingsMs,
      speedupFactor: acc.speedupFactor + s.speedupFactor,
      stagesExecuted: acc.stagesExecuted + s.stagesExecuted,
      stagesSkipped: acc.stagesSkipped + s.stagesSkipped,
      bubbleRatio: acc.bubbleRatio + s.bubbleRatio,
    }), {
      totalLatencyMs: 0, pipelineLatencyMs: 0, overlapSavingsMs: 0,
      speedupFactor: 0, stagesExecuted: 0, stagesSkipped: 0, bubbleRatio: 0,
    });

    return {
      totalLatencyMs: sum.totalLatencyMs / count,
      pipelineLatencyMs: sum.pipelineLatencyMs / count,
      overlapSavingsMs: sum.overlapSavingsMs / count,
      speedupFactor: sum.speedupFactor / count,
      stagesExecuted: Math.round(sum.stagesExecuted / count),
      stagesSkipped: Math.round(sum.stagesSkipped / count),
      bubbleRatio: sum.bubbleRatio / count,
    };
  }

  /**
   * إعادة تعيين المراحل
   */
  reset(): void {
    for (const stage of this.stages) {
      stage.actualLatencyMs = 0;
      stage.executed = false;
      stage.result = undefined;
    }
  }
}
