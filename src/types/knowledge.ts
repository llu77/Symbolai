// ============================================================
// src/types/knowledge.ts — أنواع قاعدة المعرفة
// ============================================================

export interface KnowledgeDocument {
  id: string;
  content: string;
  contentHash: string;
  metadata: {
    source: string;
    category: 'general' | 'domain' | 'conversation' | 'manus' | 'web';
    subcategory?: string;
    language: 'ar' | 'en';
    reliability: number;
    createdAt: Date;
    updatedAt: Date;
    lastAccessedAt?: Date;
    accessCount: number;
    chunkIndex?: number;
    parentDocId?: string;
  };
}

export interface KnowledgeQuery {
  text: string;
  embedding?: number[];
  categories?: string[];
  minReliability?: number;
  limit?: number;
  hybridWeight?: number;
}

export interface KnowledgeResult {
  document: KnowledgeDocument;
  vectorScore: number;
  keywordScore: number;
  combinedScore: number;
  rerankedScore?: number;
}

export interface ChunkOptions {
  maxTokens: number;
  overlapTokens: number;
  strategy: 'sentence' | 'paragraph' | 'semantic' | 'header';
  preserveContext: boolean;
}
