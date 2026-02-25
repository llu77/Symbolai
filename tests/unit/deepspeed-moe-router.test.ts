// ============================================================
// tests/unit/deepspeed-moe-router.test.ts — MoE Router Tests
// ============================================================

import { describe, it, expect } from 'bun:test';
import { MoERouter } from '../../src/deepspeed/moe-router';

describe('MoERouter', () => {
  it('should initialize with 7 experts', () => {
    const router = new MoERouter();
    expect(router.getAllExperts().length).toBe(7);
  });

  it('should route analytical queries to the analytical expert', () => {
    const router = new MoERouter();
    const result = router.route('حلل هذه البيانات وقارن النتائج');
    expect(result.primaryExpert.id).toBe('expert_analytical');
    expect(result.gateScore).toBeGreaterThan(0);
  });

  it('should route creative queries to the creative expert', () => {
    const router = new MoERouter();
    const result = router.route('ابتكر فكرة جديدة لتصميم تطبيق');
    expect(result.primaryExpert.id).toBe('expert_creative');
  });

  it('should route code queries to the code expert', () => {
    const router = new MoERouter();
    const result = router.route('اكتب كود Python لحل هذا الخطأ في الدالة');
    expect(result.primaryExpert.id).toBe('expert_code');
  });

  it('should route educational queries to the educator expert', () => {
    const router = new MoERouter();
    const result = router.route('اشرح لي ما معنى الخوارزمية');
    expect(result.primaryExpert.id).toBe('expert_educator');
  });

  it('should route greetings to quick response expert', () => {
    const router = new MoERouter();
    const result = router.route('مرحبا');
    expect(result.primaryExpert.id).toBe('expert_quick');
  });

  it('should provide a fallback expert', () => {
    const router = new MoERouter();
    const result = router.route('حلل هذا الموضوع بعمق');
    expect(result.fallbackExpert).not.toBeNull();
    expect(result.fallbackExpert!.id).not.toBe(result.primaryExpert.id);
  });

  it('should have softmax-normalized scores summing to ~1', () => {
    const router = new MoERouter();
    const result = router.route('حلل البيانات');
    let total = 0;
    for (const score of result.allScores.values()) {
      total += score;
    }
    expect(total).toBeCloseTo(1.0, 1);
  });

  it('should update expert quality', () => {
    const router = new MoERouter();
    const expert = router.getExpert('expert_analytical');
    const originalQuality = expert!.avgQuality;

    router.updateExpertQuality('expert_analytical', 1.0);
    const updatedQuality = router.getExpert('expert_analytical')!.avgQuality;
    expect(updatedQuality).toBeGreaterThan(originalQuality);
  });

  it('should track activation counts', () => {
    const router = new MoERouter();
    router.route('حلل هذا');
    router.route('حلل ذلك');

    const stats = router.getLoadBalanceStats();
    expect(stats.totalRequests).toBe(2);
    expect(stats.hottestExpert).toBeTruthy();
  });

  it('should return load balance stats', () => {
    const router = new MoERouter();
    for (let i = 0; i < 5; i++) router.route('حلل');
    for (let i = 0; i < 3; i++) router.route('ابتكر');

    const stats = router.getLoadBalanceStats();
    expect(stats.totalRequests).toBe(8);
    expect(stats.imbalanceFactor).toBeGreaterThanOrEqual(1);
    expect(Object.keys(stats.expertDistribution).length).toBeGreaterThan(0);
  });

  it('should respect context with previous expert continuity', () => {
    const router = new MoERouter();
    // Generic message — context should influence routing
    const result = router.route('أكمل', {
      previousExpertId: 'expert_code',
    });
    // The coherence bonus should make code expert score higher for generic messages
    expect(result.allScores.get('expert_code')).toBeGreaterThan(0);
  });

  it('should handle top-k > 1 routing', () => {
    const router = new MoERouter();
    const result = router.route('حلل هذا الكود واكتب حل', undefined, 2);
    expect(result.multiExpertActivated).toBe(true);
    expect(result.activeExpertCount).toBe(2);
  });
});
