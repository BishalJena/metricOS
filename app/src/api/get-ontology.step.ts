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

// Transform ontology from database format (objects) to frontend format (nodes)
function transformOntologyForFrontend(ontology: Record<string, unknown>): Record<string, unknown> {
    // If already has nodes, return as-is
    if (ontology.nodes && Array.isArray(ontology.nodes)) {
        return ontology;
    }

    // Transform objects to nodes
    const objects = (ontology.objects as Array<Record<string, unknown>>) || [];
    const links = (ontology.links as Array<Record<string, unknown>>) || [];

    // Calculate grid layout positions
    const cols = Math.ceil(Math.sqrt(objects.length));
    const spacing = 220;
    const startX = 100;
    const startY = 100;

    const nodes = objects.map((obj, index) => {
        const row = Math.floor(index / cols);
        const col = index % cols;
        const attributes = (obj.attributes as Array<Record<string, string>>) || [];

        return {
            id: String(obj.name).toLowerCase().replace(/\s+/g, '_'),
            label: String(obj.name),
            type: index === 0 ? 'hub' : 'standard' as const,
            x: startX + col * spacing,
            y: startY + row * spacing,
            description: String(obj.description || `${obj.name} table`),
            table: String(obj.table),
            primaryKey: String(obj.primaryKey || 'id'),
            attributes: attributes.map(a => a.name),
            metrics: [],
            rowCount: 0
        };
    });

    // Transform links to frontend format
    const transformedLinks = links.map(link => ({
        source: String(link.from).toLowerCase().replace(/\s+/g, '_'),
        target: String(link.to).toLowerCase().replace(/\s+/g, '_'),
        label: String(link.name || ''),
        cardinality: String(link.type || '1:N')
    }));

    return {
        ...ontology,
        nodes,
        links: transformedLinks
    };
}

export const handler: Handlers['GetOntology'] = async (req, { logger }) => {
    const queryParams = (req as unknown as { queryParams: { connectorId?: string } }).queryParams || {};
    const { connectorId } = queryParams;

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
                    const rawOntology = JSON.parse(readFileSync(path, 'utf-8'));
                    const ontology = transformOntologyForFrontend(rawOntology);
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

        // Sort files: prioritize supabase_ first, then csv_, then alphabetically
        const sortedFiles = files.sort((a, b) => {
            if (a.startsWith('supabase_') && !b.startsWith('supabase_')) return -1;
            if (!a.startsWith('supabase_') && b.startsWith('supabase_')) return 1;
            if (a.startsWith('csv_') && !b.startsWith('csv_')) return -1;
            if (!a.startsWith('csv_') && b.startsWith('csv_')) return 1;
            return a.localeCompare(b);
        });

        const available = sortedFiles.map(f => {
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

        // Return the first available ontology or default (now prioritizes Supabase)
        let ontology: Record<string, unknown> = DEFAULT_ONTOLOGY;
        if (sortedFiles.length > 0) {
            try {
                const rawOntology = JSON.parse(readFileSync(join(ontologyDir, sortedFiles[0]), 'utf-8'));
                ontology = transformOntologyForFrontend(rawOntology);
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
