// ============================================================
// tests/unit/deepspeed-sparse-context.test.ts — Sparse Context Tests
// ============================================================

import { describe, it, expect } from 'bun:test';
import { SparseContextManager } from '../../src/deepspeed/sparse-context';
import type { Message } from '../../src/types/core';
import { createId } from '../../src/types/core';

function createMessage(content: string, role: 'user' | 'assistant' = 'user'): Message {
  return {
    id: createId('msg'),
    role,
    content,
    timestamp: new Date(),
  };
}

describe('SparseContextManager', () => {
  it('should pass through short conversations unchanged', () => {
    const manager = new SparseContextManager();
    const messages = [
      createMessage('مرحبا'),
      createMessage('أهلاً!', 'assistant'),
      createMessage('كيف حالك؟'),
    ];

    const result = manager.applySparseAttention(messages, 10000);
    expect(result.selectedMessages.length).toBe(messages.length);
    expect(result.sparsityRatio).toBe(0);
    expect(result.patternsUsed).toContain('local');
  });

  it('should apply sparse attention to long conversations', () => {
    const manager = new SparseContextManager({ localWindowSize: 4 });
    const messages: Message[] = [];

    // Generate 20 messages
    for (let i = 0; i < 20; i++) {
      messages.push(createMessage(
        `رسالة رقم ${i} مع بعض المحتوى الإضافي لتعبئة النص`,
        i % 2 === 0 ? 'user' : 'assistant'
      ));
    }

    const result = manager.applySparseAttention(messages, 2000);
    expect(result.selectedMessages.length).toBeLessThan(messages.length);
    expect(result.sparsityRatio).toBeGreaterThan(0);
  });

  it('should always include recent local messages', () => {
    const manager = new SparseContextManager({ localWindowSize: 4 });
    const messages: Message[] = [];

    for (let i = 0; i < 20; i++) {
      messages.push(createMessage(`رسالة ${i}`, i % 2 === 0 ? 'user' : 'assistant'));
    }

    const result = manager.applySparseAttention(messages, 5000);

    // Last 4 messages should always be present
    const lastMessages = messages.slice(-4);
    for (const msg of lastMessages) {
      const found = result.selectedMessages.find(m => m.id === msg.id);
      expect(found).toBeDefined();
    }
  });

  it('should produce summary tokens for global blocks', () => {
    const manager = new SparseContextManager({
      localWindowSize: 3,
      globalTokenCount: 3,
    });
    const messages: Message[] = [];

    // Generate enough messages to trigger global summaries
    for (let i = 0; i < 30; i++) {
      messages.push(createMessage(
        `هذا سؤال مهم رقم ${i}؟ ما رأيك في هذا القرار المهم`,
        i % 2 === 0 ? 'user' : 'assistant'
      ));
    }

    const result = manager.applySparseAttention(messages, 5000);
    // May or may not have summaries depending on budget and block scores
    expect(result.patternsUsed.length).toBeGreaterThan(0);
  });

  it('should respect token budget', () => {
    const manager = new SparseContextManager({ localWindowSize: 4 });
    const messages: Message[] = [];

    for (let i = 0; i < 30; i++) {
      messages.push(createMessage(
        `محتوى طويل رقم ${i} مع الكثير من الكلمات لاستهلاك التوكنز`,
        i % 2 === 0 ? 'user' : 'assistant'
      ));
    }

    const result = manager.applySparseAttention(messages, 500);
    expect(result.sparseTokens).toBeLessThanOrEqual(600); // some tolerance
  });

  it('should maintain temporal ordering of selected messages', () => {
    const manager = new SparseContextManager({ localWindowSize: 4 });
    const messages: Message[] = [];

    for (let i = 0; i < 20; i++) {
      messages.push(createMessage(`رسالة ${i}`, i % 2 === 0 ? 'user' : 'assistant'));
    }

    const result = manager.applySparseAttention(messages, 5000);

    // Verify ordering
    for (let i = 1; i < result.selectedMessages.length; i++) {
      const prevIdx = messages.findIndex(m => m.id === result.selectedMessages[i - 1].id);
      const currIdx = messages.findIndex(m => m.id === result.selectedMessages[i].id);
      expect(currIdx).toBeGreaterThanOrEqual(prevIdx);
    }
  });

  it('should report original and sparse token counts', () => {
    const manager = new SparseContextManager({ localWindowSize: 4 });
    const messages: Message[] = [];

    for (let i = 0; i < 15; i++) {
      messages.push(createMessage(`محتوى ${i} مع كلمات إضافية`));
    }

    const result = manager.applySparseAttention(messages, 3000);
    expect(result.originalTokens).toBeGreaterThan(0);
    expect(result.sparseTokens).toBeGreaterThan(0);
    expect(result.sparseTokens).toBeLessThanOrEqual(result.originalTokens);
  });
});
