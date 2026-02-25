// ============================================================
// src/memory/memory-manager.ts — Unified Memory Interface
// ============================================================

import type { UserId, SessionId, Message } from '../types/core';
import type { ContextWindow, MemoryEntry } from '../types/memory';
import { ShortTermMemory } from './short-term';
import { ContextBuilder } from './context-builder';
import { logger } from '../lib/logger';

export class MemoryManager {
  private shortTerm: ShortTermMemory;
  private contextBuilder: ContextBuilder;

  constructor(redis: any, db: any) {
    this.shortTerm = new ShortTermMemory(redis);
    this.contextBuilder = new ContextBuilder();
  }

  async buildContextWindow(
    userId: UserId,
    sessionId: SessionId,
    currentMessage: string,
  ): Promise<ContextWindow> {
    const recentMessages = await this.shortTerm.getRecentMessages(userId, sessionId, 8);
    const relevantMemories: MemoryEntry[] = [];

    return this.contextBuilder.build(recentMessages, relevantMemories, currentMessage);
  }

  async saveMessage(userId: UserId, sessionId: SessionId, message: Message): Promise<void> {
    await this.shortTerm.saveMessage(userId, sessionId, message);
  }

  async getRecentMessages(userId: UserId, sessionId: SessionId, limit: number): Promise<Message[]> {
    return this.shortTerm.getRecentMessages(userId, sessionId, limit);
  }

  async getSessionMessageCount(userId: UserId, sessionId: SessionId): Promise<number> {
    return this.shortTerm.getMessageCount(userId, sessionId);
  }

  async consolidateSession(userId: UserId, sessionId: SessionId): Promise<void> {
    logger.info({ userId, sessionId }, 'Session consolidation triggered (stub)');
  }
}
