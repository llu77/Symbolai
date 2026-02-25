// ============================================================
// src/knowledge/hybrid-search.ts — Hybrid Search (Vector + Keyword)
// ============================================================

import type { KnowledgeQuery, KnowledgeResult } from '../types/knowledge';
import { logger } from '../lib/logger';

interface VectorDBClient {
  search(params: {
    vector: number[];
    limit: number;
    filter?: Record<string, unknown>;
  }): Promise<{ id: string; score: number; payload: Record<string, any> }[]>;
}

interface EmbeddingService {
  embed(text: string): Promise<number[]>;
}

export class HybridSearch {
  constructor(
    private vectorDB: VectorDBClient | null,
    private embedder: EmbeddingService | null,
    private db: any,
  ) {}

  async search(query: KnowledgeQuery): Promise<KnowledgeResult[]> {
    const hybridWeight = query.hybridWeight ?? 0.7;
    const limit = query.limit || 10;

    const [vectorResults, keywordResults] = await Promise.allSettled([
      this.vectorSearch(query, limit * 2),
      this.keywordSearch(query, limit * 2),
    ]);

    const vResults = vectorResults.status === 'fulfilled' ? vectorResults.value : [];
    const kResults = keywordResults.status === 'fulfilled' ? keywordResults.value : [];

    const merged = this.mergeResults(vResults, kResults, hybridWeight);
    const reranked = this.rerank(query.text, merged.slice(0, limit * 2));

    return reranked.slice(0, limit);
  }

  private async vectorSearch(query: KnowledgeQuery, limit: number): Promise<KnowledgeResult[]> {
    if (!this.vectorDB || !this.embedder) return [];

    const embedding = query.embedding || await this.embedder.embed(query.text);

    const filter: Record<string, unknown> = {};
    if (query.categories?.length) filter.category = { $in: query.categories };
    if (query.minReliability) filter.reliability = { $gte: query.minReliability };

    const results = await this.vectorDB.search({ vector: embedding, limit, filter });

    return results.map(r => ({
      document: {
        id: r.id,
        content: r.payload.content || '',
        contentHash: r.payload.contentHash || '',
        metadata: r.payload as any,
      },
      vectorScore: r.score,
      keywordScore: 0,
      combinedScore: r.score,
    }));
  }

  private async keywordSearch(query: KnowledgeQuery, limit: number): Promise<KnowledgeResult[]> {
    if (!this.db) return [];

    try {
      const result = await this.db.query(
        `SELECT id, content, source, category, reliability, created_at, updated_at,
                ts_rank_cd(search_vector, plainto_tsquery('simple', $1)) AS rank
         FROM knowledge_documents
         WHERE search_vector @@ plainto_tsquery('simple', $1)
         ORDER BY rank DESC
         LIMIT $2`,
        [query.text, limit]
      );

      return result.rows.map((r: any) => ({
        document: {
          id: r.id,
          content: r.content,
          contentHash: '',
          metadata: {
            source: r.source,
            category: r.category,
            language: 'ar' as const,
            reliability: parseFloat(r.reliability),
            createdAt: r.created_at,
            updatedAt: r.updated_at,
            accessCount: 0,
          },
        },
        vectorScore: 0,
        keywordScore: r.rank,
        combinedScore: r.rank,
      }));
    } catch (err) {
      logger.warn({ err }, 'Keyword search failed');
      return [];
    }
  }

  private mergeResults(
    vectorResults: KnowledgeResult[],
    keywordResults: KnowledgeResult[],
    hybridWeight: number,
  ): KnowledgeResult[] {
    const resultMap = new Map<string, KnowledgeResult>();

    for (const r of vectorResults) {
      resultMap.set(r.document.id, {
        ...r,
        combinedScore: r.vectorScore * hybridWeight,
      });
    }

    for (const r of keywordResults) {
      const existing = resultMap.get(r.document.id);
      if (existing) {
        existing.keywordScore = r.keywordScore;
        existing.combinedScore += r.keywordScore * (1 - hybridWeight);
      } else {
        resultMap.set(r.document.id, {
          ...r,
          combinedScore: r.keywordScore * (1 - hybridWeight),
        });
      }
    }

    return Array.from(resultMap.values())
      .sort((a, b) => b.combinedScore - a.combinedScore);
  }

  private rerank(query: string, results: KnowledgeResult[]): KnowledgeResult[] {
    if (results.length <= 3) return results;

    return results.map(r => {
      let bonus = 0;
      const content = r.document.content.toLowerCase();
      const queryTerms = query.toLowerCase().split(/\s+/);

      const matchCount = queryTerms.filter(t => content.includes(t)).length;
      bonus += (matchCount / Math.max(queryTerms.length, 1)) * 0.1;

      bonus += (r.document.metadata.reliability || 0.5) * 0.05;

      const age = Date.now() - new Date(r.document.metadata.createdAt).getTime();
      const dayAge = age / (1000 * 60 * 60 * 24);
      bonus += Math.max(0, 0.05 - dayAge * 0.001);

      return {
        ...r,
        rerankedScore: r.combinedScore + bonus,
        combinedScore: r.combinedScore + bonus,
      };
    }).sort((a, b) => b.combinedScore - a.combinedScore);
  }
}
