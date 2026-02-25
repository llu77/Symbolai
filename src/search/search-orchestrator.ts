// ============================================================
// src/search/search-orchestrator.ts — Search Orchestrator
// ============================================================

import type { SearchResult } from '../types/search';
import { BraveSearchClient } from './brave-client';
import { CacheManager } from '../infra/cache';
import { logger } from '../lib/logger';

export class SearchOrchestrator {
  private braveClient: BraveSearchClient | null;
  private cache: CacheManager;

  constructor(braveApiKey: string | null, cache: CacheManager) {
    this.braveClient = braveApiKey ? new BraveSearchClient(braveApiKey) : null;
    this.cache = cache;
  }

  async search(query: string, limit = 5): Promise<SearchResult[]> {
    // Check cache
    const cacheKey = `search:${query.substring(0, 100)}`;
    const cached = await this.cache.get<SearchResult[]>(cacheKey);
    if (cached) return cached;

    if (!this.braveClient) {
      logger.warn('No Brave API key — web search disabled');
      return [];
    }

    try {
      const results = await this.braveClient.search(query, limit);
      const deduped = this.deduplicate(results);

      await this.cache.set(cacheKey, deduped, 300); // 5 minutes
      return deduped;
    } catch (err) {
      logger.error({ err }, 'Web search failed');
      return [];
    }
  }

  private deduplicate(results: SearchResult[]): SearchResult[] {
    const seen = new Set<string>();
    return results.filter(r => {
      const key = r.url;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
}
