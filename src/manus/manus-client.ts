// ============================================================
// src/manus/manus-client.ts — Manus API Client
// ============================================================

import type { ManusRequestContext, BranchId } from '../types/manus';
import { ManusError, AuthError } from '../types/errors';
import { CircuitBreaker } from './circuit-breaker';
import { retryWithBackoff } from '../lib/retry';
import { withTimeout } from '../lib/timeout';
import { logger } from '../lib/logger';

export class ManusClient {
  private circuitBreaker: CircuitBreaker;
  private cache: Map<string, { data: any; expiresAt: number }> = new Map();

  constructor(
    private baseUrl: string,
    private apiKey: string,
  ) {
    this.circuitBreaker = new CircuitBreaker('manus-api', {
      failureThreshold: 5,
      resetTimeoutMs: 30_000,
      halfOpenMaxCalls: 2,
    });
  }

  async executeTool(
    toolName: string,
    params: Record<string, unknown>,
    context?: ManusRequestContext,
  ): Promise<any> {
    if (context) {
      this.checkPermissions(toolName, params, context);
    }

    const cacheKey = `${toolName}:${JSON.stringify(params)}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      logger.debug({ toolName }, 'Manus cache hit');
      return cached.data;
    }

    const result = await this.circuitBreaker.execute(() =>
      retryWithBackoff(
        () => withTimeout(
          this.makeRequest(toolName, params),
          10_000,
          `Manus ${toolName} timeout`
        ),
        { maxRetries: 2, baseDelayMs: 500 }
      )
    );

    this.cache.set(cacheKey, {
      data: result,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    return result;
  }

  private checkPermissions(
    _toolName: string,
    params: Record<string, unknown>,
    context: ManusRequestContext,
  ): void {
    const branchId = params.branchId as BranchId;
    if (branchId && !context.allowedBranches.includes(branchId)) {
      throw new AuthError(`غير مصرح بالوصول للفرع ${branchId}`);
    }
  }

  private async makeRequest(toolName: string, params: Record<string, unknown>): Promise<any> {
    const endpoint = this.resolveEndpoint(toolName, params);

    const response = await fetch(`${this.baseUrl}${endpoint.path}`, {
      method: endpoint.method,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      ...(endpoint.method !== 'GET' && { body: JSON.stringify(params) }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new ManusError(
        `Manus API ${response.status}: ${body}`,
        endpoint.path,
        response.status >= 500
      );
    }

    return response.json();
  }

  private resolveEndpoint(toolName: string, params: Record<string, unknown>) {
    const branchId = params.branchId || 30001;
    const routes: Record<string, { path: string; method: string }> = {
      manus_get_appointments: { path: `/api/v1/branches/${branchId}/appointments?date=${params.date}&page=${params.page || 1}&limit=${params.limit || 50}`, method: 'GET' },
      manus_get_revenue: { path: `/api/v1/branches/${branchId}/revenue?start=${params.startDate}&end=${params.endDate || params.startDate}`, method: 'GET' },
      manus_create_booking: { path: `/api/v1/branches/${branchId}/bookings`, method: 'POST' },
      manus_get_customer: { path: `/api/v1/branches/${branchId}/customers?phone=${params.phone || ''}&name=${params.name || ''}`, method: 'GET' },
      manus_get_analytics: { path: `/api/v1/branches/${branchId}/analytics/${params.metric}?period=${params.period}`, method: 'GET' },
    };
    return routes[toolName] || { path: '/api/v1/unknown', method: 'GET' };
  }
}
