// MetricOS - Supabase/PostgreSQL Connector API
// Allows users to connect to Supabase databases and query them

import { ApiRouteConfig, Handlers } from 'motia';
import { z } from 'zod';
import pg from 'pg';
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

// Support both connection string AND individual fields for flexibility
const connectSchema = z.object({
    /** Display name for this connector */
    name: z.string().min(1),
    /** Connection mode: 'fields' for individual fields, 'string' for connection string */
    mode: z.enum(['fields', 'string']).default('fields'),
    /** Individual connection fields (preferred - works with IPv4 and special characters) */
    host: z.string().optional(),
    port: z.number().default(5432),
    user: z.string().default('postgres'),
    password: z.string().optional(),
    database: z.string().default('postgres'),
    /** Legacy: Supabase/PostgreSQL connection string */
    connectionString: z.string().optional(),
    /** Optional: specific schema to use (default: public) */
    schema: z.string().default('public'),
    /** Use Session Pooler (recommended for IPv4 networks) */
    usePooler: z.boolean().default(true),
});

export const config: ApiRouteConfig = {
    name: 'ConnectSupabase',
    type: 'api',
    path: '/connect-supabase',
    method: 'POST',
    bodySchema: connectSchema,
    emits: [],
    flows: ['data-management'],
};

interface TableInfo {
    name: string;
    columns: { name: string; type: string; nullable: boolean }[];
    rowCount: number;
}

