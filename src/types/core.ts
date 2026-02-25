// ============================================================
// src/types/core.ts — الأنواع الأساسية
// ============================================================

/** معرفات فريدة — type-safe */
export type UserId = string & { readonly __brand: 'UserId' };
export type SessionId = string & { readonly __brand: 'SessionId' };
export type MessageId = string & { readonly __brand: 'MessageId' };
export type RequestId = string & { readonly __brand: 'RequestId' };

export function createId<T extends string>(prefix: string): T {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').substring(0, 16)}` as T;
}

/** رسالة في المحادثة */
export interface Message {
  id: MessageId;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  metadata?: {
    thinking?: string;
    sources?: Source[];
    confidence?: number;
    proactive?: ProactiveAction;
    toolsUsed?: string[];
    cost?: CostEntry;
    latencyMs?: number;
  };
}

/** مصدر معلومات */
export interface Source {
  type: 'knowledge_base' | 'web_search' | 'manus' | 'memory';
  title: string;
  content: string;
  url?: string;
  similarity?: number;
  reliability?: number;
}

/** جلسة محادثة */
export interface Session {
  id: SessionId;
  userId: UserId;
  title?: string;
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
  metadata: {
    messageCount: number;
    totalCost: number;
    topics: string[];
    isActive: boolean;
  };
}

/** ملف المستخدم */
export interface User {
  id: UserId;
  name?: string;
  email?: string;
  role: 'user' | 'admin' | 'supervisor_tuwaiq' | 'supervisor_laban';
  preferences: UserPreferences;
  createdAt: Date;
  lastSeenAt: Date;
}

export interface UserPreferences {
  language: 'ar' | 'en';
  showThinking: boolean;
  responseDepth: 'concise' | 'balanced' | 'detailed';
  communicationStyle: string;
  expertise: string[];
  interests: string[];
}

/** إجراء مبادر من Symbol */
export interface ProactiveAction {
  type: 'clarifying_question' | 'suggestion' | 'warning' | 'connection' | 'summary' | 'follow_up';
  content: string;
  confidence: number;
  reasoning: string;
}

/** تكلفة طلب */
export interface CostEntry {
  requestId: RequestId;
  userId: UserId;
  model: string;
  inputTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  totalCost: number;
  timestamp: Date;
}
