// MetricOS - Deterministic SQL Compiler
// Compiles QueryIntent to SQL using the ontology (NO LLM - pure code)

import {
    Ontology,
    QueryIntent,
    QueryFilter,
    OntologyObject,
    OntologyMetric,
} from './types';
import { getObject, getMetric, getLink, getAttribute } from './loader';

/**
 * Compile a QueryIntent into a SQL query string
 * This is DETERMINISTIC - no LLM involved, just code transformation
 */
export function compileSQL(intent: QueryIntent, ontology: Ontology): string {
    switch (intent.type) {
        case 'metric_query':
            return compileMetricQuery(intent, ontology);
        case 'object_query':
            return compileObjectQuery(intent, ontology);
        case 'exploration':
            return compileExplorationQuery(intent, ontology);
        default:
            throw new Error(`Cannot compile SQL for intent type: ${intent.type}`);
    }
}

/**
 * Compile a metric query (aggregations with optional grouping)
 */
function compileMetricQuery(intent: QueryIntent, ontology: Ontology): string {
    const parts: SQLParts = {
        select: [],
        from: '',
        joins: [],
        where: [],
        groupBy: [],
        orderBy: '',
        limit: '',
    };

    // Get the primary object (first one, or derive from metrics)
    const primaryObjectName = intent.objects[0] || getMetricPrimaryObject(intent, ontology);
    const primaryObject = getObject(ontology, primaryObjectName);
    parts.from = primaryObject.table;

    // Track tables we need to join
    const joinedTables = new Set<string>([primaryObject.table]);

    // Add GROUP BY columns to SELECT
    if (intent.groupBy && intent.groupBy.length > 0) {
        for (const groupByRef of intent.groupBy) {
            const { table, column, alias } = resolveAttributeReference(groupByRef, ontology, primaryObject);

            // Add join if needed
            addJoinIfNeeded(table, primaryObject, ontology, joinedTables, parts);

            parts.select.push(`${table}.${column} AS "${alias}"`);
            parts.groupBy.push(`${table}.${column}`);
        }
    }

    // Add metrics to SELECT
    if (intent.metrics && intent.metrics.length > 0) {
        for (const metricName of intent.metrics) {
            const metric = getMetric(ontology, metricName);
            const metricObject = getObject(ontology, metric.object);

            // Add join if needed
            addJoinIfNeeded(metricObject.table, primaryObject, ontology, joinedTables, parts);

            // Add metric filter if present
            if (metric.filter) {
                parts.where.push(`(${metric.filter})`);
            }

            parts.select.push(`${metric.sql} AS "${metric.name}"`);
        }
    }

    // Add filters to WHERE
    if (intent.filters && intent.filters.length > 0) {
        for (const filter of intent.filters) {
            const whereClause = compileFilter(filter, ontology, primaryObject);
            parts.where.push(whereClause);
        }
    }

    // Add ORDER BY
    if (intent.orderBy) {
        const orderField = intent.orderBy.field;
        const direction = intent.orderBy.direction.toUpperCase();

        // Check if it's a metric name
        const isMetric = ontology.metrics.some(m => m.name.toLowerCase() === orderField.toLowerCase());
        if (isMetric) {
            parts.orderBy = `ORDER BY "${orderField}" ${direction}`;
        } else {
            const { table, column } = resolveAttributeReference(orderField, ontology, primaryObject);
            parts.orderBy = `ORDER BY ${table}.${column} ${direction}`;
        }
    }

    // Add LIMIT
    if (intent.limit) {
        parts.limit = `LIMIT ${intent.limit}`;
    }

    return assembleSQLParts(parts);
}

/**
 * Compile an object query (select specific attributes)
 */
