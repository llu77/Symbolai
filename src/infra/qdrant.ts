// ============================================================
// src/infra/qdrant.ts — Qdrant Vector DB Client
// ============================================================

import { QdrantClient } from '@qdrant/js-client-rest';
import { logger } from '../lib/logger';

let qdrantClient: QdrantClient | null = null;

export function createQdrantClient(url: string): QdrantClient {
  qdrantClient = new QdrantClient({ url });
  logger.info({ url }, 'Qdrant client created');
  return qdrantClient;
}

export function getQdrant(): QdrantClient | null {
  return qdrantClient;
}

export async function ensureCollections(client: QdrantClient): Promise<void> {
  const collections = [
    { name: 'knowledge', vectorSize: 3072 },
    { name: 'memory', vectorSize: 3072 },
  ];

  for (const col of collections) {
    try {
      await client.getCollection(col.name);
      logger.info({ collection: col.name }, 'Collection exists');
    } catch {
      await client.createCollection(col.name, {
        vectors: { size: col.vectorSize, distance: 'Cosine' },
      });
      logger.info({ collection: col.name }, 'Collection created');
    }
  }
}
