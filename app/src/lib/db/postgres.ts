// MetricOS - PostgreSQL Database Adapter
// Simple PostgreSQL query execution

import { Pool, PoolConfig } from 'pg';

let pool: Pool | null = null;

/**
 * Initialize the database connection pool
 */
export function initDatabase(config?: PoolConfig): Pool {
    if (pool) {
        return pool;
    }

    pool = new Pool(config || {
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
        max: 10,
        idleTimeoutMillis: 30000,
    });

    return pool;
}

/**
 * Execute a SQL query and return results
 */
export async function query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[]
): Promise<QueryResult<T>> {
    const db = initDatabase();

    const start = Date.now();
    const result = await db.query(sql, params);
    const duration = Date.now() - start;

    return {
        rows: result.rows as T[],
        rowCount: result.rowCount || 0,
        duration,
    };
}

/**
 * Close the database connection pool
 */
export async function closeDatabase(): Promise<void> {
    if (pool) {
        await pool.end();
        pool = null;
    }
}

// Types
export interface QueryResult<T> {
    rows: T[];
    rowCount: number;
    duration: number;
}
