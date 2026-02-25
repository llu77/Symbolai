// ============================================================
// src/llm/providers/anthropic.ts — Anthropic Claude Provider
// ============================================================

import Anthropic from '@anthropic-ai/sdk';
import type { LLMRequest, LLMResponse, LLMModelConfig, ToolCall } from '../../types/llm';
import { MODEL_REGISTRY } from '../../types/llm';
import { LLMError } from '../../types/errors';
import { logger } from '../../lib/logger';
import type { StreamEvent } from '../streaming';

export interface ProviderClient {
  chat(request: LLMRequest): Promise<LLMResponse>;
  streamChat(request: LLMRequest, onEvent: (e: StreamEvent) => void): Promise<LLMResponse>;
}

export class AnthropicProvider implements ProviderClient {
  private client: Anthropic;

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey });
  }

  async chat(request: LLMRequest): Promise<LLMResponse> {
    const config = MODEL_REGISTRY[request.model];
    const startTime = Date.now();

    try {
      const params: Anthropic.MessageCreateParams = {
        model: config.model,
        max_tokens: request.maxTokens || config.maxOutputTokens,
        system: request.systemPrompt,
        messages: request.messages,
      };

      // Extended Thinking
      if (request.thinking?.enabled && config.supportsThinking) {
        (params as any).thinking = {
          type: 'enabled',
          budget_tokens: request.thinking.budgetTokens,
        };
        params.temperature = 1; // Required with thinking
      } else {
        params.temperature = request.temperature ?? 0.7;
      }

      // Tools
      if (request.tools?.length) {
        params.tools = request.tools.map(t => ({
          name: t.name,
          description: t.description,
          input_schema: t.parameters as any,
        }));
      }

      const response = await this.client.messages.create(params);
      const latencyMs = Date.now() - startTime;

      return this.parseResponse(response, config, latencyMs);

    } catch (error: any) {
      const latencyMs = Date.now() - startTime;
      logger.error({ error: error.message, model: config.model, latencyMs }, 'Anthropic API error');

      const isRetryable = error.status === 429 || error.status === 529 || error.status >= 500;
      throw new LLMError(
        error.message || 'Anthropic API error',
        'anthropic',
        isRetryable
      );
    }
  }

  async streamChat(
    request: LLMRequest,
    onEvent: (e: StreamEvent) => void
  ): Promise<LLMResponse> {
    const config = MODEL_REGISTRY[request.model];
    const startTime = Date.now();

    const params: any = {
      model: config.model,
      max_tokens: request.maxTokens || config.maxOutputTokens,
      system: request.systemPrompt,
      messages: request.messages,
      stream: true,
    };

    if (request.thinking?.enabled && config.supportsThinking) {
      params.thinking = { type: 'enabled', budget_tokens: request.thinking.budgetTokens };
      params.temperature = 1;
    } else {
      params.temperature = request.temperature ?? 0.7;
    }

    if (request.tools?.length) {
      params.tools = request.tools.map((t: any) => ({
        name: t.name,
        description: t.description,
        input_schema: t.parameters,
      }));
    }

    let content = '';
    let thinking = '';
    let inputTokens = 0;
    let outputTokens = 0;

    const stream = this.client.messages.stream(params);

    for await (const event of stream) {
      if (event.type === 'content_block_delta') {
        const delta = event.delta as any;
        if (delta.type === 'thinking_delta') {
          thinking += delta.thinking;
          onEvent({ type: 'thinking', content: delta.thinking });
        } else if (delta.type === 'text_delta') {
          content += delta.text;
          onEvent({ type: 'text', content: delta.text });
        }
      } else if (event.type === 'message_delta') {
        const usage = (event as any).usage;
        if (usage) outputTokens = usage.output_tokens;
      } else if (event.type === 'message_start') {
        const usage = (event as any).message?.usage;
        if (usage) inputTokens = usage.input_tokens;
      }
    }

    onEvent({ type: 'done' });

    const latencyMs = Date.now() - startTime;
    const cost = (inputTokens / 1000 * config.costPer1kInput) +
                 (outputTokens / 1000 * config.costPer1kOutput);

    return {
      content,
      thinking: thinking || undefined,
      usage: { inputTokens, outputTokens },
      model: config.model,
      provider: 'anthropic',
      latencyMs,
      cost,
    };
  }

  private parseResponse(
    response: Anthropic.Message,
    config: LLMModelConfig,
    latencyMs: number
  ): LLMResponse {
    let content = '';
    let thinking = '';
    const toolCalls: ToolCall[] = [];

    for (const block of response.content) {
      if (block.type === 'thinking') {
        thinking = (block as any).thinking;
      } else if (block.type === 'text') {
        content = block.text;
      } else if (block.type === 'tool_use') {
        toolCalls.push({
          id: block.id,
          name: block.name,
          arguments: block.input as Record<string, unknown>,
        });
      }
    }

    const cost = (response.usage.input_tokens / 1000 * config.costPer1kInput) +
                 (response.usage.output_tokens / 1000 * config.costPer1kOutput);

    return {
      content,
      thinking: thinking || undefined,
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
      model: config.model,
      provider: 'anthropic',
      latencyMs,
      cost,
    };
  }
}
