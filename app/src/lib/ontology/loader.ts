// MetricOS - Ontology Loader
// Load and validate ontology JSON files

import { readFileSync, existsSync, readdirSync } from 'fs';
import { join } from 'path';
import { Ontology, OntologySchema } from './types';

// Cache loaded ontologies
const ontologyCache = new Map<string, Ontology>();

/**
 * Get the default/first available ontology
 * Priority: Supabase connectors first, then built-in ontologies
 */
export function getDefaultOntologyName(): string {
    const ontologiesDir = join(process.cwd(), 'ontologies');

    if (!existsSync(ontologiesDir)) {
        return 'saas'; // Fallback to built-in
    }

    try {
        const files = readdirSync(ontologiesDir).filter(f => f.endsWith('.json'));

        // Prioritize Supabase connectors
        const supabaseOntology = files.find(f => f.startsWith('supabase_'));
        if (supabaseOntology) {
            return supabaseOntology.replace('.json', '');
        }

        // Then CSV connectors
        const csvOntology = files.find(f => f.startsWith('csv_'));
        if (csvOntology) {
            return csvOntology.replace('.json', '');
        }

        // Fall back to saas if available
        if (files.includes('saas.json')) {
            return 'saas';
        }

        // Any other file
        if (files.length > 0) {
            return files[0].replace('.json', '');
        }
    } catch (error) {
        // Ignore errors and fall back
    }

    return 'saas';
}

/**
 * Load an ontology from a JSON file
 * @param name - Ontology name (without .json extension)
 * @param basePath - Base directory for ontology files (default: ontologies/)
 */
export async function loadOntology(
    name: string,
    basePath: string = join(process.cwd(), 'ontologies')
): Promise<Ontology> {
    // Handle undefined/null name by using default
    const ontologyName = name || getDefaultOntologyName();

    // Check cache first
    const cacheKey = `${basePath}/${ontologyName}`;
    if (ontologyCache.has(cacheKey)) {
        return ontologyCache.get(cacheKey)!;
    }

    // Try multiple possible paths
    const possiblePaths = [
        join(basePath, `${ontologyName}.json`),
        join(basePath, `supabase_${ontologyName}.json`),
        join(basePath, `csv_${ontologyName}.json`),
    ];

    let filePath: string | null = null;
    for (const path of possiblePaths) {
        if (existsSync(path)) {
            filePath = path;
            break;
        }
    }

    if (!filePath) {
        throw new Error(`Ontology file not found: ${ontologyName}. Tried: ${possiblePaths.join(', ')}`);
    }

    try {
        const rawContent = readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(rawContent);

        // Validate against schema
        const validated = OntologySchema.parse(parsed);

        // Cache and return
        ontologyCache.set(cacheKey, validated);
        return validated;
    } catch (error) {
        if (error instanceof SyntaxError) {
            throw new Error(`Invalid JSON in ontology file: ${filePath}`);
        }
        throw error;
    }
}

/**
 * Get an object definition from the ontology by name
 * Handles case-insensitive matching, plural forms, and table name fallback
 */
export function getObject(ontology: Ontology, objectName: string) {
    // Sanitize: extract object name from malformed LLM output like "COUNT(products"
    let cleanName = objectName;
    const fnMatch = objectName.match(/[A-Z]+\(([^)]+)/i);
    if (fnMatch) {
        cleanName = fnMatch[1]; // Extract the argument from COUNT(products -> products
    }
    cleanName = cleanName.replace(/[^a-zA-Z0-9_]/g, ''); // Remove special chars

    const nameLC = cleanName.toLowerCase();

    // 1. Exact match (case-insensitive)
    let obj = ontology.objects.find(
        (o) => o.name.toLowerCase() === nameLC
    );
    if (obj) return obj;

    // 2. Singular/plural match (products -> Product, customers -> Customer)
    const singularName = nameLC.endsWith('s') ? nameLC.slice(0, -1) : nameLC;
    const pluralName = nameLC + 's';
    obj = ontology.objects.find(
        (o) => o.name.toLowerCase() === singularName || o.name.toLowerCase() === pluralName
    );
    if (obj) return obj;

    // 3. Table name match (look for table ending with the name)
    obj = ontology.objects.find(
        (o) => o.table.toLowerCase().includes(nameLC) || o.table.toLowerCase().includes(singularName)
    );
    if (obj) return obj;

    throw new Error(`Object '${objectName}' not found in ontology '${ontology.name}'`);
}

/**
 * Get a metric definition from the ontology by name
 */
export function getMetric(ontology: Ontology, metricName: string) {
    const metric = ontology.metrics.find(
        (m) => m.name.toLowerCase() === metricName.toLowerCase()
    );
    if (!metric) {
        throw new Error(`Metric '${metricName}' not found in ontology '${ontology.name}'`);
    }
    return metric;
}

/**
 * Get a link between two objects
 */
export function getLink(ontology: Ontology, fromObject: string, toObject: string) {
    return ontology.links.find(
        (l) =>
            (l.from.toLowerCase() === fromObject.toLowerCase() &&
                l.to.toLowerCase() === toObject.toLowerCase()) ||
            (l.from.toLowerCase() === toObject.toLowerCase() &&
                l.to.toLowerCase() === fromObject.toLowerCase())
    );
}

/**
 * Get an attribute from an object
 */
export function getAttribute(ontology: Ontology, objectName: string, attributeName: string) {
    const obj = getObject(ontology, objectName);
    const attr = obj.attributes.find(
        (a) => a.name.toLowerCase() === attributeName.toLowerCase()
    );
    if (!attr) {
        throw new Error(`Attribute '${attributeName}' not found in object '${objectName}'`);
    }
    return attr;
}

/**
 * Get all metrics for a specific object
 */
export function getMetricsForObject(ontology: Ontology, objectName: string) {
    return ontology.metrics.filter(
        (m) => m.object.toLowerCase() === objectName.toLowerCase()
    );
}

/**
 * Get all links from a specific object
 */
export function getLinksFromObject(ontology: Ontology, objectName: string) {
    return ontology.links.filter(
        (l) => l.from.toLowerCase() === objectName.toLowerCase()
    );
}

/**
 * Get all links to a specific object
 */
export function getLinksToObject(ontology: Ontology, objectName: string) {
    return ontology.links.filter(
        (l) => l.to.toLowerCase() === objectName.toLowerCase()
    );
}

/**
 * Build a summary of the ontology for LLM context
 */
export function buildOntologyContext(ontology: Ontology): string {
    const lines: string[] = [];

    lines.push(`# Ontology: ${ontology.name}`);
    lines.push(ontology.description || '');
    lines.push('');

    // Objects
    lines.push('## Available Objects (Tables)');
    for (const obj of ontology.objects) {
        lines.push(`### ${obj.name}`);
        lines.push(`Table: \`${obj.table}\``);
        lines.push(`Description: ${obj.description}`);
        lines.push('Attributes:');
        for (const attr of obj.attributes) {
            lines.push(`- **${attr.name}** (${attr.type}): ${attr.description}`);
        }
        lines.push('');
    }

    // Metrics
    lines.push('## Available Metrics');
    for (const metric of ontology.metrics) {
        lines.push(`- **${metric.name}** (${metric.object}): ${metric.description}`);
    }
    lines.push('');

    // Links
    lines.push('## Object Relationships');
    for (const link of ontology.links) {
        lines.push(`- ${link.from} → ${link.to} (${link.type}): ${link.name}`);
    }

    return lines.join('\n');
}

/**
 * Clear the ontology cache
 */
export function clearOntologyCache() {
    ontologyCache.clear();
}
