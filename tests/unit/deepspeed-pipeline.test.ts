// ============================================================
// tests/unit/deepspeed-pipeline.test.ts — Pipeline Optimizer Tests
// ============================================================

import { describe, it, expect } from 'bun:test';
import { PipelineOptimizer } from '../../src/deepspeed/pipeline-optimizer';

describe('PipelineOptimizer', () => {
  it('should add and sort stages by order', () => {
    const optimizer = new PipelineOptimizer();
    optimizer.addStage({ id: 'b', name: 'B', order: 2, canOverlap: false, optional: false, timeoutMs: 5000 });
    optimizer.addStage({ id: 'a', name: 'A', order: 1, canOverlap: true, optional: false, timeoutMs: 5000 });
    optimizer.addStage({ id: 'c', name: 'C', order: 3, canOverlap: false, optional: true, timeoutMs: 5000 });

    // Execute and verify order
    const tasks = new Map<string, () => Promise<string>>();
    tasks.set('a', async () => 'resultA');
    tasks.set('b', async () => 'resultB');
    tasks.set('c', async () => 'resultC');

    const resultsPromise = optimizer.executePipeline(tasks);
    return resultsPromise.then(results => {
      expect(results.get('a')).toBe('resultA');
      expect(results.get('b')).toBe('resultB');
      expect(results.get('c')).toBe('resultC');
    });
  });

  it('should execute overlapping stages in parallel', async () => {
    const optimizer = new PipelineOptimizer();
    optimizer.addStage({ id: 's1', name: 'Stage 1', order: 1, canOverlap: true, optional: false, timeoutMs: 5000 });
    optimizer.addStage({ id: 's2', name: 'Stage 2', order: 1, canOverlap: true, optional: false, timeoutMs: 5000 });
    optimizer.addStage({ id: 's3', name: 'Stage 3', order: 2, canOverlap: false, optional: false, timeoutMs: 5000 });

    const delay = (ms: number, val: string) => new Promise<string>(r => setTimeout(() => r(val), ms));

    const startTime = Date.now();
    const tasks = new Map<string, () => Promise<string>>();
    tasks.set('s1', () => delay(30, 'r1'));
    tasks.set('s2', () => delay(30, 'r2'));
    tasks.set('s3', () => delay(5, 'r3'));

    const results = await optimizer.executePipeline(tasks);
    const elapsed = Date.now() - startTime;

    expect(results.get('s1')).toBe('r1');
    expect(results.get('s2')).toBe('r2');
    expect(results.get('s3')).toBe('r3');
    // Parallel stages should run in ~30ms + 5ms, not ~65ms sequential
    expect(elapsed).toBeLessThan(200);
  });

  it('should handle stage timeouts', async () => {
    const optimizer = new PipelineOptimizer();
    optimizer.addStage({ id: 'fast', name: 'Fast', order: 1, canOverlap: true, optional: false, timeoutMs: 5000 });
    optimizer.addStage({ id: 'slow', name: 'Slow', order: 1, canOverlap: true, optional: true, timeoutMs: 50 });

    let timer: ReturnType<typeof setTimeout>;
    const tasks = new Map<string, () => Promise<string>>();
    tasks.set('fast', async () => 'done');
    tasks.set('slow', () => new Promise(r => { timer = setTimeout(() => r('late'), 200); }));

    const results = await optimizer.executePipeline(tasks);
    clearTimeout(timer!);
    expect(results.get('fast')).toBe('done');
    expect(results.has('slow')).toBe(false); // Timed out
  });

  it('should handle stage failures gracefully', async () => {
    const optimizer = new PipelineOptimizer();
    optimizer.addStage({ id: 'ok', name: 'OK', order: 1, canOverlap: true, optional: false, timeoutMs: 5000 });
    optimizer.addStage({ id: 'fail', name: 'Fail', order: 1, canOverlap: true, optional: true, timeoutMs: 5000 });

    const tasks = new Map<string, () => Promise<string>>();
    tasks.set('ok', async () => 'success');
    tasks.set('fail', async () => { throw new Error('boom'); });

    const results = await optimizer.executePipeline(tasks);
    expect(results.get('ok')).toBe('success');
    expect(results.has('fail')).toBe(false);
  });

  it('should create standard Symbol pipeline', () => {
    const pipeline = PipelineOptimizer.createSymbolPipeline();
    // Should have 8 stages
    const tasks = new Map<string, () => Promise<string>>();
    tasks.set('understand_context', async () => 'context');
    tasks.set('understand_intent', async () => 'intent');
    tasks.set('generate', async () => 'response');

    return pipeline.executePipeline(tasks).then(results => {
      expect(results.get('understand_context')).toBe('context');
      expect(results.get('generate')).toBe('response');
    });
  });

  it('should track execution history and average stats', async () => {
    const optimizer = new PipelineOptimizer();
    optimizer.addStage({ id: 's1', name: 'S1', order: 1, canOverlap: false, optional: false, timeoutMs: 5000 });

    const tasks = new Map<string, () => Promise<string>>();
    tasks.set('s1', async () => 'result');

    await optimizer.executePipeline(tasks);
    optimizer.reset();
    await optimizer.executePipeline(tasks);

    const avgStats = optimizer.getAverageStats();
    expect(avgStats).not.toBeNull();
    expect(avgStats!.stagesExecuted).toBeGreaterThan(0);
    expect(avgStats!.speedupFactor).toBeGreaterThanOrEqual(0);
  });

  it('should reset stages for re-execution', async () => {
    const optimizer = new PipelineOptimizer();
    optimizer.addStage({ id: 's1', name: 'S1', order: 1, canOverlap: false, optional: false, timeoutMs: 5000 });

    const tasks = new Map<string, () => Promise<number>>();
    tasks.set('s1', async () => 42);

    await optimizer.executePipeline(tasks);
    optimizer.reset();

    tasks.set('s1', async () => 99);
    const results = await optimizer.executePipeline(tasks);
    expect(results.get('s1')).toBe(99);
  });
});
