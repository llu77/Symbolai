// ============================================================
// src/types/search.ts — أنواع البحث
// ============================================================

export interface SearchResult {
  title: string;
  snippet: string;
  url: string;
  rank: number;
}

export interface SearchOptions {
  query: string;
  limit?: number;
  freshness?: 'day' | 'week' | 'month';
  language?: 'ar' | 'en';
}
