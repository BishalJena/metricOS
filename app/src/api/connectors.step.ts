// MetricOS - Get Connectors API Endpoint
// Returns list of available data sources/ontologies

import { ApiRouteConfig, Handlers } from 'motia';
import { readdirSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';

export const config: ApiRouteConfig = {
    name: 'GetConnectors',
    type: 'api',
    path: '/connectors',
    method: 'GET',
    emits: [],
    flows: ['data-management'],
};

interface Connector {
    id: string;
    name: string;
    type: 'sqlite' | 'csv' | 'supabase' | 'coming_soon';
    icon: string;
    status: 'active' | 'inactive' | 'coming_soon';
    tables?: string[];
    rowCount?: number;
    createdAt: string;
    ontology?: string;
}

export const handler: Handlers['GetConnectors'] = async (_req, { logger }) => {
    logger.info('Fetching connectors');

    const connectors: Connector[] = [];

    try {
        // Check for Supabase connections
        const connectorsDir = join(process.cwd(), 'data', 'connectors');
        if (existsSync(connectorsDir)) {
            const connectorFiles = readdirSync(connectorsDir).filter(f => f.startsWith('supabase_') && f.endsWith('.json'));

            for (const file of connectorFiles) {
                try {
                    const configPath = join(connectorsDir, file);
                    const config = JSON.parse(readFileSync(configPath, 'utf-8'));

                    connectors.push({
                        id: config.id,
                        name: config.name,
                        type: 'supabase',
                        icon: '⚡',
                        status: 'active',
                        tables: config.tables?.map((t: string) => t) || [],
                        createdAt: config.createdAt?.split('T')[0] || 'Recently',
                        ontology: file.replace('.json', ''),
                    });
                } catch (e) {
                    logger.warn('Failed to parse Supabase config', { file, error: String(e) });
                }
            }
        }

        // Check for uploaded CSV ontologies
        const ontologyDir = join(process.cwd(), 'ontologies');
        if (existsSync(ontologyDir)) {
            const ontologyFiles = readdirSync(ontologyDir).filter(f => f.endsWith('.json'));

            for (const file of ontologyFiles) {
                // Skip if already handled as Supabase
                if (file.startsWith('supabase_')) continue;

                try {
                    const ontologyPath = join(ontologyDir, file);
                    const ontology = JSON.parse(readFileSync(ontologyPath, 'utf-8'));

                    // Add CSV ontology as connector
                    const tableCount = ontology.objects?.length || 0;
                    connectors.push({
                        id: file.replace('.json', ''),
                        name: ontology.name || file.replace('.json', ''),
                        type: 'csv',
                        icon: '📄',
                        status: 'active',
                        tables: ontology.objects?.map((o: { name: string }) => o.name) || [],
                        rowCount: 0,
                        createdAt: 'Recently',
                        ontology: file.replace('.json', ''),
                    });
                } catch (e) {
                    logger.warn('Failed to parse ontology file', { file, error: String(e) });
                }
            }
        }

        // Add "coming soon" connectors (only databases not yet supported)
        const comingSoon = [
            { name: 'PostgreSQL', icon: '🐘' },
            { name: 'MySQL', icon: '🐬' },
            { name: 'Snowflake', icon: '❄️' },
            { name: 'BigQuery', icon: '🔍' },
        ];

        for (const dbInfo of comingSoon) {
            connectors.push({
                id: `coming_${dbInfo.name.toLowerCase()}`,
                name: dbInfo.name,
                type: 'coming_soon',
                icon: dbInfo.icon,
                status: 'coming_soon',
                createdAt: 'Coming Soon',
            });
        }

        return {
            status: 200,
            body: { connectors }
        };

    } catch (error) {
        logger.error('Failed to fetch connectors', { error: String(error) });
        return {
            status: 500,
            body: { error: 'Failed to fetch connectors' }
        };
    }
};
