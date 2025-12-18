// MetricOS - SQLite Database Adapter
// Fast, file-based database for hackathon MVP

import Database from 'better-sqlite3';
import { join } from 'path';

let db: Database.Database | null = null;

/**
 * Initialize the SQLite database
 */
export function initDatabase(dbPath?: string): Database.Database {
    if (db) {
        return db;
    }

    const path = dbPath || join(process.cwd(), 'data', 'metricsops.db');
    db = new Database(path);

    // Enable WAL mode for better concurrency
    db.pragma('journal_mode = WAL');

    return db;
}

/**
 * Execute a SQL query and return results
 */
export async function query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[]
): Promise<QueryResult<T>> {
    const database = initDatabase();

    const start = Date.now();

    try {
        // Check if SELECT query
        const isSelect = sql.trim().toUpperCase().startsWith('SELECT');

        if (isSelect) {
            const stmt = database.prepare(sql);
            const rows = params ? stmt.all(...params) : stmt.all();
            const duration = Date.now() - start;

            return {
                rows: rows as T[],
                rowCount: rows.length,
                duration,
            };
        } else {
            const stmt = database.prepare(sql);
            const result = params ? stmt.run(...params) : stmt.run();
            const duration = Date.now() - start;

            return {
                rows: [] as T[],
                rowCount: result.changes,
                duration,
            };
        }
    } catch (error) {
        throw new Error(`SQL Error: ${error}`);
    }
}

/**
 * Close the database connection
 */
export function closeDatabase(): void {
    if (db) {
        db.close();
        db = null;
    }
}

/**
 * Get the raw database instance for direct access
 */
export function getDatabase(): Database.Database {
    return initDatabase();
}

// Types
export interface QueryResult<T> {
    rows: T[];
    rowCount: number;
    duration: number;
}
