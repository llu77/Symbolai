// ============================================================
// src/search/brave-client.ts — Brave Search API Client
// ============================================================

import type { SearchResult } from '../types/search';
import { withTimeout } from '../lib/timeout';
import { logger } from '../lib/logger';

export class BraveSearchClient {
  private baseUrl = 'https://api.search.brave.com/res/v1/web/search';

  constructor(private apiKey: string) {}

  async search(query: string, limit = 5): Promise<SearchResult[]> {
    const url = new URL(this.baseUrl);
    url.searchParams.set('q', query);
    url.searchParams.set('count', String(limit));

    const response = await withTimeout(
      fetch(url.toString(), {
        headers: {
          'Accept': 'application/json',
          'Accept-Encoding': 'gzip',
          'X-Subscription-Token': this.apiKey,
        },
      }),
      8000,
      'Brave search timeout'
    );

    if (!response.ok) {
      throw new Error(`Brave API ${response.status}: ${await response.text()}`);
    }

    const data: any = await response.json();
    const webResults = data.web?.results || [];

    return webResults.map((r: any, i: number) => ({
      title: r.title || '',
      snippet: r.description || '',
      url: r.url || '',
      rank: i + 1,
    }));
  }
}
