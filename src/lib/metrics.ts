// ============================================================
// src/lib/metrics.ts — Prometheus metrics (stub)
// ============================================================

class Counter {
  private value = 0;
  constructor(private name: string) {}
  inc(labels?: Record<string, string>) { this.value++; }
  get() { return this.value; }
}

class Histogram {
  private values: number[] = [];
  constructor(private name: string) {}
  observe(value: number, labels?: Record<string, string>) { this.values.push(value); }
  get() { return this.values; }
}

export const metrics = {
  requestCount: new Counter('symbol_requests_total'),
  requestLatency: new Histogram('symbol_request_duration_ms'),
  llmCalls: new Counter('symbol_llm_calls_total'),
  llmLatency: new Histogram('symbol_llm_duration_ms'),
  llmCost: new Histogram('symbol_llm_cost_usd'),
  errors: new Counter('symbol_errors_total'),
};
