// ============================================================
// src/types/manus.ts — أنواع Manus
// ============================================================

import type { User } from './core';
import type { ToolDefinition } from './llm';

export type BranchId = 1 | 30001;
export type BranchName = 'laban' | 'tuwaiq';

export const BRANCH_MAP: Record<BranchId, BranchName> = {
  1: 'laban',
  30001: 'tuwaiq',
};

export type ManusPermission = 'read' | 'write' | 'admin';

export interface ManusToolConfig {
  name: string;
  description: string;
  parameters: ToolDefinition['parameters'];
  requiredPermission: ManusPermission;
  branchScoped: boolean;
  cacheTTL?: number;
  timeout: number;
}

export interface ManusRequestContext {
  userId: User['id'];
  userRole: User['role'];
  allowedBranches: BranchId[];
}

/** حالة Circuit Breaker */
export interface CircuitState {
  status: 'closed' | 'open' | 'half_open';
  failures: number;
  lastFailure?: Date;
  nextRetry?: Date;
}
