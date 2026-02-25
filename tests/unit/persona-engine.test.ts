// ============================================================
// tests/unit/persona-engine.test.ts
// ============================================================

import { describe, it, expect } from 'bun:test';
import { PersonaEngine } from '../../src/persona/persona-engine';

describe('PersonaEngine', () => {
  const engine = new PersonaEngine();

  it('should detect empathetic mood for frustration', () => {
    const state = engine.analyzeAndAdapt('هذا صعب جداً ومحبط', []);
    expect(state.mood).toBe('empathetic');
    expect(state.activeTraits).toContain('empathetic');
    expect(state.activeTraits).toContain('honest');
  });

  it('should detect focused mood for errors', () => {
    const state = engine.analyzeAndAdapt('هناك خطأ في الكود', []);
    expect(state.mood).toBe('focused');
    expect(state.activeTraits).toContain('analytical');
  });

  it('should detect curious mood for questions', () => {
    const state = engine.analyzeAndAdapt('لماذا يحدث هذا؟', []);
    expect(state.mood).toBe('curious');
    expect(state.activeTraits).toContain('curious');
  });

  it('should detect playful mood for creative ideas', () => {
    const state = engine.analyzeAndAdapt('لدي فكرة رائعة!', []);
    expect(state.mood).toBe('playful');
  });

  it('should default to analytical mood', () => {
    const state = engine.analyzeAndAdapt('سيمبول', []);
    expect(state.mood).toBe('analytical');
  });

  it('should always include honest trait', () => {
    const state = engine.analyzeAndAdapt('أي رسالة', []);
    expect(state.activeTraits).toContain('honest');
  });

  it('should build system prompt with Arabic content', () => {
    const state = engine.analyzeAndAdapt('مرحبا', []);
    const prompt = engine.buildSystemPrompt(state);
    expect(prompt).toContain('Symbol AI');
    expect(prompt).toContain('سيمبول');
    expect(prompt).toContain(state.mood);
  });

  it('should increase engagement with conversation history', () => {
    const history = Array(10).fill(null).map((_, i) => ({
      id: `msg_${i}` as any,
      role: 'user' as const,
      content: 'test',
      timestamp: new Date(),
    }));
    const state = engine.analyzeAndAdapt('test', history);
    expect(state.engagementLevel).toBeGreaterThan(0.6);
  });
});
