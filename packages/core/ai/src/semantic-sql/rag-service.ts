import { MdlModel, MdlSchema } from './types';

/**
 * SemanticRagService
 * Indexes models, fields, synonyms, and metrics to retrieve concise, relevant
 * semantic contexts for natural language queries, preventing context window bloat.
 */
export class SemanticRagService {
  constructor(private schema: MdlSchema) {}

  /**
   * Updates the schema dynamically when blueprints change
   */
  updateSchema(schema: MdlSchema) {
    this.schema = schema;
  }

  /**
   * Retrieves relevant models based on keyword & synonym matching
   */
  retrieveRelevantContext(query: string, maxModels = 3): {
    matchedModels: MdlModel[];
    suggestedMetrics: string[];
    compactPromptContext: string;
  } {
    const queryLower = query.toLowerCase();

    // 1. Score each model
    const scoredModels = this.schema.models.map((model) => {
      let score = 0;

      // Model name match
      if (queryLower.includes(model.name.toLowerCase())) score += 10;
      // Description match
      if (model.description && queryLower.includes(model.description.toLowerCase())) score += 5;

      // Column and synonyms match
      for (const col of model.columns) {
        if (queryLower.includes(col.name.toLowerCase())) score += 3;
        if (col.description && queryLower.includes(col.description.toLowerCase())) score += 2;
        if (col.synonyms) {
          for (const syn of col.synonyms) {
            if (queryLower.includes(syn.toLowerCase())) score += 4;
          }
        }
      }

      return { model, score };
    });

    // Sort by score descending
    scoredModels.sort((a, b) => b.score - a.score);

    // Pick top models (or at least the first if all 0)
    let matchedModels = scoredModels.filter((s) => s.score > 0).map((s) => s.model);
    if (matchedModels.length === 0 && this.schema.models.length > 0) {
      matchedModels = [this.schema.models[0]];
    }
    matchedModels = matchedModels.slice(0, maxModels);

    const modelNames = new Set(matchedModels.map((m) => m.name));

    // 2. Identify suggested metrics that belong to matched models
    const suggestedMetrics = this.schema.metrics
      .filter((m) => modelNames.has(m.baseModel) || queryLower.includes(m.name.toLowerCase()))
      .map((m) => m.name);

    // 3. Build compact prompt context string
    let compactPromptContext = '=== MDL Semantic Models ===\n';
    for (const m of matchedModels) {
      compactPromptContext += `Model: ${m.name} (${m.description})\n`;
      compactPromptContext += `Columns: ${m.columns.map((c) => `${c.name} (${c.type}${c.isCalculated ? ', calculated' : ''})`).join(', ')}\n`;
    }

    if (suggestedMetrics.length > 0) {
      compactPromptContext += '\n=== Predefined Metrics ===\n';
      for (const metName of suggestedMetrics) {
        const met = this.schema.metrics.find((m) => m.name === metName);
        if (met) {
          compactPromptContext += `Metric: ${met.name} = ${met.measure.operator}(${met.measure.field}) [${met.description}]\n`;
        }
      }
    }

    return {
      matchedModels,
      suggestedMetrics,
      compactPromptContext,
    };
  }
}
