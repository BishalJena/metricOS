// MetricOS - Ontology Type Definitions
// Semantic layer for mapping business concepts to database tables

import { z } from 'zod';

// =============================================================================
// Core Ontology Types
// =============================================================================

/**
 * Attribute - A column in a database table with business context
 */
export interface OntologyAttribute {
  /** Business name (e.g., "Customer Email") */
  name: string;
  /** Database column name (e.g., "email_address") */
  column: string;
  /** Data type */
  type: 'string' | 'number' | 'date' | 'boolean';
  /** Human-readable description */
  description: string;
  /** Whether this attribute can be used for filtering */
  filterable?: boolean;
  /** Whether this attribute can be used for grouping */
  groupable?: boolean;
}

/**
 * Object - A business entity mapped to a database table
 */
export interface OntologyObject {
  /** Business name (e.g., "Customer", "Order") */
  name: string;
  /** Database table name (e.g., "customers", "orders") */
  table: string;
  /** Human-readable description */
  description: string;
  /** Primary key column (default: "id") */
  primaryKey?: string;
  /** Attributes (columns) of this object */
  attributes: OntologyAttribute[];
}

/**
 * Metric - A pre-defined calculation/aggregation
 */
export interface OntologyMetric {
  /** Business name (e.g., "Total Revenue", "Average Order Value") */
  name: string;
  /** Human-readable description */
  description: string;
  /** Which object this metric belongs to */
  object: string;
  /** SQL expression for the metric (e.g., "SUM(orders.total_amount)") */
  sql: string;
  /** Aggregation type */
  aggregation: 'sum' | 'avg' | 'count' | 'min' | 'max' | 'custom';
  /** Optional WHERE clause filter (e.g., "status = 'completed'") */
  filter?: string;
  /** Format hint for display */
  format?: 'number' | 'currency' | 'percentage';
}

/**
 * Link - A relationship between two objects (for JOINs)
 */
export interface OntologyLink {
  /** Descriptive name (e.g., "Customer Orders") */
  name: string;
  /** Source object name */
  from: string;
  /** Target object name */
  to: string;
  /** Relationship cardinality */
  type: 'one-to-one' | 'one-to-many' | 'many-to-one' | 'many-to-many';
  /** SQL JOIN condition (e.g., "customers.id = orders.customer_id") */
  joinSql: string;
  /** For many-to-many: intermediate table name */
  joinTable?: string;
}

/**
 * Ontology - The complete semantic layer definition
 */
export interface Ontology {
  /** Ontology name (e.g., "E-Commerce Store") */
  name: string;
  /** Version string */
  version: string;
  /** Optional description */
  description?: string;
  /** All business objects */
  objects: OntologyObject[];
  /** All pre-defined metrics */
  metrics: OntologyMetric[];
  /** All relationships between objects */
  links: OntologyLink[];
}

// =============================================================================
// Intent Types (from LLM extraction)
// =============================================================================

/**
 * Filter - A condition to apply to the query
 */
export interface QueryFilter {
  /** Attribute name or path (e.g., "date", "Customer.name") */
  attribute: string;
  /** Comparison operator */
  operator: '=' | '!=' | '>' | '<' | '>=' | '<=' | 'like' | 'in' | 'between';
  /** Filter value(s) */
  value: string | number | boolean | (string | number)[];
}

/**
 * Sort - Ordering specification
 */
export interface QuerySort {
  /** Field to sort by (attribute or metric name) */
  field: string;
  /** Sort direction */
  direction: 'asc' | 'desc';
}

/**
 * Intent - The structured representation of user's query intent
 * Extracted by LLM from natural language
 */
export interface QueryIntent {
  /** Type of query */
  type: 'metric_query' | 'object_query' | 'exploration' | 'clarification' | 'report_generation';
  /** Objects involved in the query */
  objects: string[];
  /** Metrics to calculate (for metric_query) */
  metrics?: string[];
  /** Specific attributes to select (for object_query) */
  attributes?: string[];
  /** Filter conditions */
  filters?: QueryFilter[];
  /** Group by attributes */
  groupBy?: string[];
  /** Sort specification */
  orderBy?: QuerySort;
  /** Result limit */
  limit?: number;
  /** Original user question (for context) */
  originalQuestion?: string;
  /** If type is 'clarification', what needs clarifying */
  clarificationNeeded?: string;
}

// =============================================================================
// Zod Schemas for Runtime Validation
// =============================================================================

export const AttributeSchema = z.object({
  name: z.string(),
  column: z.string(),
  type: z.enum(['string', 'number', 'date', 'boolean']),
  description: z.string(),
  filterable: z.boolean().optional(),
  groupable: z.boolean().optional(),
});

export const ObjectSchema = z.object({
  name: z.string(),
  table: z.string(),
  description: z.string(),
  primaryKey: z.string().optional(),
  attributes: z.array(AttributeSchema),
});

export const MetricSchema = z.object({
  name: z.string(),
  description: z.string(),
  object: z.string(),
  sql: z.string(),
  aggregation: z.enum(['sum', 'avg', 'count', 'min', 'max', 'custom']),
  filter: z.string().optional(),
  format: z.enum(['number', 'currency', 'percentage']).optional(),
});

export const LinkSchema = z.object({
  name: z.string(),
  from: z.string(),
  to: z.string(),
  type: z.enum(['one-to-one', 'one-to-many', 'many-to-one', 'many-to-many']),
  joinSql: z.string(),
  joinTable: z.string().optional(),
});

export const OntologySchema = z.object({
  name: z.string(),
  version: z.string(),
  description: z.string().optional(),
  objects: z.array(ObjectSchema),
  metrics: z.array(MetricSchema),
  links: z.array(LinkSchema),
});

export const QueryFilterSchema = z.object({
  attribute: z.string(),
  operator: z.enum(['=', '!=', '>', '<', '>=', '<=', 'like', 'in', 'between']),
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number()]))]),
});

export const QuerySortSchema = z.object({
  field: z.string(),
  direction: z.enum(['asc', 'desc']),
});

export const QueryIntentSchema = z.object({
  type: z.enum(['metric_query', 'object_query', 'exploration', 'clarification', 'report_generation']),
  objects: z.array(z.string()),
  metrics: z.array(z.string()).optional(),
  attributes: z.array(z.string()).optional(),
  filters: z.array(QueryFilterSchema).optional(),
  groupBy: z.array(z.string()).optional(),
  orderBy: QuerySortSchema.nullable().optional(),  // Accept null from LLM
  limit: z.number().nullable().optional(),  // Accept null from LLM
  originalQuestion: z.string().optional(),
  clarificationNeeded: z.string().optional(),
});

// =============================================================================
// Type Exports
// =============================================================================

export type OntologyAttributeType = z.infer<typeof AttributeSchema>;
export type OntologyObjectType = z.infer<typeof ObjectSchema>;
export type OntologyMetricType = z.infer<typeof MetricSchema>;
export type OntologyLinkType = z.infer<typeof LinkSchema>;
export type OntologyType = z.infer<typeof OntologySchema>;
export type QueryIntentType = z.infer<typeof QueryIntentSchema>;
