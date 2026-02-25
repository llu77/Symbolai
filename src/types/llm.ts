// ============================================================
// src/types/llm.ts — أنواع LLM
// ============================================================

import type { RequestId } from './core';

export type LLMProvider = 'anthropic' | 'openai';
export type LLMTier = 'lightweight' | 'standard' | 'reasoning';

export interface LLMModelConfig {
  provider: LLMProvider;
  model: string;
  maxContextTokens: number;
  maxOutputTokens: number;
  costPer1kInput: number;
  costPer1kOutput: number;
  supportsThinking: boolean;
  supportsStreaming: boolean;
  supportsTools: boolean;
}

/** كل النماذج المتاحة مع تكلفتها */
export const MODEL_REGISTRY: Record<string, LLMModelConfig> = {
  'claude-haiku': {
    provider: 'anthropic',
    model: 'claude-haiku-4-5-20251001',
    maxContextTokens: 200_000,
    maxOutputTokens: 8_192,
    costPer1kInput: 0.0008,
    costPer1kOutput: 0.004,
    supportsThinking: false,
    supportsStreaming: true,
    supportsTools: true,
  },
  'claude-sonnet': {
    provider: 'anthropic',
    model: 'claude-sonnet-4-5-20250929',
    maxContextTokens: 200_000,
    maxOutputTokens: 16_384,
    costPer1kInput: 0.003,
    costPer1kOutput: 0.015,
    supportsThinking: true,
    supportsStreaming: true,
    supportsTools: true,
  },
  'gpt-4o': {
    provider: 'openai',
    model: 'gpt-4o',
    maxContextTokens: 128_000,
    maxOutputTokens: 16_384,
    costPer1kInput: 0.0025,
    costPer1kOutput: 0.01,
    supportsThinking: false,
    supportsStreaming: true,
    supportsTools: true,
  },
};

export interface LLMRequest {
  model: string;
  systemPrompt: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  tools?: ToolDefinition[];
  temperature?: number;
  maxTokens?: number;
  thinking?: {
    enabled: boolean;
    budgetTokens: number;
  };
  stream?: boolean;
  requestId: RequestId;
  metadata?: Record<string, string>;
}

export interface LLMResponse {
  content: string;
  thinking?: string;
  toolCalls?: ToolCall[];
  usage: {
    inputTokens: number;
    outputTokens: number;
    thinkingTokens?: number;
    cacheReadTokens?: number;
  };
  model: string;
  provider: LLMProvider;
  latencyMs: number;
  cost: number;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, {
      type: string;
      description: string;
      enum?: (string | number)[];
      format?: string;
    }>;
    required: string[];
  };
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ToolResult {
  toolCallId: string;
  name: string;
  result: unknown;
  error?: string;
  latencyMs: number;
}
