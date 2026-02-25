// ============================================================
// src/core/token-budget.ts — Token Budget Manager
// ============================================================

export class TokenBudget {
  private allocations: Map<string, number> = new Map();
  private total: number;

  constructor(private maxTokens: number) {
    this.total = 0;
  }

  allocate(category: string, tokens: number): void {
    const current = this.allocations.get(category) || 0;
    const newTotal = this.total - current + tokens;

    if (newTotal > this.maxTokens) {
      throw new Error(
        `Token budget exceeded: ${newTotal} > ${this.maxTokens}. ` +
        `Category "${category}" requested ${tokens}, ` +
        `available: ${this.maxTokens - this.total + current}`
      );
    }

    this.allocations.set(category, tokens);
    this.total = newTotal;
  }

  remaining(): number {
    return this.maxTokens - this.total;
  }

  summary(): Record<string, number> {
    return {
      ...Object.fromEntries(this.allocations),
      _remaining: this.remaining(),
      _total: this.total,
      _max: this.maxTokens,
    };
  }
}
