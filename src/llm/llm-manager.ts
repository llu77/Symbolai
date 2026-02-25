// ============================================================
// src/llm/llm-manager.ts — LLM Provider Management
// ============================================================

import type { LLMRequest, LLMResponse, LLMProvider } from '../types/llm';
import { MODEL_REGISTRY } from '../types/llm';
import { LLMError } from '../types/errors';
import { AnthropicProvider, type ProviderClient } from './providers/anthropic';
import type { StreamEvent } from './streaming';
import { retryWithBackoff } from '../lib/retry';
import { withTimeout } from '../lib/timeout';
import { logger } from '../lib/logger';

export class LLMManager {
  private providers: Map<LLMProvider, ProviderClient> = new Map();

  constructor(env: { ANTHROPIC_API_KEY: string; OPENAI_API_KEY?: string }) {
    this.providers.set('anthropic', new AnthropicProvider(env.ANTHROPIC_API_KEY));
    // OpenAI fallback can be added later
  }

  async chat(request: LLMRequest): Promise<LLMResponse> {
    const config = MODEL_REGISTRY[request.model];
    if (!config) throw new LLMError(`Unknown model: ${request.model}`, 'unknown');

    const provider = this.providers.get(config.provider);
    if (!provider) throw new LLMError(`Provider ${config.provider} not configured`, config.provider);

    return retryWithBackoff(
      () => withTimeout(
        provider.chat(request),
        30_000,
        `LLM call timeout (${config.model})`
      ),
      {
        maxRetries: 2,
        baseDelayMs: 1000,
        shouldRetry: (err) => {
          if (err instanceof LLMError) return err.isRetryable;
          return false;
        },
      }
    );
  }

  async streamChat(
    request: LLMRequest,
    onEvent: (e: StreamEvent) => void
  ): Promise<LLMResponse> {
    const config = MODEL_REGISTRY[request.model];
    if (!config) throw new LLMError(`Unknown model: ${request.model}`, 'unknown');

    const provider = this.providers.get(config.provider);
    if (!provider) throw new LLMError(`Provider ${config.provider} not configured`, config.provider);

    try {
      return await provider.streamChat(request, onEvent);
    } catch (err) {
      logger.warn({ err }, 'Streaming failed, falling back to non-streaming');
      return this.chat(request);
    }
  }
}
