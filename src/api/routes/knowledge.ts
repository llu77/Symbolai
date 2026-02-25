// ============================================================
// src/api/routes/knowledge.ts — Knowledge Base Routes
// ============================================================

import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../../types/hono-env';
import type { KnowledgeResult } from '../../types/knowledge';
import { ValidationError } from '../../types/errors';
import { logger } from '../../lib/logger';

const knowledge = new Hono<AppEnv>();

const AddDocumentSchema = z.object({
  content: z.string().min(1).max(50_000),
  source: z.string().min(1),
  category: z.enum(['general', 'domain', 'conversation', 'manus', 'web']).default('general'),
  language: z.enum(['ar', 'en']).default('ar'),
  reliability: z.number().min(0).max(1).default(0.7),
});

/** POST /knowledge — Add document */
knowledge.post('/knowledge', async (c) => {
  const kb = c.get('knowledgeBase');
  if (!kb) {
    return c.json({ success: false, error: 'Knowledge base not available' }, 503);
  }

  const body = await c.req.json().catch(() => ({}));
  const parsed = AddDocumentSchema.safeParse(body);

  if (!parsed.success) {
    const errors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.');
      if (!errors[path]) errors[path] = [];
      errors[path].push(issue.message);
    }
    throw new ValidationError('بيانات غير صالحة', errors);
  }

  const id = await kb.addDocument({
    content: parsed.data.content,
    metadata: {
      source: parsed.data.source,
      category: parsed.data.category,
      language: parsed.data.language,
      reliability: parsed.data.reliability,
      createdAt: new Date(),
      updatedAt: new Date(),
      accessCount: 0,
    },
  });

  return c.json({ success: true, data: { id } }, 201);
});

/** GET /knowledge/search — Search knowledge base */
knowledge.get('/knowledge/search', async (c) => {
  const kb = c.get('knowledgeBase');
  if (!kb) {
    return c.json({ success: true, data: [] });
  }

  const query = c.req.query('q') || '';
  const limit = parseInt(c.req.query('limit') || '10');

  if (!query) {
    return c.json({ success: false, error: 'Query parameter "q" is required' }, 400);
  }

  const results = await kb.hybridSearch({
    text: query,
    limit,
    hybridWeight: 0.7,
  });

  return c.json({
    success: true,
    data: results.map((r: KnowledgeResult) => ({
      id: r.document.id,
      content: r.document.content,
      source: r.document.metadata.source,
      score: r.combinedScore,
    })),
  });
});

export { knowledge as knowledgeRoutes };
