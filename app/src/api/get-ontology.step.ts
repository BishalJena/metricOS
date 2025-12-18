// MetricOS - Get Ontology API Endpoint
// Returns ontology data for a specific connector or the default/example ontology

import { ApiRouteConfig, Handlers } from 'motia';
import { readFileSync, existsSync, readdirSync } from 'fs';
import { join } from 'path';

export const config: ApiRouteConfig = {
    name: 'GetOntology',
    type: 'api',
    path: '/ontology',
    method: 'GET',
    emits: [],
    flows: ['data-management'],
};

// Default demo ontology structure
const DEFAULT_ONTOLOGY = {
    id: 'demo',
    name: 'Demo Ontology',
    nodes: [
        {
            id: 'entity1',
            label: 'Connect a Data Source',
            type: 'hub',
            x: 400,
            y: 300,
            description: 'Add a connector to see your data model here',
            attributes: [],
            metrics: [],
            rowCount: 0
        }
    ],
    links: []
};

export const handler: Handlers['GetOntology'] = async (req, { logger }) => {
    const { connectorId } = req.query as { connectorId?: string };

    logger.info('GetOntology request', { connectorId });

    const ontologyDir = join(process.cwd(), 'ontologies');

    try {
        // If connectorId provided, try to find that specific ontology
        if (connectorId) {
            const possiblePaths = [
                join(ontologyDir, `${connectorId}.json`),
                join(ontologyDir, `supabase_${connectorId.replace('supabase_', '')}.json`),
            ];

            for (const path of possiblePaths) {
                if (existsSync(path)) {
                    const ontology = JSON.parse(readFileSync(path, 'utf-8'));
                    return {
                        status: 200,
                        body: {
                            ontology,
                            source: 'connector'
                        }
                    };
                }
            }

            // Connector-specific ontology not found
            return {
                status: 404,
                body: { error: 'Ontology not found for this connector' }
            };
        }

        // No specific connector - list all available ontologies
        if (!existsSync(ontologyDir)) {
            return {
                status: 200,
                body: {
                    ontology: DEFAULT_ONTOLOGY,
                    available: [],
                    source: 'default'
                }
            };
        }

        const files = readdirSync(ontologyDir).filter(f => f.endsWith('.json'));
        const available = files.map(f => {
            try {
                const content = JSON.parse(readFileSync(join(ontologyDir, f), 'utf-8'));
                return {
                    id: f.replace('.json', ''),
                    name: content.name || f.replace('.json', ''),
                };
            } catch {
                return { id: f.replace('.json', ''), name: f.replace('.json', '') };
            }
        });

        // Return the first available ontology or default
        let ontology = DEFAULT_ONTOLOGY;
        if (files.length > 0) {
            try {
                ontology = JSON.parse(readFileSync(join(ontologyDir, files[0]), 'utf-8'));
            } catch {
                // Use default
            }
        }

        return {
            status: 200,
            body: {
                ontology,
                available,
                source: files.length > 0 ? 'file' : 'default'
            }
        };

    } catch (error) {
        logger.error('Failed to get ontology', { error: String(error) });
        return {
            status: 500,
            body: { error: 'Failed to get ontology' }
        };
    }
};
