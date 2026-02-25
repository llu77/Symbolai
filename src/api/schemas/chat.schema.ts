// ============================================================
// src/api/schemas/chat.schema.ts — Chat Schemas
// ============================================================

import { z } from 'zod';

export const ChatRequestSchema = z.object({
  sessionId: z.string().optional(),
  message: z.string().min(1).max(10_000),
  options: z.object({
    showThinking: z.boolean().default(true),
    enableWebSearch: z.boolean().default(true),
    enableManusTools: z.boolean().default(true),
    reasoningStrategy: z.enum([
      'auto', 'chain_of_thought', 'tree_of_thought',
      'socratic', 'first_principles', 'decomposition',
      'devils_advocate', 'analogical',
    ]).default('auto'),
  }).default({}),
});

export type ChatRequestType = z.infer<typeof ChatRequestSchema>;
