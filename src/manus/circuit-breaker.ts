// ============================================================
// src/manus/circuit-breaker.ts — Circuit Breaker Pattern
// ============================================================

import type { CircuitState } from '../types/manus';
import { CircuitOpenError } from '../types/errors';
import { logger } from '../lib/logger';

interface CircuitBreakerConfig {
  failureThreshold: number;
  resetTimeoutMs: number;
  halfOpenMaxCalls: number;
}

const DEFAULT_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 5,
  resetTimeoutMs: 30_000,
  halfOpenMaxCalls: 2,
};

export class CircuitBreaker {
  private state: CircuitState = { status: 'closed', failures: 0 };
  private halfOpenCalls = 0;

  constructor(
    private serviceName: string,
    private config: CircuitBreakerConfig = DEFAULT_CONFIG,
  ) {}

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state.status === 'open') {
      if (this.shouldAttemptReset()) {
        this.state.status = 'half_open';
        this.halfOpenCalls = 0;
        logger.info({ service: this.serviceName }, 'Circuit breaker → half_open');
      } else {
        throw new CircuitOpenError(this.serviceName, this.state.nextRetry!);
      }
    }

    if (this.state.status === 'half_open' && this.halfOpenCalls >= this.config.halfOpenMaxCalls) {
      throw new CircuitOpenError(this.serviceName, this.state.nextRetry!);
    }

    try {
      if (this.state.status === 'half_open') this.halfOpenCalls++;
      const result = await operation();

      if (this.state.status === 'half_open') {
        this.state = { status: 'closed', failures: 0 };
        logger.info({ service: this.serviceName }, 'Circuit breaker → closed');
      } else {
        this.state.failures = 0;
      }

      return result;

    } catch (error) {
      this.recordFailure();
      throw error;
    }
  }

  private recordFailure(): void {
    this.state.failures++;
    this.state.lastFailure = new Date();

    if (this.state.status === 'half_open') {
      this.state.status = 'open';
      this.state.nextRetry = new Date(Date.now() + this.config.resetTimeoutMs);
      logger.warn({ service: this.serviceName }, 'Circuit breaker → open (half_open failed)');
    } else if (this.state.failures >= this.config.failureThreshold) {
      this.state.status = 'open';
      this.state.nextRetry = new Date(Date.now() + this.config.resetTimeoutMs);
      logger.warn({ service: this.serviceName, failures: this.state.failures }, 'Circuit breaker → open');
    }
  }

  private shouldAttemptReset(): boolean {
    return !!this.state.nextRetry && new Date() >= this.state.nextRetry;
  }

  getState(): CircuitState {
    return { ...this.state };
  }
}
