// ============================================================
// src/types/hono-env.ts — Hono App Environment Types
// ============================================================

import type { Orchestrator } from '../core/orchestrator';
import type { KnowledgeBase } from '../knowledge/knowledge-base';
import type { UserId, RequestId } from './core';

export type AppEnv = {
  Variables: {
    orchestrator: Orchestrator;
    db: any;
    knowledgeBase: KnowledgeBase | null;
    userId: UserId;
    userRole: string;
    allowedBranches: number[];
    requestId: RequestId;
  };
};
