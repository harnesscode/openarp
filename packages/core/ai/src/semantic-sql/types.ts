/**
 * WrenAI-compatible Modeling Definition Language (MDL) and Semantic SQL Engine Types
 * Pure TypeScript implementation for OpenARP
 */

export interface MdlColumn {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'json';
  description: string;
  isPrimaryKey?: boolean;
  isCalculated?: boolean;
  expression?: string; // e.g. "unit_price * quantity * (1 - discount)"
  synonyms?: string[]; // e.g. ["客单价", "实付金额"]
}

export interface MdlRelationship {
  name: string;
  models: [string, string]; // e.g. ["orders", "customers"]
  joinType: 'MANY_TO_ONE' | 'ONE_TO_MANY' | 'ONE_TO_ONE';
  condition: string; // e.g. "orders.customer_id = customers.id"
  description?: string;
}

export interface MdlMetric {
  name: string; // e.g. "total_revenue"
  baseModel: string; // e.g. "orders"
  description: string; // e.g. "Total revenue from completed orders"
  measure: {
    name: string;
    operator: 'sum' | 'avg' | 'count' | 'min' | 'max';
    field: string;
  };
  dimensions: string[]; // e.g. ["region", "status", "created_at"]
}

export interface MdlModel {
  name: string; // e.g. "orders"
  tableReference: string; // e.g. "orders"
  description: string; // e.g. "Customer purchase orders and fulfillment records"
  primaryKey: string;
  columns: MdlColumn[];
}

export interface MdlSchema {
  version: string;
  models: MdlModel[];
  relationships: MdlRelationship[];
  metrics: MdlMetric[];
}

export type SqlFilterOperator =
  | '='
  | '!='
  | '<>'
  | '<'
  | '<='
  | '>'
  | '>='
  | 'LIKE'
  | 'ILIKE'
  | 'IN'
  | 'NOT IN'
  | 'IS NULL'
  | 'IS NOT NULL';

export interface SemanticFilter {
  field: string;
  operator: SqlFilterOperator;
  value?: any;
}

export interface SemanticCompileOptions {
  /** Mandatory ABAC row-level filters injected into WHERE */
  scopeFilters?: Array<{ field: string; operator: string; value: any }>;
  /** ABAC column-level fields masked as '***' in SELECT */
  maskedFields?: string[];
}

export interface SemanticQueryIntent {
  primaryModel: string;
  selectedModels: string[];
  metrics: string[];
  dimensions: string[];
  filters?: SemanticFilter[];
  orderBy?: {
    field: string;
    direction: 'ASC' | 'DESC';
  };
  limit?: number;
}

export interface SemanticQueryResult {
  sql: string;
  rows: Record<string, any>[];
  columns: string[];
  summary: string;
  explanation: string;
  selfCorrected?: boolean;
  executionTimeMs: number;
}

export interface SemanticCrudIntent {
  action: 'create' | 'update' | 'delete' | 'query';
  model: string;
  values?: Record<string, any>;
  filter?: Record<string, any>;
  dryRun?: boolean;
}

export interface SemanticCrudResult {
  action: 'create' | 'update' | 'delete' | 'query';
  model: string;
  affectedCount: number;
  previewData?: Record<string, any>[];
  sql?: string;
  executed: boolean;
  message: string;
  requiresConfirmation?: boolean;
}

export type SemanticAskResponse =
  | ({ resultType: 'query' } & SemanticQueryResult)
  | ({ resultType: 'crud' } & SemanticCrudResult);
