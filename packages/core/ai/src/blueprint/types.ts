export interface BlueprintField {
  name: string;
  type: string;
  label: string;
  required?: boolean;
  unique?: boolean;
  defaultValue?: any;
  enumOptions?: Array<{ label: string; value: string; color?: string }>;
  target?: string;
  foreignKey?: string;
  rationale?: string;
}

export interface RuleExpression {
  entity?: string;
  field: string;
  operator: '<' | '<=' | '>' | '>=' | '==' | '!=' | 'in' | 'custom';
  value?: any;
  condition?: string; // Optional contextual predicate, e.g. "margin_rate < 15"
}

export interface BlueprintEntity {
  name: string;
  label: string;
  description?: string;
  fields: BlueprintField[] | string;
  isRef?: boolean;
  refFrom?: string;
  rationale?: string;
}

export interface BlueprintAction {
  name: string;
  label: string;
  type: string; // 'readonly' | 'write_acid' | 'workflow'
  riskLevel: 'low' | 'medium' | 'high';
  description?: string;
  rationale?: string; // Why this risk level & execution type was inferred
  requiredPermissions?: string[];
  governingRules?: string[]; // Rule codes that guard this action
}

export interface BlueprintRule {
  code: string;
  desc: string;
  severity: 'error' | 'warning';
  relatedEntities?: string[];
  expression?: RuleExpression;
  priority?: number; // 1-100, higher runs first (default: 50)
  rationale?: string; // Legal, business or risk justification
  actionOnViolation?: 'reject' | 'escalate_approval' | 'log_alert' | 'block' | 'warn';
}

export interface BlueprintSpec {
  entities: BlueprintEntity[];
  actions: BlueprintAction[];
  rules: BlueprintRule[];
}

export interface BlueprintGenerationStep {
  step: number;
  name: string;
  status: 'success' | 'warning' | 'in_progress';
  detail: string;
  timestamp?: string;
}

export interface DecisionRecord {
  id: string;
  version: string;
  timestamp: string;
  author: string;
  authorRole: string;
  intentText: string;
  rationale: string;
  diffSummary: string | Record<string, any>;
  provenanceHash: string; // Cryptographic SHA-256 integrity signature
  hash?: string; // Alias for convenience
  humanSignOff?: {
    signedBy: string;
    signedAt: string;
    notes?: string;
  };
}

export interface ConstraintConflict {
  ruleA: string;
  ruleB: string;
  conflictType: 'contradiction' | 'deadlock' | 'shadowed' | 'redundant';
  description: string;
  severity: 'critical' | 'warning' | 'error';
  suggestedFix: string;
}

export interface SemanticDriftResult {
  hasDrift: boolean;
  passed?: boolean; // Convenience alias
  droppedEntities: string[];
  weakenedRules: Array<{ code: string; from: string; to: string; reason: string }>;
  breakingFieldChanges: Array<{ entity: string; field: string; issue: string }>;
  warnings: string[];
  violations?: Array<{ type: string; message: string; severity: 'error' | 'warning' }>;
  summary?: string;
}

export interface RuntimeGuardResult {
  allowed: boolean;
  violatedRule?: BlueprintRule;
  reason?: string;
  riskLevel?: 'low' | 'medium' | 'high';
  suggestedRemediation?: string;
}

export interface BlueprintGenerateRequest {
  description: string;
  existingBlueprintId?: string;
  existingBlueprint?: any;
  refinementPrompt?: string;
  provider?: string;
  author?: string;
}

export interface GeneratedBlueprintResult {
  code: string;
  name: string;
  category: string;
  version: string;
  description: string;
  sourceText: string;
  dependencies: string[];
  spec: BlueprintSpec;
  aiMetadata?: {
    matchedTemplate?: string;
    generationSteps: BlueprintGenerationStep[];
    lastRefinement?: string;
    confidence: number;
    decisionHistory?: DecisionRecord[];
    conflicts?: ConstraintConflict[];
    constraintConflicts?: ConstraintConflict[];
    driftCheck?: SemanticDriftResult;
    semanticDrift?: SemanticDriftResult;
  };
}

export interface BlueprintGenerateResponse {
  success: boolean;
  data?: {
    blueprint: GeneratedBlueprintResult;
    summary: string;
    steps: BlueprintGenerationStep[];
    matchedTemplate?: string;
    conflicts?: ConstraintConflict[];
    constraintConflicts?: ConstraintConflict[];
    driftCheck?: SemanticDriftResult;
    semanticDrift?: SemanticDriftResult;
    provenanceRecord?: DecisionRecord;
  };
  error?: string;
}

export interface BlueprintDiff {
  addEntities?: Array<{
    name: string;
    label: string;
    description?: string;
    fields: BlueprintField[];
    isRef?: boolean;
    refFrom?: string;
    rationale?: string;
  }>;
  removeEntities?: string[];
  modifyEntities?: Array<{
    name: string;
    addFields?: BlueprintField[];
    removeFields?: string[];
  }>;
  addActions?: Array<{
    name: string;
    label: string;
    type: string;
    riskLevel: 'low' | 'medium' | 'high';
    description?: string;
    rationale?: string;
    governingRules?: string[];
  }>;
  removeActions?: string[];
  addRules?: Array<{
    code: string;
    desc: string;
    severity: 'error' | 'warning';
    relatedEntities?: string[];
    expression?: RuleExpression;
    priority?: number;
    rationale?: string;
    actionOnViolation?: 'reject' | 'escalate_approval' | 'log_alert';
  }>;
  removeRules?: string[];
  updateDependencies?: string[];
  updatedDescription?: string;
}
