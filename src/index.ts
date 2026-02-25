// ============================================================
// src/index.ts — Symbol AI Entry Point
// ============================================================

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { AppEnv } from './types/hono-env';

// Config & Infra
import { loadConfig } from './core/config';
import { createDatabasePool, runMigrations } from './infra/database';
import { createRedisClient } from './infra/redis';
import { createQdrantClient, ensureCollections } from './infra/qdrant';
import { CacheManager } from './infra/cache';

// Core
import { LLMManager } from './llm/llm-manager';
import { CostTracker } from './llm/cost-tracker';
import { PersonaEngine } from './persona/persona-engine';
import { Orchestrator } from './core/orchestrator';
import { ReasoningEngine } from './reasoning/reasoning-engine';

// Memory & Knowledge
import { MemoryManager } from './memory/memory-manager';
import { KnowledgeBase } from './knowledge/knowledge-base';
import { EmbeddingService } from './knowledge/embedding-service';

// External
import { ProactiveEngine } from './proactive/proactive-engine';
import { SearchOrchestrator } from './search/search-orchestrator';
import { ManusClient } from './manus/manus-client';
import { LearningModule } from './learning/learning-module';

// API
import { requestLogger } from './api/middleware/request-logger';
import { authMiddleware } from './api/middleware/auth';
import { rateLimiter } from './api/middleware/rate-limiter';
import { chatRoutes } from './api/routes/chat';
import { sessionRoutes } from './api/routes/sessions';
import { knowledgeRoutes } from './api/routes/knowledge';
import { adminRoutes } from './api/routes/admin';

// Lib
import { globalErrorHandler } from './lib/errors';
import { logger } from './lib/logger';

// ══════════════════════════════════════════════
// BOOTSTRAP
// ══════════════════════════════════════════════

async function bootstrap() {
  logger.info('╔══════════════════════════════════════╗');
  logger.info('║         SYMBOL AI v2.0               ║');
  logger.info('║   "أنا لا أجيب فقط... أنا أفكر معك"  ║');
  logger.info('╚══════════════════════════════════════╝');

  // 1. Load config
  const config = loadConfig();
  logger.info({ port: config.port }, 'Configuration loaded');

  // 2. Initialize infrastructure (optional — graceful degradation)
  let db: any = null;
  let redis: any = null;
  let qdrant: any = null;

  if (config.databaseUrl) {
    try {
      db = createDatabasePool(config.databaseUrl);
      await runMigrations(db);
      logger.info('Database ready');
    } catch (err) {
      logger.warn({ err }, 'Database not available — running without persistence');
      db = null;
    }
  }

  if (config.redisUrl) {
    try {
      redis = createRedisClient(config.redisUrl);
      await redis.connect();
      logger.info('Redis ready');
    } catch (err) {
      logger.warn({ err }, 'Redis not available — using in-memory fallback');
      redis = null;
    }
  }

  if (config.qdrantUrl) {
    try {
      qdrant = createQdrantClient(config.qdrantUrl);
      await ensureCollections(qdrant);
      logger.info('Qdrant ready');
    } catch (err) {
      logger.warn({ err }, 'Qdrant not available — vector search disabled');
      qdrant = null;
    }
  }

  const cache = new CacheManager(redis);

  // 3. Initialize services
  const llm = new LLMManager({ ANTHROPIC_API_KEY: config.anthropicApiKey });
  const costTracker = new CostTracker(db, redis);
  const persona = new PersonaEngine();
  const reasoning = new ReasoningEngine(llm);
  const memory = new MemoryManager(redis, db);
  const embedder = new EmbeddingService(config.openaiApiKey || null, cache);
  const kb = new KnowledgeBase(qdrant, embedder, db);
  const proactive = new ProactiveEngine(llm);
  const search = new SearchOrchestrator(config.braveApiKey || null, cache);
  const manus = config.manusApiUrl && config.manusApiKey
    ? new ManusClient(config.manusApiUrl, config.manusApiKey)
    : null;
  const learning = new LearningModule(db);

  // 4. Create orchestrator
  const orchestrator = new Orchestrator(
    persona, llm, costTracker, config,
    reasoning, kb, memory, proactive, search, manus, learning,
  );

  logger.info('All services initialized');

  // 5. Create Hono app
  const app = new Hono<AppEnv>();

  // Global middleware
  app.use('*', cors());
  app.use('*', requestLogger);
  app.onError(globalErrorHandler);

  // Health check
  app.get('/api/v1/health', (c) => c.json({
    status: 'ok',
    version: '2.0.0',
    service: 'symbol-ai',
    timestamp: new Date().toISOString(),
    infrastructure: {
      database: db ? 'connected' : 'unavailable',
      redis: redis ? 'connected' : 'unavailable',
      qdrant: qdrant ? 'connected' : 'unavailable',
    },
  }));

  // Auth + rate limiting for API routes
  app.use('/api/v1/chat*', authMiddleware);
  app.use('/api/v1/chat*', rateLimiter);
  app.use('/api/v1/sessions*', authMiddleware);
  app.use('/api/v1/knowledge*', authMiddleware);
  app.use('/api/v1/admin*', authMiddleware);

  // Inject dependencies
  app.use('/api/v1/*', async (c, next) => {
    c.set('orchestrator', orchestrator);
    c.set('db', db);
    c.set('knowledgeBase', kb);
    await next();
  });

  // Mount routes
  app.route('/api/v1', chatRoutes);
  app.route('/api/v1', sessionRoutes);
  app.route('/api/v1', knowledgeRoutes);
  app.route('/api/v1', adminRoutes);

  // Start server
  logger.info({ port: config.port }, 'Symbol AI is ready!');

  return {
    port: config.port,
    fetch: app.fetch,
  };
}

// Run
const server = await bootstrap();
export default server;
