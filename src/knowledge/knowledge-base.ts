// ============================================================
// src/knowledge/knowledge-base.ts — Knowledge Base
// ============================================================

import type { KnowledgeQuery, KnowledgeResult, KnowledgeDocument } from '../types/knowledge';
import { HybridSearch } from './hybrid-search';
import { logger } from '../lib/logger';

export class KnowledgeBase {
  private hybridSearchEngine: HybridSearch;

  constructor(vectorDB: any, embedder: any, db: any) {
    this.hybridSearchEngine = new HybridSearch(vectorDB, embedder, db);
  }

  async hybridSearch(query: KnowledgeQuery): Promise<KnowledgeResult[]> {
    return this.hybridSearchEngine.search(query);
  }

  async addDocument(doc: Omit<KnowledgeDocument, 'id' | 'contentHash'>): Promise<string> {
    const id = `kb_${crypto.randomUUID().replace(/-/g, '').substring(0, 16)}`;
    const contentHash = await this.hashContent(doc.content);

    logger.info({ id, source: doc.metadata.source }, 'Adding knowledge document');
    // Actual storage would go through vectorDB and DB
    return id;
  }

  private async hashContent(content: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(content);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }
}