export const handler: Handlers['ConnectSupabase'] = async (req, { logger }) => {
    const { name, mode, host, port, user, password, database, connectionString, schema, usePooler } = req.body;

    // Sanitize connector ID
    const connectorId = name.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_');

    logger.info('Supabase connection attempt', { connectorId, schema, mode });

    // Build client config based on mode
    let clientConfig: pg.ClientConfig;

    if (mode === 'fields' || (host && password)) {
        // Use individual fields (preferred)
        if (!host || !password) {
            return {
                status: 400,
                body: {
                    error: 'Missing required fields',
                    hint: 'Please provide host URL and password'
                }
            };
        }

        clientConfig = {
            host: host,
            port: port || 5432,
            database: database || 'postgres',
            user: user || 'postgres',
            password: password,
            ssl: { rejectUnauthorized: false },
        };

        logger.info('Using individual fields config', {
            host: clientConfig.host,
            database: clientConfig.database,
            user: clientConfig.user
        });
    } else if (connectionString) {
        // Parse connection string (legacy support)
        try {
            let urlToParse = connectionString;
            const protocolEnd = connectionString.indexOf('://') + 3;
            const atSymbol = connectionString.lastIndexOf('@');
            const colonAfterUser = connectionString.indexOf(':', protocolEnd);

            if (protocolEnd > 2 && atSymbol > protocolEnd && colonAfterUser > protocolEnd && colonAfterUser < atSymbol) {
                const pwd = connectionString.substring(colonAfterUser + 1, atSymbol);
                const encodedPassword = encodeURIComponent(pwd);
                urlToParse = connectionString.substring(0, colonAfterUser + 1) + encodedPassword + connectionString.substring(atSymbol);
            }

            const url = new URL(urlToParse);

            clientConfig = {
                host: url.hostname,
                port: url.port ? parseInt(url.port) : 5432,
                database: url.pathname.slice(1) || 'postgres',
                user: url.username || 'postgres',
                password: decodeURIComponent(url.password),
                ssl: { rejectUnauthorized: false },
            };

            logger.info('Parsed connection string', {
                host: clientConfig.host,
                database: clientConfig.database,
                user: clientConfig.user
            });
        } catch (parseError) {
            logger.error('Failed to parse connection string', { error: String(parseError) });
            return {
                status: 400,
                body: {
                    error: 'Invalid connection string format',
                    hint: 'Use individual fields instead for better compatibility'
                }
            };
        }
    } else {
        return {
            status: 400,
            body: {
                error: 'Missing connection details',
                hint: 'Please provide host URL and password, or a connection string'
            }
        };
    }

    const client = new pg.Client(clientConfig);

    try {
        // Test connection
        await client.connect();
        logger.info('Connected to Supabase/PostgreSQL');

        // Get list of tables in the schema
        const tablesResult = await client.query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = $1 
            AND table_type = 'BASE TABLE'
            ORDER BY table_name
        `, [schema]);

        const tables: TableInfo[] = [];

        for (const row of tablesResult.rows) {
            const tableName = row.table_name;

            // Get column info
            const columnsResult = await client.query(`
                SELECT column_name, data_type, is_nullable
                FROM information_schema.columns
                WHERE table_schema = $1 AND table_name = $2
                ORDER BY ordinal_position
            `, [schema, tableName]);

            // Get row count
            const countResult = await client.query(
                `SELECT COUNT(*) as count FROM "${schema}"."${tableName}"`
            );

            tables.push({
                name: tableName,
                columns: columnsResult.rows.map(c => ({
                    name: c.column_name,
                    type: mapPgType(c.data_type),
                    nullable: c.is_nullable === 'YES',
                })),
                rowCount: parseInt(countResult.rows[0].count),
            });
        }

        if (tables.length === 0) {
            return {
                status: 400,
                body: { error: `No tables found in schema "${schema}"` }
            };
        }

        // Generate ontology from discovered tables
        const ontology = generateOntologyFromTables(connectorId, tables, schema);

        // Save ontology file
        const ontologyDir = join(process.cwd(), 'ontologies');
        if (!existsSync(ontologyDir)) {
            mkdirSync(ontologyDir, { recursive: true });
        }
        const ontologyPath = join(ontologyDir, `supabase_${connectorId}.json`);
        writeFileSync(ontologyPath, JSON.stringify(ontology, null, 2));

        // Save connection config (encrypted in production)
        const configDir = join(process.cwd(), 'data', 'connectors');
        if (!existsSync(configDir)) {
            mkdirSync(configDir, { recursive: true });
        }
        const configPath = join(configDir, `supabase_${connectorId}.json`);
        writeFileSync(configPath, JSON.stringify({
            id: `supabase_${connectorId}`,
            name,
            type: 'supabase',
            // Save connection details for query execution
            connection: {
                host: clientConfig.host,
                port: clientConfig.port,
                database: clientConfig.database,
                user: clientConfig.user,
                password: clientConfig.password,
            },
            schema,
            tables: tables.map(t => t.name),
            createdAt: new Date().toISOString(),
        }, null, 2));

        logger.info('Supabase connector created', {
            connectorId,
            tables: tables.length,
            totalRows: tables.reduce((sum, t) => sum + t.rowCount, 0)
        });

        return {
            status: 200,
            body: {
                success: true,
                connectorId: `supabase_${connectorId}`,
                name,
                tables: tables.map(t => ({
                    name: t.name,
                    columns: t.columns.length,
                    rows: t.rowCount,
                })),
                ontologyGenerated: true,
                message: `Connected to Supabase! Found ${tables.length} tables with ${tables.reduce((sum, t) => sum + t.rowCount, 0)} total rows.`
            }
        };

    } catch (error) {
        logger.error('Supabase connection failed', { error: String(error) });
        return {
            status: 500,
            body: {
                error: `Connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                hint: 'Check your connection string and ensure the database is accessible.'
            }
        };
    } finally {
        await client.end();
    }
};

// Map PostgreSQL types to our ontology types
function mapPgType(pgType: string): 'string' | 'number' | 'boolean' | 'date' {
    const lowerType = pgType.toLowerCase();

    if (['integer', 'bigint', 'smallint', 'decimal', 'numeric', 'real', 'double precision'].includes(lowerType)) {
        return 'number';
    }
    if (['boolean'].includes(lowerType)) {
        return 'boolean';
    }
    if (['date', 'timestamp', 'timestamp with time zone', 'timestamp without time zone', 'time'].includes(lowerType)) {
        return 'date';
    }
    return 'string';
}

