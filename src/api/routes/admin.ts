// ============================================================
// src/api/routes/admin.ts — Admin Routes
// ============================================================

import { Hono } from 'hono';
import type { AppEnv } from '../../types/hono-env';
import { metrics } from '../../lib/metrics';
import { logger } from '../../lib/logger';

const admin = new Hono<AppEnv>();

/** GET /admin/costs — Cost report */
admin.get('/admin/costs', async (c) => {
  const db = c.get('db');
  const period = c.req.query('period') || 'month';

  if (!db) {
    return c.json({ success: true, data: { totalCost: 0, entries: [] } });
  }

  try {
    const periodClause = period === 'week'
      ? "created_at >= NOW() - INTERVAL '7 days'"
      : "created_at >= DATE_TRUNC('month', NOW())";

    const result = await db.query(
      `SELECT model,
              COUNT(*) as calls,
              SUM(input_tokens) as total_input_tokens,
              SUM(output_tokens) as total_output_tokens,
              SUM(total_cost) as total_cost
       FROM cost_entries
       WHERE ${periodClause}
       GROUP BY model
       ORDER BY total_cost DESC`
    );

    const totalCost = result.rows.reduce((sum: number, r: any) => sum + parseFloat(r.total_cost || 0), 0);

    return c.json({
      success: true,
      data: {
        period,
        totalCost,
        byModel: result.rows,
      },
    });
  } catch (err) {
    logger.error({ err }, 'Failed to get cost report');
    return c.json({ success: true, data: { totalCost: 0, entries: [] } });
  }
});

/** GET /admin/metrics — Application metrics */
admin.get('/admin/metrics', async (c) => {
  return c.json({
    success: true,
    data: {
      requests: metrics.requestCount.get(),
      errors: metrics.errors.get(),
    },
  });
});

/** GET /admin/deepspeed — DeepSpeed optimization stats */
admin.get('/admin/deepspeed', async (c) => {
  const orchestrator = c.get('orchestrator');

  return c.json({
    success: true,
    data: orchestrator.getDeepSpeedStats(),
  });
});

export { admin as adminRoutes };
