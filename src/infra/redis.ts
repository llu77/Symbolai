// ============================================================
// src/infra/redis.ts — Redis Client Wrapper
// ============================================================

import Redis from 'ioredis';
import { logger } from '../lib/logger';

let redisClient: Redis | null = null;

export function createRedisClient(redisUrl: string): Redis {
  redisClient = new Redis(redisUrl, {
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      const delay = Math.min(times * 200, 2000);
      return delay;
    },
    lazyConnect: true,
  });

  redisClient.on('connect', () => logger.info('Redis connected'));
  redisClient.on('error', (err) => logger.error({ err: err.message }, 'Redis error'));

  return redisClient;
}

export function getRedis(): Redis | null {
  return redisClient;
}
