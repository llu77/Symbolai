// ============================================================
// tests/unit/deepspeed-adaptive-precision.test.ts — MoQ Tests
// ============================================================

import { describe, it, expect } from 'bun:test';
import { AdaptivePrecisionSelector } from '../../src/deepspeed/adaptive-precision';

describe('AdaptivePrecisionSelector', () => {
  it('should select ultra_low for simple greetings', () => {
    const selector = new AdaptivePrecisionSelector();
    const decision = selector.selectPrecision('مرحبا');
    expect(['ultra_low', 'low']).toContain(decision.level);
    expect(decision.eigenvalue).toBeLessThan(0.5);
  });

  it('should select higher precision for sensitive tasks', () => {
    const selector = new AdaptivePrecisionSelector();
    const decision = selector.selectPrecision(
      'تحليل دقيق للبيانات المالية في بيئة إنتاج بالضبط'
    );
    expect(['medium', 'high', 'ultra_high']).toContain(decision.level);
    expect(decision.eigenvalue).toBeGreaterThan(0.4);
  });

  it('should return eigenvalue between 0 and 1', () => {
    const selector = new AdaptivePrecisionSelector();
    const decision = selector.selectPrecision('أي رسالة عشوائية');
    expect(decision.eigenvalue).toBeGreaterThanOrEqual(0);
    expect(decision.eigenvalue).toBeLessThanOrEqual(1);
  });

  it('should have valid profile for each level', () => {
    const selector = new AdaptivePrecisionSelector();
    const levels = ['ultra_low', 'low', 'medium', 'high', 'ultra_high'] as const;

    for (const level of levels) {
      const profile = selector.getProfile(level);
      expect(profile).toBeDefined();
      expect(profile!.modelKey).toBeTruthy();
      expect(profile!.maxTokens).toBeGreaterThan(0);
    }
  });

  it('should enable thinking only for high precision levels', () => {
    const selector = new AdaptivePrecisionSelector();

    const lowProfile = selector.getProfile('ultra_low');
    expect(lowProfile!.enableThinking).toBe(false);

    const highProfile = selector.getProfile('high');
    expect(highProfile!.enableThinking).toBe(true);

    const ultraHighProfile = selector.getProfile('ultra_high');
    expect(ultraHighProfile!.enableThinking).toBe(true);
  });

  it('should provide confidence between 0 and 1', () => {
    const selector = new AdaptivePrecisionSelector();
    const decision = selector.selectPrecision('حلل هذه البيانات بدقة');
    expect(decision.confidence).toBeGreaterThanOrEqual(0);
    expect(decision.confidence).toBeLessThanOrEqual(1);
  });

  it('should provide a reason for the decision', () => {
    const selector = new AdaptivePrecisionSelector();
    const decision = selector.selectPrecision('تحليل مالي دقيق للإنتاج');
    expect(decision.reason.length).toBeGreaterThan(0);
  });

  it('should record performance and update cost savings', () => {
    const selector = new AdaptivePrecisionSelector();

    // Record some performance data
    selector.recordPerformance('low', 0.8, 200, 0.01);
    selector.recordPerformance('high', 0.9, 500, 0.05);
    selector.recordPerformance('low', 0.7, 180, 0.01);

    const savings = selector.getCostSavingsEstimate();
    expect(savings.avgPrecision).toBeTruthy();
  });

  it('should flag shouldUpscale for high error sensitivity', () => {
    const selector = new AdaptivePrecisionSelector();
    const decision = selector.selectPrecision('هل الأمان والنظام الصحي يعمل في الإنتاج', {
      errorSensitivity: 0.9,
    });
    // If not already ultra_high, shouldUpscale should be true
    if (decision.level !== 'ultra_high') {
      expect(decision.shouldUpscale).toBe(true);
    }
  });

  it('should use override task metrics when provided', () => {
    const selector = new AdaptivePrecisionSelector();
    const decision = selector.selectPrecision('رسالة بسيطة', {
      linguisticComplexity: 1.0,
      precisionRequired: 1.0,
      errorSensitivity: 1.0,
      creativityNeeded: 1.0,
    });
    expect(decision.level).toBe('ultra_high');
    expect(decision.eigenvalue).toBeGreaterThan(0.8);
  });

  it('should use Haiku for low precision levels', () => {
    const selector = new AdaptivePrecisionSelector();
    const lowProfile = selector.getProfile('ultra_low');
    expect(lowProfile!.modelKey).toBe('claude-haiku');

    const profile = selector.getProfile('low');
    expect(profile!.modelKey).toBe('claude-haiku');
  });

  it('should use Sonnet for medium+ precision levels', () => {
    const selector = new AdaptivePrecisionSelector();
    for (const level of ['medium', 'high', 'ultra_high'] as const) {
      const profile = selector.getProfile(level);
      expect(profile!.modelKey).toBe('claude-sonnet');
    }
  });
});
