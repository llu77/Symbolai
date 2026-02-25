// ============================================================
// src/lib/retry.ts — Retry with exponential backoff
// ============================================================

interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs?: number;
  shouldRetry?: (error: Error) => boolean;
}

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  config: RetryConfig,
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));

      if (attempt === config.maxRetries) break;
      if (config.shouldRetry && !config.shouldRetry(lastError)) break;

      const delay = Math.min(
        config.baseDelayMs * Math.pow(2, attempt) + Math.random() * 100,
        config.maxDelayMs || 10_000,
      );
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}
