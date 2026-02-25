// ============================================================
// src/knowledge/embedding-service.ts — Embedding Service
// ============================================================

import { CacheManager } from '../infra/cache';
import { logger } from '../lib/logger';

export class EmbeddingService {
  private apiKey: string | null;
  private cache: CacheManager;
  private model = 'text-embedding-3-large';
  private dimensions = 3072;

  constructor(apiKey: string | null, cache: CacheManager) {
    this.apiKey = apiKey;
    this.cache = cache;
  }

  async embed(text: string): Promise<number[]> {
    // Check cache first
    const cacheKey = `embed:${await this.hash(text)}`;
    const cached = await this.cache.get<number[]>(cacheKey);
    if (cached) return cached;

    if (!this.apiKey) {
      logger.warn('No OpenAI API key — returning zero vector');
      return new Array(this.dimensions).fill(0);
    }

    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        input: text,
        dimensions: this.dimensions,
      }),
    });

    if (!response.ok) {
      throw new Error(`Embedding API error: ${response.status}`);
    }

    const data: any = await response.json();
    const embedding = data.data[0].embedding;

    await this.cache.set(cacheKey, embedding, 86400); // 24 hours
    return embedding;
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    if (!this.apiKey) {
      return texts.map(() => new Array(this.dimensions).fill(0));
    }

    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        input: texts,
        dimensions: this.dimensions,
      }),
    });

    if (!response.ok) {
      throw new Error(`Embedding batch API error: ${response.status}`);
    }

    const data: any = await response.json();
    return data.data.map((d: any) => d.embedding);
  }

  private async hash(text: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('').substring(0, 16);
  }
}