function compileObjectQuery(intent: QueryIntent, ontology: Ontology): string {
    const parts: SQLParts = {
        select: [],
        from: '',
        joins: [],
        where: [],
        groupBy: [],
        orderBy: '',
        limit: '',
    };

    const primaryObjectName = intent.objects[0];
    const primaryObject = getObject(ontology, primaryObjectName);
    parts.from = primaryObject.table;

    const joinedTables = new Set<string>([primaryObject.table]);

    // Add selected attributes
    if (intent.attributes && intent.attributes.length > 0) {
        for (const attrRef of intent.attributes) {
            const { table, column, alias } = resolveAttributeReference(attrRef, ontology, primaryObject);
            addJoinIfNeeded(table, primaryObject, ontology, joinedTables, parts);
            parts.select.push(`${table}.${column} AS "${alias}"`);
        }
    } else {
        // Select all attributes from primary object
        for (const attr of primaryObject.attributes) {
            parts.select.push(`${primaryObject.table}.${attr.column} AS "${attr.name}"`);
        }
    }

    // Add filters
    if (intent.filters && intent.filters.length > 0) {
        for (const filter of intent.filters) {
            parts.where.push(compileFilter(filter, ontology, primaryObject));
        }
    }

    // Add ORDER BY
    if (intent.orderBy) {
        const { table, column } = resolveAttributeReference(intent.orderBy.field, ontology, primaryObject);
        parts.orderBy = `ORDER BY ${table}.${column} ${intent.orderBy.direction.toUpperCase()}`;
    }

    // Add LIMIT
    if (intent.limit) {
        parts.limit = `LIMIT ${intent.limit}`;
    } else {
        parts.limit = 'LIMIT 100'; // Default limit for object queries
    }

    return assembleSQLParts(parts);
}

/**
 * Compile an exploration query (discover data distribution)
 */
function compileExplorationQuery(intent: QueryIntent, ontology: Ontology): string {
    const primaryObjectName = intent.objects[0];
    const primaryObject = getObject(ontology, primaryObjectName);

    // Simple count query for exploration
    return `SELECT COUNT(*) AS "count" FROM ${primaryObject.table}`;
}

// =============================================================================
// Helper Functions
// =============================================================================

interface SQLParts {
    select: string[];
    from: string;
    joins: string[];
    where: string[];
    groupBy: string[];
    orderBy: string;
    limit: string;
}

function assembleSQLParts(parts: SQLParts): string {
    const lines: string[] = [];

    // SELECT
    if (parts.select.length === 0) {
        lines.push('SELECT *');
    } else {
        lines.push(`SELECT ${parts.select.join(', ')}`);
    }

    // FROM
    lines.push(`FROM ${parts.from}`);

    // JOINs
    for (const join of parts.joins) {
        lines.push(join);
    }

    // WHERE
    if (parts.where.length > 0) {
        lines.push(`WHERE ${parts.where.join(' AND ')}`);
    }

    // GROUP BY
    if (parts.groupBy.length > 0) {
        lines.push(`GROUP BY ${parts.groupBy.join(', ')}`);
    }

    // ORDER BY
    if (parts.orderBy) {
        lines.push(parts.orderBy);
    }

    // LIMIT
    if (parts.limit) {
        lines.push(parts.limit);
    }

    return lines.join('\n');
}

/**
 * Resolve an attribute reference like "Customer.name" or just "name"
 */
function resolveAttributeReference(
    ref: string,
    ontology: Ontology,
    defaultObject: OntologyObject
): { table: string; column: string; alias: string } {
    if (ref.includes('.')) {
        const [objectName, attrName] = ref.split('.');
        const obj = getObject(ontology, objectName);
        const attr = getAttribute(ontology, objectName, attrName);
        return { table: obj.table, column: attr.column, alias: attr.name };
    } else {
        // Try to find in default object first
        const attr = defaultObject.attributes.find(
            (a) => a.name.toLowerCase() === ref.toLowerCase()
        );
        if (attr) {
            return { table: defaultObject.table, column: attr.column, alias: attr.name };
        }

        // Search all objects
        for (const obj of ontology.objects) {
            const foundAttr = obj.attributes.find(
                (a) => a.name.toLowerCase() === ref.toLowerCase()
            );
            if (foundAttr) {
                return { table: obj.table, column: foundAttr.column, alias: foundAttr.name };
            }
        }

        throw new Error(`Attribute '${ref}' not found in ontology`);
    }
}

