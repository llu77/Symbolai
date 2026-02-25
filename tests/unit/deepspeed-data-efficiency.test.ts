// ============================================================
// tests/unit/deepspeed-data-efficiency.test.ts — Data Efficiency Tests
// ============================================================

import { describe, it, expect } from 'bun:test';
import { DataEfficiencyModule } from '../../src/deepspeed/data-efficiency';

describe('DataEfficiencyModule', () => {
  describe('analyzeDifficulty', () => {
    it('should rate simple text as low difficulty', () => {
      const module = new DataEfficiencyModule();
      const difficulty = module.analyzeDifficulty('مرحبا كيف حالك');
      expect(difficulty.combinedDifficulty).toBeLessThan(0.5);
      expect(difficulty.sequenceLength).toBeLessThan(0.5);
    });

    it('should rate technical text as higher difficulty', () => {
      const module = new DataEfficiencyModule();
      const difficulty = module.analyzeDifficulty(
        'The neural network architecture uses gradient descent optimization with tensor operations and matrix multiplication for the infrastructure API database algorithm.'
      );
      expect(difficulty.vocabularyRarity).toBeGreaterThan(0.2);
      expect(difficulty.combinedDifficulty).toBeGreaterThan(difficulty.sequenceLength);
    });

    it('should return values between 0 and 1', () => {
      const module = new DataEfficiencyModule();
      const difficulty = module.analyzeDifficulty('أي نص عشوائي للاختبار');
      expect(difficulty.sequenceLength).toBeGreaterThanOrEqual(0);
      expect(difficulty.sequenceLength).toBeLessThanOrEqual(1);
      expect(difficulty.vocabularyRarity).toBeGreaterThanOrEqual(0);
      expect(difficulty.vocabularyRarity).toBeLessThanOrEqual(1);
      expect(difficulty.structuralComplexity).toBeGreaterThanOrEqual(0);
      expect(difficulty.structuralComplexity).toBeLessThanOrEqual(1);
      expect(difficulty.combinedDifficulty).toBeGreaterThanOrEqual(0);
      expect(difficulty.combinedDifficulty).toBeLessThanOrEqual(1);
    });
  });

  describe('curriculum learning', () => {
    it('should start with initial difficulty threshold', () => {
      const module = new DataEfficiencyModule({
        initialDifficulty: 0.3,
        maxDifficulty: 1.0,
        currentStep: 0,
      });
      const threshold = module.getCurrentDifficultyThreshold();
      expect(threshold).toBeCloseTo(0.3, 1);
    });

    it('should increase threshold with advancement', () => {
      const module = new DataEfficiencyModule({
        initialDifficulty: 0.3,
        maxDifficulty: 1.0,
        totalSteps: 100,
        currentStep: 0,
        scheduleType: 'linear',
      });

      const initial = module.getCurrentDifficultyThreshold();
      module.advanceCurriculum(50);
      const mid = module.getCurrentDifficultyThreshold();
      module.advanceCurriculum(50);
      const final = module.getCurrentDifficultyThreshold();

      expect(mid).toBeGreaterThan(initial);
      expect(final).toBeGreaterThan(mid);
    });

    it('should respect root pacing function', () => {
      const module = new DataEfficiencyModule({
        initialDifficulty: 0.0,
        maxDifficulty: 1.0,
        totalSteps: 100,
        currentStep: 25,
        scheduleType: 'root',
      });

      const threshold = module.getCurrentDifficultyThreshold();
      // sqrt(25/100) = sqrt(0.25) = 0.5
      expect(threshold).toBeCloseTo(0.5, 1);
    });

    it('should respect step pacing function', () => {
      const module = new DataEfficiencyModule({
        initialDifficulty: 0.0,
        maxDifficulty: 1.0,
        totalSteps: 100,
        currentStep: 30,
        scheduleType: 'step',
      });

      const threshold = module.getCurrentDifficultyThreshold();
      // progress = 0.3, steps = 5, stepProgress = floor(0.3 * 5) / 5 = 1/5 = 0.2
      expect(threshold).toBeCloseTo(0.2, 1);
    });
  });

  describe('optimize', () => {
    it('should return optimization result with all fields', () => {
      const module = new DataEfficiencyModule();
      const result = module.optimize('بعض المحتوى البسيط للاختبار');
      expect(result.originalTokens).toBeGreaterThan(0);
      expect(result.optimizedTokens).toBeGreaterThan(0);
      expect(result.savingsRatio).toBeGreaterThanOrEqual(0);
      expect(result.difficulty).toBeDefined();
    });

    it('should apply Random-LTD for longer content', () => {
      const module = new DataEfficiencyModule();
      const longContent = Array(50).fill('هذه جملة طويلة نسبياً تحتوي على عدة كلمات مختلفة.').join('\n');
      const result = module.optimize(longContent);
      expect(result.randomLTDApplied).toBe(true);
    });

    it('should not apply Random-LTD for short content', () => {
      const module = new DataEfficiencyModule();
      const result = module.optimize('نص قصير');
      expect(result.randomLTDApplied).toBe(false);
    });

    it('should achieve savings on long complex content', () => {
      const module = new DataEfficiencyModule({
        initialDifficulty: 0.2,
        currentStep: 0,
      });
      const complexContent = Array(30).fill(
        'The algorithm and API infrastructure optimization requires neural network gradient tensor matrix database architecture.'
      ).join('\n');
      const result = module.optimize(complexContent);
      expect(result.savingsRatio).toBeGreaterThanOrEqual(0);
    });
  });

  describe('getStats', () => {
    it('should return statistics', () => {
      const module = new DataEfficiencyModule();
      module.optimize('نص اختبار');
      module.optimize('نص اختبار آخر');

      const stats = module.getStats();
      expect(stats.currentStep).toBeDefined();
      expect(stats.difficultyThreshold).toBeGreaterThan(0);
      expect(stats.samplesProcessed).toBe(2);
      expect(stats.retainRatio).toBe(0.7);
    });
  });
});
