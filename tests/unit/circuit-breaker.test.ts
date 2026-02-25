// ============================================================
// tests/unit/circuit-breaker.test.ts
// ============================================================

import { describe, it, expect } from 'bun:test';
import { CircuitBreaker } from '../../src/manus/circuit-breaker';
import { CircuitOpenError } from '../../src/types/errors';

describe('CircuitBreaker', () => {
  it('should execute operations in closed state', async () => {
    const cb = new CircuitBreaker('test');
    const result = await cb.execute(() => Promise.resolve('ok'));
    expect(result).toBe('ok');
    expect(cb.getState().status).toBe('closed');
  });

  it('should open after reaching failure threshold', async () => {
    const cb = new CircuitBreaker('test', {
      failureThreshold: 3,
      resetTimeoutMs: 1000,
      halfOpenMaxCalls: 1,
    });

    for (let i = 0; i < 3; i++) {
      try {
        await cb.execute(() => Promise.reject(new Error('fail')));
      } catch {}
    }

    expect(cb.getState().status).toBe('open');
  });

  it('should reject operations when open', async () => {
    const cb = new CircuitBreaker('test', {
      failureThreshold: 1,
      resetTimeoutMs: 60_000,
      halfOpenMaxCalls: 1,
    });

    try {
      await cb.execute(() => Promise.reject(new Error('fail')));
    } catch {}

    try {
      await cb.execute(() => Promise.resolve('ok'));
      expect(true).toBe(false); // Should not reach here
    } catch (err) {
      expect(err).toBeInstanceOf(CircuitOpenError);
    }
  });

  it('should reset failures on success', async () => {
    const cb = new CircuitBreaker('test', {
      failureThreshold: 5,
      resetTimeoutMs: 1000,
      halfOpenMaxCalls: 1,
    });

    // 2 failures
    for (let i = 0; i < 2; i++) {
      try {
        await cb.execute(() => Promise.reject(new Error('fail')));
      } catch {}
    }

    // 1 success resets
    await cb.execute(() => Promise.resolve('ok'));
    expect(cb.getState().failures).toBe(0);
  });
});
