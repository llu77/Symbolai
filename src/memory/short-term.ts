// ============================================================
// src/memory/short-term.ts — Redis-based Short-term Memory
// ============================================================

import type Redis from 'ioredis';
import type { UserId, SessionId, Message } from '../types/core';
import { logger } from '../lib/logger';

export class ShortTermMemory {
  private redis: Redis | null;
  private inMemoryStore: Map<string, Message[]> = new Map();

  constructor(redis: Redis | null) {
    this.redis = redis;
  }

  private key(userId: UserId, sessionId: SessionId): string {
    return `stm:${userId}:${sessionId}`;
  }

  async saveMessage(userId: UserId, sessionId: SessionId, message: Message): Promise<void> {
    const k = this.key(userId, sessionId);

    if (this.redis) {
      try {
        await this.redis.rpush(k, JSON.stringify(message));
        await this.redis.expire(k, 24 * 60 * 60); // 24 hours
        return;
      } catch (err) {
        logger.warn({ err }, 'Redis save failed, falling back to in-memory');
      }
    }

    // Fallback: in-memory
    const messages = this.inMemoryStore.get(k) || [];
    messages.push(message);
    if (messages.length > 50) messages.splice(0, messages.length - 50);
    this.inMemoryStore.set(k, messages);
  }

  async getRecentMessages(userId: UserId, sessionId: SessionId, limit: number): Promise<Message[]> {
    const k = this.key(userId, sessionId);

    if (this.redis) {
      try {
        const raw = await this.redis.lrange(k, -limit, -1);
        return raw.map(r => {
          const msg = JSON.parse(r);
          msg.timestamp = new Date(msg.timestamp);
          return msg;
        });
      } catch (err) {
        logger.warn({ err }, 'Redis read failed, falling back to in-memory');
      }
    }

    // Fallback
    const messages = this.inMemoryStore.get(k) || [];
    return messages.slice(-limit);
  }

  async getMessageCount(userId: UserId, sessionId: SessionId): Promise<number> {
    const k = this.key(userId, sessionId);

    if (this.redis) {
      try {
        return await this.redis.llen(k);
      } catch {
        // fallback
      }
    }

    return (this.inMemoryStore.get(k) || []).length;
  }
}
