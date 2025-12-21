// MetricOS - Query Executor Step
// Executes compiled SQL against the appropriate database (SQLite or PostgreSQL)

import { EventConfig, Handlers } from 'motia';
import { query as sqliteQuery } from '../lib/db/sqlite';
import { QueryIntent } from '../lib/ontology/types';
import pg from 'pg';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

export const config: EventConfig = {
    name: 'ExecuteQuery',
    type: 'event',
    subscribes: ['sql.generated'],
    emits: ['query.complete'],
    flows: ['analytics-chat'],
    infrastructure: {
        handler: { timeout: 30 }, // Database queries can take time
        queue: { maxRetries: 2 },
    },
};

// Parse connection string with special characters
function parseConnectionString(connectionString: string): pg.ClientConfig {
    const regex = /^postgres(?:ql)?:\/\/([^:]+):(.+)@([^:\/]+):?(\d+)?\/(.+)$/;
    const match = connectionString.match(regex);

    if (!match) {
        throw new Error('Invalid connection string format');
    }

    const [, user, password, host, port, database] = match;

    return {
        host,
        port: port ? parseInt(port) : 5432,
        database: database || 'postgres',
        user: user || 'postgres',
        password: password,
        ssl: { rejectUnauthorized: false },
    };
}

// Execute query against PostgreSQL (Supabase)
async function executePostgresQuery(
    connectionString: string,
    sql: string
): Promise<{ rows: unknown[]; rowCount: number; duration: number }> {
    const start = Date.now();

    // Parse connection string manually to handle special characters
    const config = parseConnectionString(connectionString);
    const client = new pg.Client(config);

    await client.connect();
    try {
        const result = await client.query(sql);
        return {
            rows: result.rows,
            rowCount: result.rowCount || result.rows.length,
            duration: Date.now() - start,
        };
    } finally {
        await client.end();
    }
}

// Execute query using connection config object (new preferred method)
async function executePostgresQueryWithConfig(
    connection: { host: string; port: number; database: string; user: string; password: string },
    sql: string
): Promise<{ rows: unknown[]; rowCount: number; duration: number }> {
    const start = Date.now();

    const client = new pg.Client({
        host: connection.host,
        port: connection.port,
        database: connection.database,
        user: connection.user,
        password: connection.password,
        ssl: { rejectUnauthorized: false },
    });

    await client.connect();
    try {
        const result = await client.query(sql);
        return {
            rows: result.rows,
            rowCount: result.rowCount || result.rows.length,
            duration: Date.now() - start,
        };
    } finally {
        await client.end();
    }
}

// Get connector configuration for Supabase connectors
interface ConnectionConfig {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
}

function getConnectorConfig(ontologyName: string): { connection: ConnectionConfig; type: string } | null {
    if (!ontologyName.startsWith('supabase_')) {
        return null;
    }

    const configPath = join(process.cwd(), 'data', 'connectors', `${ontologyName}.json`);
    if (!existsSync(configPath)) {
        return null;
    }

    try {
        const config = JSON.parse(readFileSync(configPath, 'utf-8'));
        // Check for new format with connection object
        if (config.connection) {
            return { connection: config.connection, type: config.type };
        }
        // Legacy fallback: parse connectionString if present
        if (config.connectionString) {
            const parsed = parseConnectionString(config.connectionString);
            return {
                connection: {
                    host: parsed.host as string,
                    port: parsed.port as number,
                    database: parsed.database as string,
                    user: parsed.user as string,
                    password: parsed.password as string
                },
                type: config.type
            };
        }
        return null;
    } catch {
        return null;
    }
}

export const handler: Handlers['ExecuteQuery'] = async (input, { emit, streams, logger }) => {
    const { chatId, traceId, sql, intent, ontologyName, originalQuestion } = input as SQLGeneratedEvent;

    logger.info('Executing query', { chatId, ontologyName });

    // Update stream - querying phase
    await streams.chatResponse.set(chatId, traceId, {
        id: traceId,
        status: 'querying',
        statusMessage: 'Running query...',
        message: '',
        sql,
        dataJson: "",
        chart: "",
        error: "",
        updatedAt: new Date().toISOString(),
    });

    try {
        let result: { rows: unknown[]; rowCount: number; duration: number };

        // Check if this is a Supabase connector
        const connectorConfig = getConnectorConfig(ontologyName);

        if (connectorConfig?.connection) {
            // Execute against PostgreSQL/Supabase using connection details
            logger.info('Executing on PostgreSQL', { ontologyName, host: connectorConfig.connection.host });
            result = await executePostgresQueryWithConfig(connectorConfig.connection, sql);
        } else {
            // Execute against SQLite (default)
            logger.info('Executing on SQLite', { ontologyName });
            result = await sqliteQuery(sql);
        }

        logger.info('Query executed', {
            chatId,
            rowCount: result.rowCount,
            duration: result.duration
        });

        // Update stream with data
        await streams.chatResponse.set(chatId, traceId, {
            id: traceId,
            status: 'querying',
            statusMessage: `Query returned ${result.rowCount} rows`,
            message: '',
            sql,
            dataJson: JSON.stringify(result.rows),
            chart: "",
            error: "",
            updatedAt: new Date().toISOString(),
        });

        // Emit for visualization step
        await emit({
            topic: 'query.complete',
            data: {
                chatId,
                traceId,
                sql,
                dataJson: JSON.stringify(result.rows),
                rowCount: result.rowCount,
                duration: result.duration,
                intent,
                ontologyName,
                originalQuestion,
            },
        });

    } catch (error) {
        logger.error('Query execution failed', { chatId, error: String(error) });

        await streams.chatResponse.set(chatId, traceId, {
            id: traceId,
            status: 'error',
            statusMessage: 'Query execution failed',
            message: '',
            sql,
            dataJson: "",
            chart: "",
            error: String(error),
            updatedAt: new Date().toISOString(),
        });
    }
};

// Types
interface SQLGeneratedEvent {
    chatId: string;
    traceId: string;
    sql: string;
    intent: QueryIntent;
    ontologyName: string;
    originalQuestion: string;
}