/**
 * Compile a filter condition to SQL
 */
function compileFilter(
    filter: QueryFilter,
    ontology: Ontology,
    defaultObject: OntologyObject
): string {
    const { table, column } = resolveAttributeReference(filter.attribute, ontology, defaultObject);
    const fullColumn = `${table}.${column}`;

    switch (filter.operator) {
        case '=':
        case '!=':
        case '>':
        case '<':
        case '>=':
        case '<=':
            return `${fullColumn} ${filter.operator} ${formatValue(filter.value)}`;

        case 'like':
            return `${fullColumn} ILIKE ${formatValue(`%${filter.value}%`)}`;

        case 'in':
            if (Array.isArray(filter.value)) {
                const values = filter.value.map(formatValue).join(', ');
                return `${fullColumn} IN (${values})`;
            }
            return `${fullColumn} = ${formatValue(filter.value)}`;

        case 'between':
            if (Array.isArray(filter.value) && filter.value.length === 2) {
                return `${fullColumn} BETWEEN ${formatValue(filter.value[0])} AND ${formatValue(filter.value[1])}`;
            }
            throw new Error('BETWEEN operator requires an array of 2 values');

        default:
            throw new Error(`Unknown operator: ${filter.operator}`);
    }
}

/**
 * Format a value for SQL (escape strings, etc.)
 */
function formatValue(value: string | number | boolean): string {
    if (typeof value === 'string') {
        // Escape single quotes
        const escaped = value.replace(/'/g, "''");
        return `'${escaped}'`;
    }
    if (typeof value === 'boolean') {
        return value ? 'TRUE' : 'FALSE';
    }
    return String(value);
}

/**
 * Add a JOIN clause if the table isn't already joined
 */
function addJoinIfNeeded(
    targetTable: string,
    primaryObject: OntologyObject,
    ontology: Ontology,
    joinedTables: Set<string>,
    parts: SQLParts
): void {
    if (joinedTables.has(targetTable)) {
        return;
    }

    // Find the object for this table
    const targetObject = ontology.objects.find((o) => o.table === targetTable);
    if (!targetObject) {
        return;
    }

    // Find a link between primary and target
    const link = getLink(ontology, primaryObject.name, targetObject.name);
    if (link) {
        parts.joins.push(`JOIN ${targetTable} ON ${link.joinSql}`);
        joinedTables.add(targetTable);
    } else {
        // Try to find a path through intermediate tables (one level)
        for (const otherObj of ontology.objects) {
            if (joinedTables.has(otherObj.table)) continue;

            const linkToOther = getLink(ontology, primaryObject.name, otherObj.name);
            const linkFromOther = getLink(ontology, otherObj.name, targetObject.name);

            if (linkToOther && linkFromOther) {
                if (!joinedTables.has(otherObj.table)) {
                    parts.joins.push(`JOIN ${otherObj.table} ON ${linkToOther.joinSql}`);
                    joinedTables.add(otherObj.table);
                }
                parts.joins.push(`JOIN ${targetTable} ON ${linkFromOther.joinSql}`);
                joinedTables.add(targetTable);
                break;
            }
        }
    }
}

/**
 * Get primary object from metrics if objects not specified
 */
function getMetricPrimaryObject(intent: QueryIntent, ontology: Ontology): string {
    if (intent.metrics && intent.metrics.length > 0) {
        const metric = getMetric(ontology, intent.metrics[0]);
        return metric.object;
    }
    throw new Error('Cannot determine primary object for query');
}

// =============================================================================
// Export helper for testing
// =============================================================================

export { resolveAttributeReference, compileFilter, formatValue };
