// ============================================================
// src/types/memory.ts — أنواع الذاكرة
// ============================================================

import type { UserId, SessionId, Message, UserPreferences } from './core';

export type MemoryType = 'fact' | 'preference' | 'decision' | 'topic' | 'skill_level' | 'interaction_pattern';
export type MemorySource = 'conversation' | 'explicit' | 'inferred' | 'correction';

export interface MemoryEntry {
  id: string;
  userId: UserId;
  type: MemoryType;
  content: string;
  importance: number;
  confidence: number;
  source: MemorySource;
  createdAt: Date;
  lastAccessedAt: Date;
  accessCount: number;
  expiresAt?: Date;
  contradicts?: string[];
}

export interface ConversationSummary {
  id: string;
  userId: UserId;
  sessionId: SessionId;
  summary: string;
  topics: string[];
  keyDecisions: string[];
  userSentiment: 'positive' | 'neutral' | 'negative' | 'mixed';
  unresolvedQuestions: string[];
  extractedFacts: string[];
  extractedPreferences: string[];
  messageCount: number;
  createdAt: Date;
}

export interface ContextWindow {
  recentMessages: Message[];
  relevantMemories: MemoryEntry[];
  relatedSession?: ConversationSummary;
  userProfile: UserPreferences;
  totalTokens: number;
}
