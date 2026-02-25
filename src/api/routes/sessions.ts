// ============================================================
// src/api/routes/sessions.ts — Session Management Routes
// ============================================================

import { Hono } from 'hono';
import type { AppEnv } from '../../types/hono-env';
import { logger } from '../../lib/logger';

const sessions = new Hono<AppEnv>();

/** GET /sessions — List user sessions */
sessions.get('/sessions', async (c) => {
  const userId = c.get('userId');
  const db = c.get('db');

  if (!db) {
    return c.json({ success: true, data: [] });
  }

  try {
    const result = await db.query(
      `SELECT id, title, message_count, total_cost, topics, is_active, created_at, updated_at
       FROM sessions WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 50`,
      [userId]
    );
    return c.json({ success: true, data: result.rows });
  } catch (err) {
    logger.error({ err }, 'Failed to list sessions');
    return c.json({ success: true, data: [] });
  }
});

/** GET /sessions/:id — Get session details */
sessions.get('/sessions/:id', async (c) => {
  const sessionId = c.req.param('id');
  const db = c.get('db');

  if (!db) {
    return c.json({ success: false, error: 'Database not available' }, 503);
  }

  try {
    const sessionResult = await db.query(
      'SELECT * FROM sessions WHERE id = $1', [sessionId]
    );
    if (sessionResult.rows.length === 0) {
      return c.json({ success: false, error: 'Session not found' }, 404);
    }

    const messagesResult = await db.query(
      'SELECT * FROM messages WHERE session_id = $1 ORDER BY created_at', [sessionId]
    );

    return c.json({
      success: true,
      data: {
        ...sessionResult.rows[0],
        messages: messagesResult.rows,
      },
    });
  } catch (err) {
    logger.error({ err }, 'Failed to get session');
    return c.json({ success: false, error: 'Internal error' }, 500);
  }
});

/** DELETE /sessions/:id */
sessions.delete('/sessions/:id', async (c) => {
  const sessionId = c.req.param('id');
  const db = c.get('db');

  if (!db) {
    return c.json({ success: false, error: 'Database not available' }, 503);
  }

  try {
    await db.query('DELETE FROM sessions WHERE id = $1', [sessionId]);
    return c.json({ success: true });
  } catch (err) {
    logger.error({ err }, 'Failed to delete session');
    return c.json({ success: false, error: 'Internal error' }, 500);
  }
});

export { sessions as sessionRoutes };
