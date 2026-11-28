import { z } from 'zod';

export const BlueprintFieldSchema = z.object({
  name: z.string().describe('snake_case field name, e.g. credit_limit'),
  type: z.string().describe('data type e.g. string, integer, decimal, boolean, date, datetime, enum, belongsTo'),
  label: z.string().describe('Human readable display label in Chinese or English'),
  required: z.boolean().optional(),
  unique: z.boolean().optional(),
  defaultValue: z.any().optional(),
  target: z.string().optional().describe('Target entity name if relation'),
  foreignKey: z.string().optional().describe('Foreign key name if relation'),
  rationale: z.string().optional().describe('Why this field is required'),
});

export const RuleExpressionSchema = z.object({
  entity: z.string().describe('Target entity name, e.g. customers'),
  field: z.string().describe('Target field name, e.g. credit_limit'),
  operator: z.enum(['<', '<=', '>', '>=', '==', '!=', 'in', 'custom']),
  value: z.any().describe('Threshold value'),
  condition: z.string().optional().describe('Contextual condition predicate, e.g. margin_rate < 15'),
});

export const BusinessUnderstandingSchema = z.object({
  category: z.string().describe('Business domain category, e.g. Sales & Customer, Supply Chain, Finance & Risk, Warehouse & Logistics'),
  blueprintName: z.string().describe('Concise business title, e.g. Customer Credit Management Blueprint'),
  blueprintCode: z.string().describe('Short snake_case code, e.g. crm_credit, scm_procurement'),
  description: z.string().describe('Professional executive summary of what this blueprint governs'),
  rationale: z.string().optional().describe('Overarching business and architectural rationale'),
  entities: z.array(
    z.object({
      name: z.string().describe('snake_case entity table name, e.g. customers, credit_applications'),
      label: z.string().describe('Human-friendly business name in Chinese, e.g. 客户主数据, 信用申请表'),
      description: z.string().describe('Purpose of this business entity'),
      keyAttributes: z.array(z.string()).describe('Core fields/attributes e.g. ["id", "name", "credit_limit", "status"]'),
      fields: z.array(BlueprintFieldSchema).optional(),
      isReference: z.boolean().optional(),
      referenceSource: z.string().optional(),
      rationale: z.string().optional().describe('Domain reasoning for this entity'),
    }),
  ),
  actions: z.array(
    z.object({
      name: z.string().describe('snake_case action code, e.g. grant_credit, freeze_account'),
      label: z.string().describe('Action display name in Chinese, e.g. 信用特批额度审批'),
      riskLevel: z.enum(['low', 'medium', 'high']).describe('low risk for queries, medium for status updates, high for financial/irreversible changes'),
      executionType: z.enum(['readonly', 'write_acid', 'workflow']).describe('execution guarantee type'),
      description: z.string().describe('What this action does and when it is invoked'),
      rationale: z.string().optional().describe('Why this risk level and execution guarantee was assigned'),
      governingRules: z.array(z.string()).optional().describe('Invariant rule codes that guard this action'),
    }),
  ),
  rules: z.array(
    z.object({
      code: z.string().describe('UPPER_SNAKE_CASE rule identifier, e.g. MAX_CREDIT_CAP_5M'),
      desc: z.string().describe('Business rule invariant description in Chinese, e.g. 单个客户信用上限不可超过500万'),
      severity: z.enum(['error', 'warning']),
      relatedEntities: z.array(z.string()).optional(),
      expression: RuleExpressionSchema.optional(),
      priority: z.number().optional(),
      rationale: z.string().optional().describe('Legal, risk or operational justification for this invariant'),
      actionOnViolation: z.enum(['reject', 'escalate_approval', 'log_alert']).optional(),
    }),
  ),
  dependencies: z.array(z.string()).describe('Referenced external blueprint codes or modules, e.g. ["crm", "finance"]'),
});

export const BlueprintActionsSchema = z.object({
  actions: z.array(
    z.object({
      name: z.string(),
      label: z.string(),
      type: z.enum(['readonly', 'write_acid', 'workflow']),
      riskLevel: z.enum(['low', 'medium', 'high']),
      description: z.string().optional(),
      rationale: z.string().optional(),
      governingRules: z.array(z.string()).optional(),
    }),
  ),
});

export const BlueprintRulesSchema = z.object({
  rules: z.array(
    z.object({
      code: z.string(),
      desc: z.string(),
      severity: z.enum(['error', 'warning']),
      relatedEntities: z.array(z.string()).optional(),
      expression: RuleExpressionSchema.optional(),
      priority: z.number().optional(),
      rationale: z.string().optional(),
      actionOnViolation: z.enum(['reject', 'escalate_approval', 'log_alert']).optional(),
    }),
  ),
});

export const BlueprintDiffSchema = z.object({
  addEntities: z.array(
    z.object({
      name: z.string(),
      label: z.string(),
      description: z.string().optional(),
      fields: z.array(BlueprintFieldSchema),
      isRef: z.boolean().optional(),
      refFrom: z.string().optional(),
      rationale: z.string().optional(),
    }),
  ).optional().default([]),
  removeEntities: z.array(z.string()).optional().default([]),
  modifyEntities: z.array(
    z.object({
      name: z.string(),
      addFields: z.array(BlueprintFieldSchema).optional().default([]),
      removeFields: z.array(z.string()).optional().default([]),
    }),
  ).optional().default([]),
  addActions: z.array(
    z.object({
      name: z.string(),
      label: z.string(),
      type: z.enum(['readonly', 'write_acid', 'workflow']),
      riskLevel: z.enum(['low', 'medium', 'high']),
      description: z.string().optional(),
      rationale: z.string().optional(),
      governingRules: z.array(z.string()).optional(),
    }),
  ).optional().default([]),
  removeActions: z.array(z.string()).optional().default([]),
  addRules: z.array(
    z.object({
      code: z.string(),
      desc: z.string(),
      severity: z.enum(['error', 'warning']),
      relatedEntities: z.array(z.string()).optional(),
      expression: RuleExpressionSchema.optional(),
      priority: z.number().optional(),
      rationale: z.string().optional(),
      actionOnViolation: z.enum(['reject', 'escalate_approval', 'log_alert']).optional(),
    }),
  ).optional().default([]),
  removeRules: z.array(z.string()).optional().default([]),
  updateDependencies: z.array(z.string()).optional(),
  updatedDescription: z.string().optional(),
});

export type BusinessUnderstandingOutput = z.infer<typeof BusinessUnderstandingSchema>;
export type BlueprintDiffOutput = z.infer<typeof BlueprintDiffSchema>;
