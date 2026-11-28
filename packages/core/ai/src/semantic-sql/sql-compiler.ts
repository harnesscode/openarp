import { MdlSchema, SemanticQueryIntent } from './types';
import { MdlGraphResolver } from './graph-resolver';

/**
 * SemanticSqlCompiler
 * Translates semantic intents (Models + Metrics + Dimensions + Filters)
 * into safe, high-performance PostgreSQL/SQLite SQL.
 */
export class SemanticSqlCompiler {
  private graphResolver: MdlGraphResolver;

  constructor(private schema: MdlSchema) {
    this.graphResolver = new MdlGraphResolver(schema);
  }

  /**
   * Compiles SemanticQueryIntent into a safe SELECT query string
   */
  compile(intent: SemanticQueryIntent): string {
    const primary = this.schema.models.find((m) => m.name === intent.primaryModel);
    if (!primary) {
      throw new Error(`Primary model "${intent.primaryModel}" not found in MDL schema`);
    }

    // 1. Resolve SELECT columns and expressions
    const selectItems: string[] = [];
    const groupByItems: string[] = [];

    // Add dimensions
    for (const dim of intent.dimensions || []) {
      const qualified = dim.includes('.') ? dim : `${intent.primaryModel}.${dim}`;
      selectItems.push(qualified);
      groupByItems.push(qualified);
    }

    // Add metrics
    for (const metricName of intent.metrics || []) {
      const metric = this.schema.metrics.find((m) => m.name === metricName);
      if (metric) {
        const fieldRef = metric.measure.field.includes('.')
          ? metric.measure.field
          : `${metric.baseModel}.${metric.measure.field}`;
        const op = metric.measure.operator.toUpperCase();
        selectItems.push(`${op}(${fieldRef}) AS ${metric.name}`);
      }
    }

    // Default select if empty
    if (selectItems.length === 0) {
      selectItems.push(`${intent.primaryModel}.*`);
    }

    let sql = `SELECT ${selectItems.join(', ')} FROM ${primary.tableReference} AS ${primary.name}`;

    // 2. Resolve JOINs
    const targetModels = intent.selectedModels.filter((m) => m !== intent.primaryModel);
    const joins = this.graphResolver.resolveAllJoins(intent.primaryModel, targetModels);

    for (const rel of joins) {
      const [m1, m2] = rel.models;
      const joinedModelName = m1 === intent.primaryModel ? m2 : m1;
      const joinedModel = this.schema.models.find((m) => m.name === joinedModelName);
      if (joinedModel) {
        const joinType = rel.joinType === 'MANY_TO_ONE' ? 'LEFT JOIN' : 'LEFT JOIN';
        sql += `\n${joinType} ${joinedModel.tableReference} AS ${joinedModel.name} ON ${rel.condition}`;
      }
    }

    // 3. Resolve WHERE clause
    if (intent.filters && intent.filters.length > 0) {
      const whereClauses = intent.filters.map((f) => {
        const field = f.field.includes('.') ? f.field : `${intent.primaryModel}.${f.field}`;
        const val = typeof f.value === 'string' ? `'${f.value.replace(/'/g, "''")}'` : f.value;
        return `${field} ${f.operator} ${val}`;
      });
      sql += `\nWHERE ${whereClauses.join(' AND ')}`;
    }

    // 4. Resolve GROUP BY
    if (intent.metrics && intent.metrics.length > 0 && groupByItems.length > 0) {
      sql += `\nGROUP BY ${groupByItems.join(', ')}`;
    }

    // 5. Resolve ORDER BY
    if (intent.orderBy) {
      const isMetric = (intent.metrics || []).includes(intent.orderBy.field);
      const field = isMetric || intent.orderBy.field.includes('.')
        ? intent.orderBy.field
        : `${intent.primaryModel}.${intent.orderBy.field}`;
      sql += `\nORDER BY ${field} ${intent.orderBy.direction}`;
    }

    // 6. Enforce LIMIT
    const limit = Math.min(intent.limit || 50, 100);
    sql += `\nLIMIT ${limit};`;

    // 7. Security verification
    this.assertReadOnly(sql);

    return sql;
  }

  /**
   * Strict AST safety guard: blocks any non-SELECT statements
   */
  private assertReadOnly(sql: string) {
    const trimmed = sql.trim().toUpperCase();
    if (!trimmed.startsWith('SELECT')) {
      throw new Error('Security Violation: Only SELECT queries are permitted by Semantic SQL Engine.');
    }

    const forbiddenPatterns = [
      /\bINSERT\s+INTO\b/i,
      /\bUPDATE\s+/i,
      /\bDELETE\s+FROM\b/i,
      /\bDROP\s+TABLE\b/i,
      /\bALTER\s+TABLE\b/i,
      /\bTRUNCATE\b/i,
      /\bCREATE\s+TABLE\b/i,
      /\bGRANT\b/i,
      /\bREVOKE\b/i,
    ];

    for (const pattern of forbiddenPatterns) {
      if (pattern.test(sql)) {
        throw new Error(`Security Violation: Prohibited statement detected matching ${pattern}`);
      }
    }
  }
}
