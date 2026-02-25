// ============================================================
// src/types/errors.ts — هرمية الأخطاء
// ============================================================

import type { RequestId, UserId } from './core';

export class AppError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500,
    public isRetryable: boolean = false,
    public metadata?: Record<string, unknown>
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}

/** خطأ في المصادقة */
export class AuthError extends AppError {
  constructor(message = 'غير مصرح') {
    super(message, 'AUTH_ERROR', 401);
  }
}

/** خطأ في التحقق من المدخلات */
export class ValidationError extends AppError {
  constructor(message: string, public errors: Record<string, string[]>) {
    super(message, 'VALIDATION_ERROR', 400, false, { errors });
  }
}

/** تجاوز حد الاستخدام */
export class RateLimitError extends AppError {
  constructor(public retryAfterMs: number) {
    super('تم تجاوز حد الاستخدام', 'RATE_LIMIT', 429, true, { retryAfterMs });
  }
}

/** خطأ من مزود LLM */
export class LLMError extends AppError {
  constructor(message: string, public provider: string, isRetryable = true) {
    super(message, 'LLM_ERROR', 502, isRetryable, { provider });
  }
}

/** خطأ من Manus API */
export class ManusError extends AppError {
  constructor(message: string, public endpoint: string, isRetryable = true) {
    super(message, 'MANUS_ERROR', 502, isRetryable, { endpoint });
  }
}

/** تجاوز ميزانية التوكنز */
export class TokenBudgetError extends AppError {
  constructor(public requested: number, public available: number) {
    super(
      `ميزانية التوكنز غير كافية: مطلوب ${requested}، متاح ${available}`,
      'TOKEN_BUDGET_EXCEEDED', 400
    );
  }
}

/** تجاوز ميزانية التكلفة */
export class CostBudgetError extends AppError {
  constructor(public userId: UserId, public monthlySpent: number, public limit: number) {
    super('تم تجاوز الحد الشهري للتكلفة', 'COST_LIMIT', 402, false, { monthlySpent, limit });
  }
}

/** Circuit Breaker مفتوح */
export class CircuitOpenError extends AppError {
  constructor(public service: string, public retryAt: Date) {
    super(`الخدمة ${service} غير متاحة حالياً`, 'CIRCUIT_OPEN', 503, true, { retryAt });
  }
}
