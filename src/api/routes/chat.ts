// ============================================================
// src/api/routes/chat.ts — Chat API Routes
// ============================================================

import { Hono } from 'hono';
import { ChatRequestSchema } from '../schemas/chat.schema';
import { createSSEResponse, type StreamEvent } from '../../llm/streaming';
import type { AppEnv } from '../../types/hono-env';
import { ValidationError } from '../../types/errors';
import { logger } from '../../lib/logger';

const chat = new Hono<AppEnv>();

/** POST /chat — Non-streaming chat */
chat.post('/chat', async (c) => {
  const orchestrator = c.get('orchestrator');
  const userId = c.get('userId');

  const body = await c.req.json().catch(() => ({}));
  const parsed = ChatRequestSchema.safeParse(body);

  if (!parsed.success) {
    const errors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.');
      if (!errors[path]) errors[path] = [];
      errors[path].push(issue.message);
    }
    throw new ValidationError('بيانات غير صالحة', errors);
  }

  const response = await orchestrator.processMessage(userId, parsed.data);

  return c.json({
    success: true,
    data: response,
  });
});

/** POST /chat/stream — SSE Streaming chat */
chat.post('/chat/stream', async (c) => {
  const orchestrator = c.get('orchestrator');
  const userId = c.get('userId');

  const body = await c.req.json().catch(() => ({}));
  const parsed = ChatRequestSchema.safeParse(body);

  if (!parsed.success) {
    const errors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.');
      if (!errors[path]) errors[path] = [];
      errors[path].push(issue.message);
    }
    throw new ValidationError('بيانات غير صالحة', errors);
  }

  return createSSEResponse(async (send) => {
    const response = await orchestrator.processMessage(
      userId,
      parsed.data,
      (event: StreamEvent) => send(event)
    );

    // Send final metadata
    send({
      type: 'done',
      metadata: {
        sessionId: response.sessionId,
        messageId: response.messageId,
        confidence: response.confidence,
        cost: response.cost.totalCost,
        latencyMs: response.latencyMs,
        sources: response.sources,
      },
    });
  });
});

export { chat as chatRoutes };
