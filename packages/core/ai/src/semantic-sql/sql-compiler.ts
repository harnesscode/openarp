import { MdlModel, MdlSchema, SemanticCompileOptions, SemanticQueryIntent } from './types';
import { MdlGraphResolver } from './graph-resolver';

const IDENTIFIER_REGEX = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

const ALLOWED_FILTER_OPERATORS: ReadonlySet<string> = new Set([
  '=',
  '!=',
  '<>',
  '<',
  '<=',
  '>',
  '>=',
  'LIKE',
  'ILIKE',
  'IN',
  'NOT IN',
  'IS NULL',
  'IS NOT NULL',
]);

const ALLOWED_METRIC_OPERATORS: ReadonlySet<string> = new Set([
  'SUM',
  'AVG',
  'COUNT',
  'MIN',
  'MAX',
]);

interface ResolvedColumn {
  modelName: string;
  columnName: string;
  qualified: string;
}

/**
 * SemanticSqlCompiler
 * Translates semantic intents (Models + Metrics + Dimensions + Filters)
 * into safe, high-performance PostgreSQL/SQLite SQL with strict MDL identifier
 * whitelisting, operator validation, and ABAC row/column enforcement.
 */
export class SemanticSqlCompiler {
  private graphResolver: MdlGraphResolver;

  constructor(private schema: MdlSchema) {
    this.graphResolver = new MdlGraphResolver(schema);
  }

  /**
   * Validates that an identifier matches `[a-zA-Z_][a-zA-Z0-9_]*`.
   */
  validateIdentifier(identifier: string, label = 'identifier'): string {
    if (typeof identifier !== 'string' || !IDENTIFIER_REGEX.test(identifier)) {
      throw new Error(`Security Violation: Invalid SQL ${label} "${String(identifier)}".`);
    }
    return identifier;
  }

  /**
   * Validates a table reference (`table` or `schema.table`).
   */
  private validateTableReference(tableRef: string): string {
    if (typeof tableRef !== 'string' || tableRef.length === 0) {
      throw new Error(`Security Violation: Invalid table reference "${String(tableRef)}".`);
    }
    const parts = tableRef.split('.');
    if (parts.length > 2 || !parts.every((p) => IDENTIFIER_REGEX.test(p))) {
      throw new Error(`Security Violation: Invalid table reference "${tableRef}".`);
    }
    return tableRef;
  }

  /**
   * Resolves and validates a column reference against the MDL schema.
   */
  resolveColumn(field: string, defaultModel: string): ResolvedColumn {
    if (typeof field !== 'string' || field.trim().length === 0) {
      throw new Error(`Security Violation: Empty or invalid column reference.`);
    }

    const parts = field.split('.');
    let modelName: string;
    let columnName: string;

    if (parts.length === 1) {
      modelName = defaultModel;
      columnName = parts[0];
    } else if (parts.length === 2) {
      [modelName, columnName] = parts;
    } else {
      throw new Error(`Security Violation: Malformed column reference "${field}".`);
    }

    this.validateIdentifier(modelName, 'model name');
    this.validateIdentifier(columnName, 'column name');

    const model = this.findModel(modelName);
    if (!model) {
      throw new Error(`Security Violation: Model "${modelName}" not found in MDL schema.`);
    }

    const columnExists = model.columns.some((c) => c.name === columnName);
    if (!columnExists) {
      throw new Error(
        `Security Violation: Column "${columnName}" does not exist on model "${modelName}".`,
      );
    }

    return {
      modelName,
      columnName,
      qualified: `${modelName}.${columnName}`,
    };
  }

  private findModel(modelName: string): MdlModel | undefined {
    return this.schema.models.find((m) => m.name === modelName);
  }

  private isColumnMasked(
    modelName: string,
    columnName: string,
    maskedSet: Set<string>,
  ): boolean {
    if (maskedSet.size === 0) return false;
    return (
      maskedSet.has(columnName.toLowerCase()) ||
      maskedSet.has(`${modelName}.${columnName}`.toLowerCase())
    );
  }

