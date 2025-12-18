// MetricOS - CSV Upload API Endpoint
// Allows users to upload CSV files and create new data tables

import { ApiRouteConfig, Handlers } from 'motia';
import { z } from 'zod';
import { getDatabase } from '../lib/db/sqlite';
import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { join } from 'path';

const uploadSchema = z.object({
    /** Name for this dataset/connector */
    name: z.string().min(1),
    /** CSV content as a string */
    csvContent: z.string().min(1),
    /** Whether to replace existing table if it exists */
    replace: z.boolean().default(false),
});

export const config: ApiRouteConfig = {
    name: 'UploadCSV',
    type: 'api',
    path: '/upload-csv',
    method: 'POST',
    bodySchema: uploadSchema,
    emits: [],
    flows: ['data-management'],
};

export const handler: Handlers['UploadCSV'] = async (req, { logger }) => {
    const { name, csvContent, replace } = req.body;

    // Sanitize table name (lowercase, underscores only)
    const tableName = name.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_');

    logger.info('CSV upload started', { tableName, contentLength: csvContent.length });

    try {
        // Parse CSV
        const lines = csvContent.trim().split('\n');
        if (lines.length < 2) {
            return {
                status: 400,
                body: { error: 'CSV must have at least a header row and one data row' }
            };
        }

        // Parse header row
        const headers = parseCSVRow(lines[0]);
        if (headers.length === 0) {
            return {
                status: 400,
                body: { error: 'Could not parse CSV headers' }
            };
        }

        // Sanitize column names
        const columns = headers.map(h => ({
            original: h.trim(),
            name: h.trim().toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_'),
        }));

        // Parse data rows
        const rows: Record<string, string | number | null>[] = [];
        for (let i = 1; i < lines.length; i++) {
            const values = parseCSVRow(lines[i]);
            if (values.length !== columns.length) continue; // Skip malformed rows

            const row: Record<string, string | number | null> = {};
            for (let j = 0; j < columns.length; j++) {
                const value = values[j]?.trim() ?? '';
                // Try to detect number
                const num = parseFloat(value);
                row[columns[j].name] = !isNaN(num) && value !== '' ? num : (value || null);
            }
            rows.push(row);
        }

        if (rows.length === 0) {
            return {
                status: 400,
                body: { error: 'No valid data rows found in CSV' }
            };
        }

        // Infer column types from data
        const columnTypes: Record<string, 'TEXT' | 'REAL' | 'INTEGER'> = {};
        for (const col of columns) {
            const sampleValues = rows.slice(0, 100).map(r => r[col.name]).filter(v => v !== null);
            if (sampleValues.every(v => typeof v === 'number' && Number.isInteger(v))) {
                columnTypes[col.name] = 'INTEGER';
            } else if (sampleValues.every(v => typeof v === 'number')) {
                columnTypes[col.name] = 'REAL';
            } else {
                columnTypes[col.name] = 'TEXT';
            }
        }

        // Create table
        const db = getDatabase();

        if (replace) {
            db.exec(`DROP TABLE IF EXISTS ${tableName}`);
        }

        const columnDefs = columns.map(c =>
            `${c.name} ${columnTypes[c.name]}`
        ).join(', ');

        // Add auto-increment ID
        const createSQL = `CREATE TABLE IF NOT EXISTS ${tableName} (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ${columnDefs}
        )`;

        db.exec(createSQL);
        logger.info('Table created', { tableName, columns: columns.length });

        // Insert data in batches
        const insertCols = columns.map(c => c.name).join(', ');
        const insertPlaceholders = columns.map(() => '?').join(', ');
        const insertStmt = db.prepare(`INSERT INTO ${tableName} (${insertCols}) VALUES (${insertPlaceholders})`);

        const insertMany = db.transaction((rows: Record<string, unknown>[]) => {
            for (const row of rows) {
                insertStmt.run(...columns.map(c => row[c.name]));
            }
        });

        insertMany(rows);
        logger.info('Data inserted', { tableName, rowCount: rows.length });

        // Generate ontology JSON
        const ontology = generateOntology(tableName, columns, columnTypes, rows.length);

        // Save ontology file
        const ontologyDir = join(process.cwd(), 'ontologies');
        if (!existsSync(ontologyDir)) {
            mkdirSync(ontologyDir, { recursive: true });
        }
        const ontologyPath = join(ontologyDir, `${tableName}.json`);
        writeFileSync(ontologyPath, JSON.stringify(ontology, null, 2));
        logger.info('Ontology generated', { tableName, path: ontologyPath });

        return {
            status: 200,
            body: {
                success: true,
                tableName,
                rowCount: rows.length,
                columns: columns.map(c => ({ name: c.name, type: columnTypes[c.name], original: c.original })),
                ontologyGenerated: true,
                message: `Successfully imported ${rows.length} rows into table "${tableName}"`
            }
        };

    } catch (error) {
        logger.error('CSV upload failed', { error: String(error) });
        return {
            status: 500,
            body: { error: `Failed to process CSV: ${error}` }
        };
    }
};

// Helper: Parse a CSV row handling quoted values
function parseCSVRow(row: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < row.length; i++) {
        const char = row[i];
        if (char === '"' && (i === 0 || row[i - 1] !== '\\')) {
            inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    result.push(current.trim());
    return result;
}

// Helper: Generate ontology from table schema
function generateOntology(
    tableName: string,
    columns: { name: string; original: string }[],
    columnTypes: Record<string, string>,
    rowCount: number
) {
    // Determine object name (capitalize and singularize)
    const objectName = tableName
        .split('_')
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join('')
        .replace(/s$/, ''); // Simple singularization

    const attributes = columns.map(col => ({
        name: col.name,
        column: col.name,
        type: columnTypes[col.name] === 'TEXT' ? 'string' : 'number',
        description: col.original,
        filterable: true,
        groupable: columnTypes[col.name] === 'TEXT',
    }));

    // Auto-generate some metrics based on numeric columns
    const numericCols = columns.filter(c => columnTypes[c.name] !== 'TEXT');
    const metrics = numericCols.slice(0, 3).flatMap(col => [
        {
            name: `Total ${col.original}`,
            description: `Sum of ${col.original}`,
            object: objectName,
            sql: `SUM(${tableName}.${col.name})`,
            aggregation: 'sum',
            format: 'number',
        },
        {
            name: `Average ${col.original}`,
            description: `Average ${col.original}`,
            object: objectName,
            sql: `AVG(${tableName}.${col.name})`,
            aggregation: 'avg',
            format: 'number',
        },
    ]);

    // Add count metric
    metrics.unshift({
        name: `${objectName} Count`,
        description: `Total number of ${tableName} records`,
        object: objectName,
        sql: `COUNT(${tableName}.id)`,
        aggregation: 'count',
        format: 'number',
    });

    return {
        name: objectName + ' Data',
        version: '1.0.0',
        description: `Auto-generated ontology from CSV upload (${rowCount} rows)`,
        objects: [
            {
                name: objectName,
                table: tableName,
                description: `Data from uploaded CSV file`,
                primaryKey: 'id',
                attributes,
            }
        ],
        metrics,
        links: [],
    };
}
