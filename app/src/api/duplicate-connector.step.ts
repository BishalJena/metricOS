// MetricOS - Duplicate Connector API Endpoint
// Duplicates an existing connector with all its configuration

import { ApiRouteConfig, Handlers } from 'motia';
import { z } from 'zod';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

const duplicateSchema = z.object({
    /** Connector ID to duplicate */
    connectorId: z.string().min(1),
    /** Optional new name (defaults to "[Original Name] (Copy)") */
    newName: z.string().optional(),
});

export const config: ApiRouteConfig = {
    name: 'DuplicateConnector',
    type: 'api',
    path: '/connectors/duplicate',
    method: 'POST',
    bodySchema: duplicateSchema,
    emits: [],
    flows: ['data-management'],
};

export const handler: Handlers['DuplicateConnector'] = async (req, { logger }) => {
    const { connectorId, newName } = req.body;

    logger.info('Duplicate connector attempt', { connectorId });

    // Don't allow duplicating the main SQLite database
    if (connectorId === 'sqlite_main') {
        return {
            status: 400,
            body: { error: 'Cannot duplicate the main database connector' }
        };
    }

    try {
        const configDir = join(process.cwd(), 'data', 'connectors');
        const ontologyDir = join(process.cwd(), 'ontologies');

        // Find the original connector config
        let originalConfigPath: string | null = null;
        const possiblePaths = [
            join(configDir, `${connectorId}.json`),
            join(configDir, `supabase_${connectorId.replace('supabase_', '')}.json`),
        ];

        for (const path of possiblePaths) {
            if (existsSync(path)) {
                originalConfigPath = path;
                break;
            }
        }

        if (!originalConfigPath) {
            return {
                status: 404,
                body: { error: 'Connector not found' }
            };
        }

        // Read original config
        const originalConfig = JSON.parse(readFileSync(originalConfigPath, 'utf-8'));

        // Generate new ID and name
        const timestamp = Date.now();
        const baseName = newName || `${originalConfig.name} (Copy)`;
        const newConnectorId = `${originalConfig.type}_${baseName.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_')}_${timestamp}`;

        // Create new config
        const newConfig = {
            ...originalConfig,
            id: newConnectorId,
            name: baseName,
            createdAt: new Date().toISOString(),
        };

        // Ensure directories exist
        if (!existsSync(configDir)) {
            mkdirSync(configDir, { recursive: true });
        }

        // Save new connector config
        const newConfigPath = join(configDir, `${newConnectorId}.json`);
        writeFileSync(newConfigPath, JSON.stringify(newConfig, null, 2));

        // Duplicate ontology if exists
        const originalOntologyPaths = [
            join(ontologyDir, `${connectorId}.json`),
            join(ontologyDir, `supabase_${connectorId.replace('supabase_', '')}.json`),
        ];

        for (const ontologyPath of originalOntologyPaths) {
            if (existsSync(ontologyPath)) {
                const ontology = JSON.parse(readFileSync(ontologyPath, 'utf-8'));
                const newOntology = {
                    ...ontology,
                    name: `${ontology.name} (Copy)`,
                };
                const newOntologyPath = join(ontologyDir, `${newConnectorId}.json`);
                writeFileSync(newOntologyPath, JSON.stringify(newOntology, null, 2));
                logger.info('Duplicated ontology', { from: ontologyPath, to: newOntologyPath });
                break;
            }
        }

        logger.info('Connector duplicated successfully', {
            originalId: connectorId,
            newId: newConnectorId
        });

        return {
            status: 200,
            body: {
                success: true,
                message: 'Connector duplicated successfully',
                connector: {
                    id: newConnectorId,
                    name: baseName,
                    type: originalConfig.type,
                }
            }
        };

    } catch (error) {
        logger.error('Failed to duplicate connector', { error: String(error) });
        return {
            status: 500,
            body: { error: 'Failed to duplicate connector' }
        };
    }
};
