// MetricOS - Get Connectors API Endpoint
// Returns list of available data sources/ontologies

import { ApiRouteConfig, Handlers } from 'motia';
import { readdirSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { getDatabase } from '../lib/db/sqlite';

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
        // Get SQLite database info
        const db = getDatabase();

        // Get all tables
        const tables = db.prepare(`
            SELECT name FROM sqlite_master 
            WHERE type='table' AND name NOT LIKE 'sqlite_%'
        `).all() as { name: string }[];

        // Get row counts for each table
        let totalRows = 0;
        const tableInfo: { name: string; rowCount: number }[] = [];

        for (const table of tables) {
            const countResult = db.prepare(`SELECT COUNT(*) as count FROM ${table.name}`).get() as { count: number };
            tableInfo.push({ name: table.name, rowCount: countResult.count });
            totalRows += countResult.count;
        }

        // Add SQLite as primary connector
        connectors.push({
            id: 'sqlite_main',
            name: 'MetricOS Demo Database',
            type: 'sqlite',
            icon: '🗄️',
            status: 'active',
            tables: tableInfo.map(t => `${t.name} (${t.rowCount} rows)`),
            rowCount: totalRows,
            createdAt: new Date().toISOString().split('T')[0],
            ontology: 'ecommerce',
        });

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
                // Skip system ontologies
                if (['ecommerce.json', 'saas.json', 'retail.json'].includes(file)) continue;
                if (file.startsWith('supabase_')) continue; // Supabase handled separately

                try {
                    const ontologyPath = join(ontologyDir, file);
                    const ontology = JSON.parse(readFileSync(ontologyPath, 'utf-8'));

                    // Check if this ontology's table exists in SQLite
                    const tableName = ontology.objects?.[0]?.table;
                    if (tableName && tables.some(t => t.name === tableName)) {
                        const tableData = tableInfo.find(t => t.name === tableName);
                        connectors.push({
                            id: `csv_${tableName}`,
                            name: ontology.name || tableName,
                            type: 'csv',
                            icon: '📄',
                            status: 'active',
                            tables: [`${tableName} (${tableData?.rowCount || 0} rows)`],
                            rowCount: tableData?.rowCount || 0,
                            createdAt: ontology.description?.match(/\d{4}-\d{2}-\d{2}/)?.[0] || 'Recently',
                            ontology: file.replace('.json', ''),
                        });
                    }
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
