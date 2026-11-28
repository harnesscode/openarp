import {
  MdlSchema,
  SemanticCompileOptions,
  SemanticQueryIntent,
  SemanticQueryResult,
  SemanticCrudIntent,
  SemanticCrudResult,
  SemanticAskResponse,
} from './types';
import { SemanticSqlCompiler } from './sql-compiler';
import { SemanticRagService } from './rag-service';
import { LLMManager } from '../llm/manager';

export interface DatabaseExecutor {
  query(sql: string): Promise<any[]>;
  execute(sql: string): Promise<number>;
}

/**
 * SemanticAskPipeline
 * Full-cycle pure TypeScript text-to-SQL and CRUD orchestration pipeline,
 * porting WrenAI's two-stage semantic planning, safe compilation, and self-correction loop.
 */
export class SemanticAskPipeline {
  private compiler: SemanticSqlCompiler;
  private ragService: SemanticRagService;

  constructor(
    private schema: MdlSchema,
    private llm: LLMManager,
    private dbExecutor: DatabaseExecutor
  ) {
    this.compiler = new SemanticSqlCompiler(schema);
    this.ragService = new SemanticRagService(schema);
  }

  updateSchema(schema: MdlSchema) {
    this.schema = schema;
    this.compiler = new SemanticSqlCompiler(schema);
    this.ragService.updateSchema(schema);
  }

