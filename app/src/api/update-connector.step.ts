// MetricOS - Update Connector API Endpoint
// Updates an existing connector's configuration

import { ApiRouteConfig, Handlers } from 'motia';
import { z } from 'zod';
import pg from 'pg';
import { writeFileSync, readFileSync, existsSync, unlinkSync } from 'fs';
import { join } from 'path';

const updateSchema = z.object({
    /** Connector ID to update */
    connectorId: z.string().min(1),
    /** New display name for this connector */
    name: z.string().min(1).optional(),
    /** New Supabase/PostgreSQL connection string */
    connectionString: z.string().optional(),
    /** Optional: specific schema to use */
    schema: z.string().optional(),
});

export const config: ApiRouteConfig = {
    name: 'UpdateConnector',
    type: 'api',
    path: '/connectors/update',
    method: 'POST',
    bodySchema: updateSchema,
    emits: [],
    flows: ['data-management'],
};

export const handler: Handlers['UpdateConnector'] = async (req, { logger }) => {
    const { connectorId, name, connectionString, schema } = req.body;

    logger.info('Update connector attempt', { connectorId });

    // Find the connector config
    const configDir = join(process.cwd(), 'data', 'connectors');
    const configPath = join(configDir, `${connectorId}.json`);

    if (!existsSync(configPath)) {
        // Try with supabase_ prefix
        const supabaseConfigPath = join(configDir, `supabase_${connectorId.replace('supabase_', '')}.json`);
        if (!existsSync(supabaseConfigPath)) {
            return {
                status: 404,
                body: { error: 'Connector not found' }
            };
        }
    }

    try {
        // Read existing config
        let actualPath = configPath;
        if (!existsSync(configPath)) {
            actualPath = join(configDir, `supabase_${connectorId.replace('supabase_', '')}.json`);
        }

        const existingConfig = JSON.parse(readFileSync(actualPath, 'utf-8'));

        // If new connection string provided, test it first
        if (connectionString) {
            let clientConfig: pg.ClientConfig;
            try {
                const url = new URL(connectionString);
                clientConfig = {
                    host: url.hostname,
                    port: parseInt(url.port) || 5432,
                    database: url.pathname.slice(1) || 'postgres',
                    user: url.username || 'postgres',
                    password: decodeURIComponent(url.password),
                    ssl: { rejectUnauthorized: false },
                };
            } catch (parseError) {
                return {
                    status: 400,
                    body: {
                        error: 'Invalid connection string format',
                        hint: 'Expected format: postgresql://user:password@host:port/database'
                    }
                };
            }

            const client = new pg.Client(clientConfig);
            try {
                await client.connect();
                await client.end();
            } catch (connError) {
                return {
                    status: 400,
                    body: {
                        error: `Connection test failed: ${connError instanceof Error ? connError.message : 'Unknown error'}`,
                        hint: 'Check your connection string and ensure the database is accessible.'
                    }
                };
            }
        }

        // Update config
        const updatedConfig = {
            ...existingConfig,
            name: name || existingConfig.name,
            connectionString: connectionString || existingConfig.connectionString,
            schema: schema || existingConfig.schema,
            updatedAt: new Date().toISOString(),
        };

        writeFileSync(actualPath, JSON.stringify(updatedConfig, null, 2));

        logger.info('Connector updated successfully', { connectorId });

        return {
            status: 200,
            body: {
                success: true,
                message: 'Connector updated successfully',
                connector: {
                    id: updatedConfig.id,
                    name: updatedConfig.name,
                    type: updatedConfig.type,
                }
            }
        };

    } catch (error) {
        logger.error('Failed to update connector', { error: String(error) });
        return {
            status: 500,
            body: { error: 'Failed to update connector' }
        };
    }
};
