// ============================================================
// src/infra/database.ts — PostgreSQL Connection Pool
// ============================================================

import pg from 'pg';
import { logger } from '../lib/logger';

let pool: pg.Pool | null = null;

export function createDatabasePool(databaseUrl: string): pg.Pool {
  pool = new pg.Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  pool.on('error', (err) => {
    logger.error({ err: err.message }, 'Unexpected database pool error');
  });

  logger.info('Database pool created');
  return pool;
}

export function getPool(): pg.Pool | null {
  return pool;
}

export async function runMigrations(pool: pg.Pool): Promise<void> {
  const fs = await import('fs');
  const path = await import('path');

  const migrationsDir = path.join(import.meta.dir, 'migrations');

  try {
    const files = fs.readdirSync(migrationsDir)
      .filter((f: string) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
      logger.info({ file }, 'Running migration');
      await pool.query(sql);
    }

    logger.info('All migrations completed');
  } catch (err) {
    logger.error({ err }, 'Migration failed');
    throw err;
  }
}
