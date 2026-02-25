// ============================================================
// tests/unit/token-budget.test.ts
// ============================================================

import { describe, it, expect } from 'bun:test';
import { TokenBudget } from '../../src/core/token-budget';

describe('TokenBudget', () => {
  it('should track allocations correctly', () => {
    const budget = new TokenBudget(10000);
    budget.allocate('context', 3000);
    budget.allocate('response', 2000);
    expect(budget.remaining()).toBe(5000);
  });

  it('should throw when budget exceeded', () => {
    const budget = new TokenBudget(5000);
    budget.allocate('context', 4000);
    expect(() => budget.allocate('response', 2000)).toThrow();
  });

  it('should allow reallocation of same category', () => {
    const budget = new TokenBudget(5000);
    budget.allocate('context', 3000);
    budget.allocate('context', 2000);
    expect(budget.remaining()).toBe(3000);
  });

  it('should provide correct summary', () => {
    const budget = new TokenBudget(10000);
    budget.allocate('context', 2000);
    budget.allocate('system', 800);
    const summary = budget.summary();
    expect(summary.context).toBe(2000);
    expect(summary.system).toBe(800);
    expect(summary._remaining).toBe(7200);
    expect(summary._total).toBe(2800);
    expect(summary._max).toBe(10000);
  });

  it('should handle zero allocations', () => {
    const budget = new TokenBudget(5000);
    expect(budget.remaining()).toBe(5000);
  });
});
