// ============================================================
// src/memory/context-builder.ts — Context Window Builder
// ============================================================

import type { Message } from '../types/core';
import type { ContextWindow, MemoryEntry } from '../types/memory';
import { estimateTokens } from '../lib/utils';

export class ContextBuilder {
  build(
    recentMessages: Message[],
    relevantMemories: MemoryEntry[],
    currentMessage: string,
  ): ContextWindow {
    const totalTokens = this.calculateTotalTokens(recentMessages, relevantMemories, currentMessage);

    return {
      recentMessages,
      relevantMemories,
      userProfile: {
        language: 'ar',
        showThinking: true,
        responseDepth: 'balanced',
        communicationStyle: '',
        expertise: [],
        interests: [],
      },
      totalTokens,
    };
  }

  private calculateTotalTokens(
    messages: Message[],
    memories: MemoryEntry[],
    currentMessage: string,
  ): number {
    let total = estimateTokens(currentMessage);

    for (const msg of messages) {
      total += estimateTokens(msg.content);
    }

    for (const mem of memories) {
      total += estimateTokens(mem.content);
    }

    return total;
  }
}
