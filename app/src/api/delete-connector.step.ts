// MetricOS - Delete Connector API Endpoint
// Deletes a connector and its associated files

import { ApiRouteConfig, Handlers } from 'motia';
import { z } from 'zod';
import { existsSync, unlinkSync, readdirSync } from 'fs';
import { join } from 'path';
import { getDatabase } from '../lib/db/sqlite';

const deleteSchema = z.object({
    /** Connector ID to delete */
    connectorId: z.string().min(1),
});

export const config: ApiRouteConfig = {
    name: 'DeleteConnector',
    type: 'api',
    path: '/connectors/delete',
    method: 'POST',
    bodySchema: deleteSchema,
    emits: [],
    flows: ['data-management'],
};

export const handler: Handlers['DeleteConnector'] = async (req, { logger }) => {
    const { connectorId } = req.body;

    logger.info('Delete connector attempt', { connectorId });

    // Don't allow deleting the main SQLite database
    if (connectorId === 'sqlite_main') {
        return {
            status: 400,
            body: { error: 'Cannot delete the main database connector' }
        };
    }

    try {
        const configDir = join(process.cwd(), 'data', 'connectors');
        const ontologyDir = join(process.cwd(), 'ontologies');
        let deleted = false;

        // Try to find and delete connector config
        const possiblePaths = [
            join(configDir, `${connectorId}.json`),
            join(configDir, `supabase_${connectorId.replace('supabase_', '')}.json`),
        ];

        for (const configPath of possiblePaths) {
            if (existsSync(configPath)) {
                unlinkSync(configPath);
                deleted = true;
                logger.info('Deleted connector config', { path: configPath });
                break;
            }
        }

        // Try to find and delete associated ontology
        const ontologyPaths = [
            join(ontologyDir, `${connectorId}.json`),
            join(ontologyDir, `supabase_${connectorId.replace('supabase_', '')}.json`),
        ];

        for (const ontologyPath of ontologyPaths) {
            if (existsSync(ontologyPath)) {
                unlinkSync(ontologyPath);
                logger.info('Deleted ontology file', { path: ontologyPath });
            }
        }

        // For CSV connectors, also try to drop the table from SQLite
        if (connectorId.startsWith('csv_')) {
            const tableName = connectorId.replace('csv_', '');
            try {
                const db = getDatabase();
                // Check if table exists first
                const tableExists = db.prepare(`
                    SELECT name FROM sqlite_master 
                    WHERE type='table' AND name=?
                `).get(tableName);

                if (tableExists) {
                    db.exec(`DROP TABLE IF EXISTS "${tableName}"`);
                    logger.info('Dropped CSV table from SQLite', { tableName });
                }
            } catch (dbError) {
                logger.warn('Failed to drop table', { error: String(dbError) });
            }
        }

        if (!deleted) {
            return {
                status: 404,
                body: { error: 'Connector not found' }
            };
        }

        return {
            status: 200,
            body: {
                success: true,
                message: 'Connector deleted successfully'
            }
        };

    } catch (error) {
        logger.error('Failed to delete connector', { error: String(error) });
        return {
            status: 500,
            body: { error: 'Failed to delete connector' }
        };
    }
};