  private formatScalarValue(value: any): string {
    if (typeof value === 'string') {
      if (value.includes('\0')) {
        throw new Error('Security Violation: Null byte is not permitted in SQL string literal.');
      }
      return `'${value.replace(/'/g, "''")}'`;
    }
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) {
        throw new Error(`Security Violation: Invalid numeric filter value "${value}".`);
      }
      return String(value);
    }
    if (typeof value === 'boolean') {
      return value ? 'TRUE' : 'FALSE';
    }
    throw new Error(
      'Security Violation: Filter value must be a primitive string, finite number, or boolean.',
    );
  }

  private compileFilterClause(
    filter: { field: string; operator: string; value?: any },
    defaultModel: string,
    referencedModels: Set<string>,
  ): string {
    const col = this.resolveColumn(filter.field, defaultModel);
    referencedModels.add(col.modelName);

    const op = String(filter.operator ?? '').trim().toUpperCase();
    if (!ALLOWED_FILTER_OPERATORS.has(op)) {
      throw new Error(`Security Violation: Disallowed filter operator "${filter.operator}".`);
    }

    if (op === 'IS NULL' || op === 'IS NOT NULL') {
      return `${col.qualified} ${op}`;
    }

    if (op === 'IN' || op === 'NOT IN') {
      if (!Array.isArray(filter.value) || filter.value.length === 0) {
        throw new Error(
          `Security Violation: Operator "${op}" requires a non-empty array of primitive values.`,
        );
      }
      const formattedItems = filter.value.map((item) => this.formatScalarValue(item));
      return `${col.qualified} ${op} (${formattedItems.join(', ')})`;
    }

    const formattedValue = this.formatScalarValue(filter.value);
    return `${col.qualified} ${op} ${formattedValue}`;
  }

  /**
   * Compiles SemanticQueryIntent into a safe SELECT query string with optional ABAC enforcement.
   */
  compile(intent: SemanticQueryIntent, options?: SemanticCompileOptions): string {
    this.validateIdentifier(intent.primaryModel, 'primaryModel');
    const primary = this.findModel(intent.primaryModel);
    if (!primary) {
      throw new Error(`Security Violation: Primary model "${intent.primaryModel}" not found in MDL schema.`);
    }
    this.validateIdentifier(primary.name, 'model name');
    this.validateTableReference(primary.tableReference);

    const referencedModels = new Set<string>([primary.name]);
    for (const modelName of intent.selectedModels || []) {
      this.validateIdentifier(modelName, 'selectedModel');
      const m = this.findModel(modelName);
      if (!m) {
        throw new Error(`Security Violation: Selected model "${modelName}" not found in MDL schema.`);
      }
      referencedModels.add(m.name);
    }

    const maskedSet = new Set(
      (options?.maskedFields || [])
        .map((f) => String(f).trim().toLowerCase())
        .filter(Boolean),
    );

    // 1. Resolve SELECT columns and expressions
    const selectItems: string[] = [];
    const groupByItems: string[] = [];
    const selectedMetricNames = new Set<string>();

    // Add dimensions
    for (const dim of intent.dimensions || []) {
      const col = this.resolveColumn(dim, primary.name);
      referencedModels.add(col.modelName);
      if (this.isColumnMasked(col.modelName, col.columnName, maskedSet)) {
        selectItems.push(`'***' AS ${col.columnName}`);
      } else {
        selectItems.push(col.qualified);
        groupByItems.push(col.qualified);
      }
    }

    // Add metrics
    for (const metricName of intent.metrics || []) {
      this.validateIdentifier(metricName, 'metric name');
      const metric = this.schema.metrics.find((m) => m.name === metricName);
      if (!metric) {
        throw new Error(`Security Violation: Metric "${metricName}" not found in MDL schema.`);
      }
      this.validateIdentifier(metric.name, 'metric alias');
      const fieldCol = this.resolveColumn(metric.measure.field, metric.baseModel);
      referencedModels.add(fieldCol.modelName);

      const op = String(metric.measure.operator).trim().toUpperCase();
      if (!ALLOWED_METRIC_OPERATORS.has(op)) {
        throw new Error(`Security Violation: Disallowed metric operator "${metric.measure.operator}".`);
      }

      selectedMetricNames.add(metric.name);
      if (maskedSet.has(metric.name.toLowerCase())) {
        selectItems.push(`'***' AS ${metric.name}`);
      } else {
        selectItems.push(`${op}(${fieldCol.qualified}) AS ${metric.name}`);
      }
    }

    // Default select if empty: expand columns safely if maskedFields is active
    if (selectItems.length === 0) {
      if (maskedSet.size === 0) {
        selectItems.push(`${primary.name}.*`);
      } else {
        for (const col of primary.columns) {
          this.validateIdentifier(col.name, 'column name');
          if (this.isColumnMasked(primary.name, col.name, maskedSet)) {
            selectItems.push(`'***' AS ${col.name}`);
          } else {
            selectItems.push(`${primary.name}.${col.name}`);
          }
        }
      }
    }

    let sql = `SELECT ${selectItems.join(', ')} FROM ${primary.tableReference} AS ${primary.name}`;

    // 2. Resolve WHERE clauses (user filters + mandatory ABAC scopeFilters)
    const whereClauses: string[] = [];
    for (const f of intent.filters || []) {
      whereClauses.push(this.compileFilterClause(f, primary.name, referencedModels));
    }
    for (const sf of options?.scopeFilters || []) {
      whereClauses.push(this.compileFilterClause(sf, primary.name, referencedModels));
    }

    // 3. Validate ORDER BY before finalizing JOINs
    let orderByClause = '';
    if (intent.orderBy) {
      const direction = String(intent.orderBy.direction || '').trim().toUpperCase();
      if (direction !== 'ASC' && direction !== 'DESC') {
        throw new Error(`Security Violation: Invalid ORDER BY direction "${intent.orderBy.direction}".`);
      }

      const rawOrderField = intent.orderBy.field;
      if (!rawOrderField.includes('.') && selectedMetricNames.has(rawOrderField)) {
        this.validateIdentifier(rawOrderField, 'orderBy metric');
        orderByClause = `\nORDER BY ${rawOrderField} ${direction}`;
      } else {
        const orderCol = this.resolveColumn(rawOrderField, primary.name);
        referencedModels.add(orderCol.modelName);
        if (this.isColumnMasked(orderCol.modelName, orderCol.columnName, maskedSet)) {
          throw new Error(
            `Security Violation: Cannot ORDER BY masked field "${orderCol.qualified}".`,
          );
        }
        orderByClause = `\nORDER BY ${orderCol.qualified} ${direction}`;
      }
    }

    // 4. Resolve JOINs for all referenced non-primary models
    const targetModels = Array.from(referencedModels).filter((m) => m !== primary.name);
    const joins = this.graphResolver.resolveAllJoins(primary.name, targetModels);

    for (const rel of joins) {
      const [m1, m2] = rel.models;
      const joinedModelName = m1 === primary.name ? m2 : m1;
      const joinedModel = this.findModel(joinedModelName);
      if (joinedModel) {
        this.validateIdentifier(joinedModel.name, 'joined model');
        this.validateTableReference(joinedModel.tableReference);
        sql += `\nLEFT JOIN ${joinedModel.tableReference} AS ${joinedModel.name} ON ${rel.condition}`;
      }
    }

    if (whereClauses.length > 0) {
      sql += `\nWHERE ${whereClauses.join(' AND ')}`;
    }

    // 5. Resolve GROUP BY
    if (intent.metrics && intent.metrics.length > 0 && groupByItems.length > 0) {
      sql += `\nGROUP BY ${groupByItems.join(', ')}`;
    }

    if (orderByClause) {
      sql += orderByClause;
    }

    // 6. Enforce LIMIT
    const rawLimit = intent.limit ?? 50;
    if (typeof rawLimit !== 'number' || !Number.isFinite(rawLimit) || rawLimit <= 0) {
      throw new Error(`Security Violation: Invalid LIMIT value "${intent.limit}".`);
    }
    const limit = Math.min(Math.floor(rawLimit), 100);
    sql += `\nLIMIT ${limit};`;

    // 7. Security verification
    this.assertReadOnly(sql);

    return sql;
  }

  /**
   * Strict AST safety guard: blocks any non-SELECT statements, multi-statements, or SQL comments.
   */
  private assertReadOnly(sql: string) {
    const trimmed = sql.trim().toUpperCase();
    if (!trimmed.startsWith('SELECT')) {
      throw new Error('Security Violation: Only SELECT queries are permitted by Semantic SQL Engine.');
    }

    // Strip single-quoted string literals before checking structural SQL keywords
    const unquoted = sql.replace(/'(?:''|[^'])*'/g, "''");

    if (/;(?!\s*$)/.test(unquoted)) {
      throw new Error('Security Violation: Multi-statement SQL queries are prohibited.');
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
      /\bUNION\b/i,
      /--/,
      /\/\*/,
    ];

    for (const pattern of forbiddenPatterns) {
      if (pattern.test(unquoted)) {
        throw new Error(`Security Violation: Prohibited statement detected matching ${pattern}`);
      }
    }
  }
}
