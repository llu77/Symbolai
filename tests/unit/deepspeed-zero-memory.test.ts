// ============================================================
// tests/unit/deepspeed-zero-memory.test.ts — ZeRO Memory Tests
// ============================================================

import { describe, it, expect } from 'bun:test';
import { ZeROMemoryOptimizer } from '../../src/deepspeed/zero-memory';
import type { Message } from '../../src/types/core';
import type { MemoryEntry } from '../../src/types/memory';
import { createId } from '../../src/types/core';

function createMessage(content: string, role: 'user' | 'assistant' = 'user'): Message {
  return {
    id: createId('msg'),
    role,
    content,
    timestamp: new Date(),
  };
}

function createMemory(content: string, confidence: number = 0.8): MemoryEntry {
  return {
    id: createId('mem'),
    userId: createId('usr'),
    type: 'fact',
    source: 'conversation',
    content,
    confidence,
    lastAccessed: new Date(),
    accessCount: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

describe('ZeROMemoryOptimizer', () => {
  it('should optimize context within GPU budget', () => {
    const optimizer = new ZeROMemoryOptimizer({ gpuBudget: 500 });
    const messages = Array.from({ length: 10 }, (_, i) =>
      createMessage(`رسالة رقم ${i} مع بعض المحتوى`, i % 2 === 0 ? 'user' : 'assistant')
    );
    const memories = [
      createMemory('المستخدم يفضل العربية', 0.9),
      createMemory('يهتم بالبرمجة', 0.7),
    ];

    const result = optimizer.optimizeContext(messages, memories, 'رسالة جديدة');
    expect(result.totalTokens).toBeGreaterThan(0);
    expect(result.layersUsed).toBeGreaterThan(0);
  });

  it('should prioritize recent messages', () => {
    const optimizer = new ZeROMemoryOptimizer({ gpuBudget: 200 });
    const messages = Array.from({ length: 20 }, (_, i) =>
      createMessage(`رسالة ${i}`)
    );

    const result = optimizer.optimizeContext(messages, [], 'جديد');
    // Recent messages should be included when budget is tight
    const lastMsg = messages[messages.length - 1];
    const found = result.messages.find(m => m.id === lastMsg.id);
    expect(found).toBeDefined();
  });

  it('should handle empty inputs', () => {
    const optimizer = new ZeROMemoryOptimizer();
    const result = optimizer.optimizeContext([], [], 'رسالة');
    expect(result.messages.length).toBe(0);
    expect(result.memories.length).toBe(0);
    expect(result.totalTokens).toBeGreaterThan(0); // current message tokens
  });

  it('should include high-confidence memories', () => {
    const optimizer = new ZeROMemoryOptimizer({ gpuBudget: 2000 });
    const messages = [createMessage('مرحبا')];
    const memories = [
      createMemory('ذكرى مهمة', 0.95),
      createMemory('ذكرى أقل أهمية', 0.3),
    ];

    const result = optimizer.optimizeContext(messages, memories, 'سؤال');
    // With enough budget, both should load
    expect(result.memories.length).toBeGreaterThan(0);
  });

  it('should return compression ratio', () => {
    const optimizer = new ZeROMemoryOptimizer({ gpuBudget: 500 });
    const messages = Array.from({ length: 15 }, (_, i) =>
      createMessage(`محتوى طويل نسبياً ${i} مع كلمات إضافية كثيرة جداً`)
    );

    const result = optimizer.optimizeContext(messages, [], 'جديد');
    expect(result.compressionRatio).toBeGreaterThan(0);
    expect(result.compressionRatio).toBeLessThanOrEqual(1);
  });

  it('should provide memory stats', () => {
    const optimizer = new ZeROMemoryOptimizer();
    const messages = [createMessage('test')];
    optimizer.optimizeContext(messages, [], 'test');

    const stats = optimizer.getStats();
    expect(stats.gpuBudget).toBeGreaterThan(0);
    expect(stats.cpuBudget).toBeGreaterThan(0);
    expect(stats.layersTotal).toBeGreaterThanOrEqual(0);
  });

  it('should adjust budget dynamically', () => {
    const optimizer = new ZeROMemoryOptimizer({ gpuBudget: 1000 });
    optimizer.adjustBudget(2000, 8000);

    const stats = optimizer.getStats();
    expect(stats.gpuBudget).toBe(2000);
    expect(stats.cpuBudget).toBe(8000);
  });

  it('should handle large message sets without errors', () => {
    const optimizer = new ZeROMemoryOptimizer({ gpuBudget: 3000 });
    const messages = Array.from({ length: 100 }, (_, i) =>
      createMessage(`Message ${i}: Some content here`)
    );
    const memories = Array.from({ length: 20 }, (_, i) =>
      createMemory(`Memory ${i}`, Math.random())
    );

    const result = optimizer.optimizeContext(messages, memories, 'query');
    expect(result.messages.length).toBeGreaterThan(0);
    expect(result.totalTokens).toBeLessThanOrEqual(3100); // budget + tolerance
  });
});
