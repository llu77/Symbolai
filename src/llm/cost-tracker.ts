// ============================================================
// src/llm/cost-tracker.ts — Cost Tracking
// ============================================================

import type { LLMResponse } from '../types/llm';
import type { CostEntry, RequestId, UserId } from '../types/core';
import { CostBudgetError } from '../types/errors';
import { logger } from '../lib/logger';

export class CostTracker {
  private db: any;
  private redis: any;

  constructor(db: any, redis: any) {
    this.db = db;
    this.redis = redis;
  }

  calculate(response: LLMResponse): CostEntry {
    return {
      requestId: '' as RequestId,
      userId: '' as UserId,
      model: response.model,
      inputTokens: response.usage.inputTokens,
      outputTokens: response.usage.outputTokens,
      thinkingTokens: response.usage.thinkingTokens || 0,
      totalCost: response.cost,
      timestamp: new Date(),
    };
  }

  async record(entry: CostEntry): Promise<void> {
    if (this.db) {
      try {
        await this.db.query(
          `INSERT INTO cost_entries (request_id, user_id, model, input_tokens, output_tokens, thinking_tokens, total_cost)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [entry.requestId, entry.userId, entry.model, entry.inputTokens, entry.outputTokens, entry.thinkingTokens, entry.totalCost]
        );
      } catch (err) {
        logger.warn({ err }, 'Failed to record cost to DB');
      }
    }

    if (this.redis) {
      try {
        const monthKey = `cost:${entry.userId}:${new Date().toISOString().substring(0, 7)}`;
        await this.redis.incrbyfloat(monthKey, entry.totalCost);
        await this.redis.expire(monthKey, 35 * 24 * 3600);
      } catch (err) {
        logger.warn({ err }, 'Failed to update Redis cost counter');
      }
    }

    logger.info({
      model: entry.model,
      inputTokens: entry.inputTokens,
      outputTokens: entry.outputTokens,
      cost: `$${entry.totalCost.toFixed(4)}`,
    }, 'LLM cost tracked');
  }

  async checkBudget(userId: UserId, monthlyLimit: number): Promise<void> {
    if (!this.redis) return;

    try {
      const monthKey = `cost:${userId}:${new Date().toISOString().substring(0, 7)}`;
      const spent = parseFloat(await this.redis.get(monthKey) || '0');
      if (spent >= monthlyLimit) {
        throw new CostBudgetError(userId, spent, monthlyLimit);
      }
    } catch (err) {
      if (err instanceof CostBudgetError) throw err;
      logger.warn({ err }, 'Failed to check budget');
    }
  }
}