// Generate ontology JSON from discovered table schemas
function generateOntologyFromTables(connectorId: string, tables: TableInfo[], schema: string) {
    const objects = tables.map(table => {
        // Determine object name (capitalize and singularize)
        const objectName = table.name
            .split('_')
            .map(w => w.charAt(0).toUpperCase() + w.slice(1))
            .join('')
            .replace(/s$/, '');

        // Find primary key (assume 'id' column if exists)
        const pkColumn = table.columns.find(c => c.name === 'id' || c.name === `${table.name}_id`);

        const attributes = table.columns.map(col => ({
            name: col.name,
            column: col.name,
            type: col.type,
            description: `${col.name} column`,
            filterable: true,
            groupable: col.type === 'string',
        }));

        return {
            name: objectName,
            table: `"${schema}"."${table.name}"`,
            description: `${objectName} from Supabase`,
            primaryKey: pkColumn?.name || 'id',
            attributes,
        };
    });

    // Generate metrics for ALL numeric columns (not just first 2)
    const metrics: { name: string; description: string; object: string; sql: string; aggregation: string; format: string }[] = [];

    // Track added metrics to avoid duplicates
    const addedMetrics = new Set<string>();

    for (const table of tables) {
        const objectName = table.name
            .split('_')
            .map(w => w.charAt(0).toUpperCase() + w.slice(1))
            .join('')
            .replace(/s$/, '');

        // Add count metric
        metrics.push({
            name: `${objectName} Count`,
            description: `Total number of ${table.name}`,
            object: objectName,
            sql: `COUNT("${schema}"."${table.name}".id)`,
            aggregation: 'count',
            format: 'number',
        });
        addedMetrics.add(`${objectName} Count`);

        // Add metrics for ALL numeric columns (expanded from just 2)
        const numericCols = table.columns.filter(c => c.type === 'number' && c.name !== 'id');

        for (const col of numericCols) {
            // Skip foreign key columns (ending with _id)
            if (col.name.endsWith('_id')) continue;

            // Determine format based on column name
            let format = 'number';
            if (col.name.includes('price') || col.name.includes('revenue') || col.name.includes('cost') ||
                col.name.includes('amount') || col.name.includes('subtotal') || col.name.includes('total') ||
                col.name.includes('budget') || col.name.includes('spend')) {
                format = 'currency';
            } else if (col.name.includes('rate') || col.name.includes('percent') || col.name.includes('margin')) {
                format = 'percentage';
            }

            // Create meaningful metric name
            const colWords = col.name.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

            // Add SUM metric for monetary/cumulative columns
            const sumMetricName = `Total ${colWords}`;
            if (!addedMetrics.has(sumMetricName)) {
                metrics.push({
                    name: sumMetricName,
                    description: `Sum of ${col.name}`,
                    object: objectName,
                    sql: `SUM("${schema}"."${table.name}"."${col.name}")`,
                    aggregation: 'sum',
                    format,
                });
                addedMetrics.add(sumMetricName);
            }

            // Add AVG metric for time/rate/score columns
            if (col.name.includes('time') || col.name.includes('minutes') || col.name.includes('hours') ||
                col.name.includes('days') || col.name.includes('rating') || col.name.includes('score') ||
                col.name.includes('response') || col.name.includes('resolution') || col.name.includes('average') ||
                col.name.includes('value') || col.name.includes('price')) {
                const avgMetricName = `Avg ${colWords}`;
                if (!addedMetrics.has(avgMetricName)) {
                    metrics.push({
                        name: avgMetricName,
                        description: `Average ${col.name}`,
                        object: objectName,
                        sql: `AVG("${schema}"."${table.name}"."${col.name}")`,
                        aggregation: 'avg',
                        format: format === 'currency' ? 'currency' : 'number',
                    });
                    addedMetrics.add(avgMetricName);
                }
            }
        }

        // Add smart business metrics based on common patterns
        const hasRevenue = table.columns.some(c => c.name.includes('revenue') || c.name === 'subtotal');
        const hasSpend = table.columns.some(c => c.name === 'spend' || c.name.includes('cost'));

        if (hasRevenue && !addedMetrics.has(`${objectName} Revenue`)) {
            const revenueCol = table.columns.find(c => c.name.includes('revenue') || c.name === 'subtotal');
            if (revenueCol) {
                metrics.push({
                    name: `${objectName} Revenue`,
                    description: `Total revenue from ${table.name}`,
                    object: objectName,
                    sql: `SUM("${schema}"."${table.name}"."${revenueCol.name}")`,
                    aggregation: 'sum',
                    format: 'currency',
                });
                addedMetrics.add(`${objectName} Revenue`);
            }
        }

        if (hasSpend && hasRevenue) {
            // Add ROI metric for tables with both spend and revenue
            const spendCol = table.columns.find(c => c.name === 'spend' || c.name.includes('cost'));
            const revenueCol = table.columns.find(c => c.name.includes('revenue') || c.name === 'subtotal');
            if (spendCol && revenueCol && !addedMetrics.has(`${objectName} ROI`)) {
                metrics.push({
                    name: `${objectName} ROI`,
                    description: `Return on investment for ${table.name}`,
                    object: objectName,
                    sql: `(SUM("${schema}"."${table.name}"."${revenueCol.name}") - SUM("${schema}"."${table.name}"."${spendCol.name}")) / NULLIF(SUM("${schema}"."${table.name}"."${spendCol.name}"), 0) * 100`,
                    aggregation: 'custom',
                    format: 'percentage',
                });
                addedMetrics.add(`${objectName} ROI`);
            }
        }
    }

    // Generate links based on foreign key naming conventions (improved detection)
    const links: { name: string; from: string; to: string; type: string; joinSql: string }[] = [];
    const addedLinks = new Set<string>();

    for (const table of tables) {
        const objectName = table.name
            .split('_')
            .map(w => w.charAt(0).toUpperCase() + w.slice(1))
            .join('')
            .replace(/s$/, '');

        // Find potential FK columns (ending with _id)
        const fkColumns = table.columns.filter(c => c.name.endsWith('_id') && c.name !== 'id');

        for (const fkCol of fkColumns) {
            const targetTableBase = fkCol.name.replace(/_id$/, '');

            // Try multiple table name patterns
            const targetTableInfo = tables.find(t =>
                t.name === targetTableBase ||
                t.name === `${targetTableBase}s` ||
                t.name === targetTableBase.replace(/y$/, 'ies') ||  // category -> categories
                t.name === `${targetTableBase}_` ||
                t.name.startsWith(targetTableBase)
            );

            if (targetTableInfo) {
                const targetObjectName = targetTableInfo.name
                    .split('_')
                    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
                    .join('')
                    .replace(/s$/, '');

                const linkKey = `${objectName}-${targetObjectName}`;
                if (!addedLinks.has(linkKey)) {
                    links.push({
                        name: `${objectName} ${targetObjectName}`,
                        from: targetObjectName,
                        to: objectName,
                        type: 'one-to-many',
                        joinSql: `"${schema}"."${targetTableInfo.name}".id = "${schema}"."${table.name}"."${fkCol.name}"`,
                    });
                    addedLinks.add(linkKey);
                }
            }
        }
    }

    return {
        name: `Supabase: ${connectorId}`,
        version: '1.0.0',
        description: `Auto-generated from Supabase database (${tables.length} tables)`,
        connectionType: 'supabase',
        objects,
        metrics,
        links,
    };
}