  /**
   * Natural Language Query to Safe SQL Execution with Self-Correction Loop
   * and optional ABAC row-level / column-level enforcement.
   */
  async ask(userPrompt: string, options?: SemanticCompileOptions): Promise<SemanticQueryResult> {
    const startTime = Date.now();

    // 1. Semantic RAG context extraction
    const { matchedModels, suggestedMetrics, compactPromptContext } = this.ragService.retrieveRelevantContext(userPrompt);

    // 2. Stage 1: Generate Semantic Query Intent via LLM
    let intent = await this.generateIntent(userPrompt, compactPromptContext, matchedModels.map((m) => m.name), suggestedMetrics);

    // 3. Stage 2: Compile to SQL (with optional ABAC scopeFilters & maskedFields)
    let sql = this.compiler.compile(intent, options);
    let rows: any[] = [];
    let selfCorrected = false;

    // 4. Execution & Self-Correction Loop (Up to 2 retries)
    const maxRetries = 2;
    let lastError: any = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        rows = await this.dbExecutor.query(sql);
        break; // Success!
      } catch (err: any) {
        lastError = err;
        selfCorrected = true;
        if (attempt < maxRetries) {
          // Attempt self-correction by asking LLM to refine the intent given the SQL error
          intent = await this.correctIntent(userPrompt, sql, err.message, compactPromptContext);
          sql = this.compiler.compile(intent, options);
        } else {
          throw new Error(`SQL Execution failed after ${maxRetries} self-correction attempts: ${lastError?.message}`);
        }
      }
    }

    // Defense-in-depth column masking on returned rows
    if (options?.maskedFields && options.maskedFields.length > 0 && rows.length > 0) {
      const maskedSet = new Set(options.maskedFields.map((f) => f.trim().toLowerCase()));
      rows = rows.map((row) => {
        const maskedRow: Record<string, any> = {};
        for (const [k, v] of Object.entries(row)) {
          const colShort = k.includes('.') ? k.split('.').pop()! : k;
          if (maskedSet.has(k.toLowerCase()) || maskedSet.has(colShort.toLowerCase())) {
            maskedRow[k] = '***';
          } else {
            maskedRow[k] = v;
          }
        }
        return maskedRow;
      });
    }

    const executionTimeMs = Date.now() - startTime;

    // 5. Extract column headers
    const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

    // 6. Generate natural language summary
    const summary = rows.length > 0
      ? `Successfully retrieved ${rows.length} records matching your query.`
      : 'Query executed successfully with 0 matching records.';

    const explanation = `Analyzed model "${intent.primaryModel}" with ${intent.metrics.length} metrics and ${intent.dimensions.length} dimensions.`;

    return {
      sql,
      rows,
      columns,
      summary,
      explanation,
      selfCorrected,
      executionTimeMs,
    };
  }

  /**
   * Stage 1: LLM-driven Intent Planning
   */
  private async generateIntent(
    prompt: string,
    context: string,
    availableModels: string[],
    availableMetrics: string[]
  ): Promise<SemanticQueryIntent> {
    const systemPrompt = `You are an expert Data Analyst AI using the WrenAI Modeling Definition Language (MDL).
Your task is to analyze the user's natural language question and extract a clean JSON query intent.

${context}

Rules:
1. Select one "primaryModel" from: ${JSON.stringify(availableModels)}.
2. Select "metrics" only from available metrics: ${JSON.stringify(availableMetrics)}.
3. Select "dimensions" only from columns of the selected models.
4. If the user asks for specific conditions (e.g. status='shipped', amount > 500), create simple filters.
5. Return ONLY a valid JSON object matching this schema:
{
  "primaryModel": string,
  "selectedModels": string[],
  "metrics": string[],
  "dimensions": string[],
  "filters": [{"field": string, "operator": "="|"!="|">"|">="|"<"|"<="|"LIKE"|"IN", "value": any}],
  "limit": number
}`;

    const response = await this.llm.chat(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
      { temperature: 0.1 }
    );

    try {
      const cleaned = response.content.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      return {
        primaryModel: parsed.primaryModel || availableModels[0] || 'orders',
        selectedModels: parsed.selectedModels || [parsed.primaryModel || availableModels[0] || 'orders'],
        metrics: parsed.metrics || [],
        dimensions: parsed.dimensions || [],
        filters: parsed.filters || [],
        limit: parsed.limit || 50,
      };
    } catch {
      // Fallback intent if JSON parsing fails
      return {
        primaryModel: availableModels[0] || 'orders',
        selectedModels: availableModels,
        metrics: availableMetrics.slice(0, 1),
        dimensions: [],
        filters: [],
        limit: 50,
      };
    }
  }

  /**
   * Self-Correction refinement
   */
  private async correctIntent(
    userPrompt: string,
    failingSql: string,
    errorMessage: string,
    context: string
  ): Promise<SemanticQueryIntent> {
    const systemPrompt = `The previous query generated an error. Please fix the query intent to resolve the SQL error.
Context:
${context}

Failing SQL:
${failingSql}

Error:
${errorMessage}

Return ONLY the corrected JSON object.`;

    const response = await this.llm.chat(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      { temperature: 0.1 }
    );

    try {
      const cleaned = response.content.replace(/```json/g, '').replace(/```/g, '').trim();
      return JSON.parse(cleaned);
    } catch {
      throw new Error(`Self-correction failed to produce valid JSON: ${errorMessage}`);
    }
  }

  /**
   * Determine whether a user prompt represents a data mutation (CRUD) vs read-only analytical query
   */
  isCrudIntent(prompt: string): boolean {
    const crudPattern = /(新增|创建|新建|添加|录入|插入|修改|更新|变更|删除|移除|废弃|add|create|insert|update|modify|delete|remove)\s*([^\s]+)?/i;
    // Don't treat "统计创建时间" or "新增趋势" as CRUD
    if (/(统计|汇总|分析|趋势|平均|查询|查一下|列表|占比|明细).*(新增|创建)/.test(prompt)) {
      return false;
    }
    return crudPattern.test(prompt);
  }

  /**
   * Extract structured CRUD intent from natural language using LLM with heuristic fallback
   */
  async parseNaturalLanguageCrud(prompt: string): Promise<SemanticCrudIntent> {
    const availableModels = this.schema.models.map((m) => m.name);
    const systemPrompt = `You are a Database Operations AI assistant. Extract the structured CRUD operation from the user's request.
Available models: ${JSON.stringify(availableModels)}

Rules:
1. "action" must be one of: "create", "update", "delete".
2. "model" must match one of the available models, or pick the most relevant one based on context.
3. "values" should be key-value pairs of fields to insert or update.
4. "filter" should be key-value pairs used to identify records to update or delete.
5. Return ONLY a valid JSON object:
{
  "action": "create"|"update"|"delete",
  "model": string,
  "values": { [field: string]: any },
  "filter": { [field: string]: any }
}`;

    try {
      const response = await this.llm.chat(
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        { temperature: 0.1 }
      );
      const cleaned = response.content.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      return {
        action: parsed.action || 'create',
        model: parsed.model || availableModels[0] || 'customers',
        values: parsed.values || {},
        filter: parsed.filter || {},
        dryRun: true,
      };
    } catch {
      // Fast heuristic fallback
      let action: 'create' | 'update' | 'delete' = 'create';
      if (/删除|移除|delete|remove/i.test(prompt)) action = 'delete';
      else if (/修改|更新|update|modify/i.test(prompt)) action = 'update';

      // Pick model from prompt
      let matchedModel = availableModels[0] || 'customers';
      for (const m of this.schema.models) {
        if (prompt.includes(m.name) || prompt.includes(m.description)) {
          matchedModel = m.name;
          break;
        }
      }

      return {
        action,
        model: matchedModel,
        values: {},
        filter: {},
        dryRun: true,
      };
    }
  }

  /**
   * Unified Entrypoint: Automatically detects Query vs CRUD,
   * compiles safe SQL or prepares CRUD dry-run previews.
   */
  async askOrMutate(
    userPrompt: string,
    options?: { dryRun?: boolean; compileOptions?: SemanticCompileOptions }
  ): Promise<SemanticAskResponse> {
    if (this.isCrudIntent(userPrompt)) {
      const crudIntent = await this.parseNaturalLanguageCrud(userPrompt);
      crudIntent.dryRun = options?.dryRun ?? true;
      const crudResult = await this.handleCrud(crudIntent);
      return {
        resultType: 'crud',
        ...crudResult,
      };
    }

    const queryResult = await this.ask(userPrompt, options?.compileOptions);
    return {
      resultType: 'query',
      ...queryResult,
    };
  }

  /**
   * Natural Language CRUD (Create, Update, Delete) with dry-run support & SQL generation
   */
  async handleCrud(intent: SemanticCrudIntent): Promise<SemanticCrudResult> {
    const model = this.schema.models.find((m) => m.name === intent.model);
    if (!model) {
      throw new Error(`Model "${intent.model}" not found in MDL schema`);
    }

    if (intent.action === 'create') {
      const keys = Object.keys(intent.values || {});
      const vals = Object.values(intent.values || {}).map((v) =>
        typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : v
      );
      const sql = keys.length > 0
        ? `INSERT INTO ${model.tableReference} (${keys.join(', ')}) VALUES (${vals.join(', ')});`
        : `-- INSERT INTO ${model.tableReference} (no values supplied)`;

      if (intent.dryRun) {
        return {
          action: 'create',
          model: intent.model,
          affectedCount: 1,
          previewData: [intent.values || {}],
          sql,
          executed: false,
          message: `Preview: Ready to insert 1 record into "${intent.model}".`,
          requiresConfirmation: true,
        };
      }

      // Execute insert
      await this.dbExecutor.execute(sql);

      return {
        action: 'create',
        model: intent.model,
        affectedCount: 1,
        previewData: [intent.values || {}],
        sql,
        executed: true,
        message: `Successfully created record in "${intent.model}".`,
      };
    }

    if (intent.action === 'update') {
      const setClauses = Object.entries(intent.values || {}).map(
        ([k, v]) => `${k} = ${typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : v}`
      );
      const whereClauses = Object.entries(intent.filter || {}).map(
        ([k, v]) => `${k} = ${typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : v}`
      );
      const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : 'WHERE id = 1';
      const sql = setClauses.length > 0
        ? `UPDATE ${model.tableReference} SET ${setClauses.join(', ')} ${whereSql};`
        : `-- UPDATE ${model.tableReference} (no update values)`;

      if (intent.dryRun) {
        return {
          action: 'update',
          model: intent.model,
          affectedCount: 1,
          previewData: [{ ...(intent.filter || {}), ...(intent.values || {}) }],
          sql,
          executed: false,
          message: `Preview: Ready to update records in "${intent.model}".`,
          requiresConfirmation: true,
        };
      }

      await this.dbExecutor.execute(sql);
      return {
        action: 'update',
        model: intent.model,
        affectedCount: 1,
        previewData: [{ ...(intent.filter || {}), ...(intent.values || {}) }],
        sql,
        executed: true,
        message: `Successfully updated record(s) in "${intent.model}".`,
      };
    }

    if (intent.action === 'delete') {
      const whereClauses = Object.entries(intent.filter || {}).map(
        ([k, v]) => `${k} = ${typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : v}`
      );
      const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : 'WHERE 1=0';
      const sql = `DELETE FROM ${model.tableReference} ${whereSql};`;

      if (intent.dryRun) {
        return {
          action: 'delete',
          model: intent.model,
          affectedCount: 1,
          previewData: [intent.filter || {}],
          sql,
          executed: false,
          message: `Preview: Ready to delete matching record(s) from "${intent.model}".`,
          requiresConfirmation: true,
        };
      }

      await this.dbExecutor.execute(sql);
      return {
        action: 'delete',
        model: intent.model,
        affectedCount: 1,
        previewData: [intent.filter || {}],
        sql,
        executed: true,
        message: `Successfully deleted record(s) from "${intent.model}".`,
      };
    }

    return {
      action: intent.action,
      model: intent.model,
      affectedCount: 0,
      executed: false,
      message: `Action ${intent.action} processed.`,
    };
  }
}
