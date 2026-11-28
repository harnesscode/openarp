// LLM
export { LLMManager } from './llm/manager';
export { BaseLLMProvider } from './llm/provider';
export type { LLMProvider } from './llm/provider';
export { OpenAIProvider } from './llm/providers/openai';
export type { OpenAIConfig } from './llm/providers/openai';
export { AnthropicProvider } from './llm/providers/anthropic';
export type { AnthropicConfig } from './llm/providers/anthropic';
export { QwenProvider } from './llm/providers/qwen';
export { MockLLMProvider } from './llm/providers/mock';
export { generateStructured, zodToJsonSchema } from './llm/structured-output';
export {
  EnterpriseModelGateway,
  CREDIT_USD_VALUE,
  DEFAULT_MONTHLY_CREDIT_CAP,
} from './llm/gateway';
export type {
  ModelRouteConfig,
  GatewayTier,
  EnterpriseModelGatewayConfig,
  GatewayRoutingRequest,
  GatewayExecutionResult,
  ModelUsageStats,
  GatewayStatus,
} from './llm/gateway';
export { OpenArpLanguageModelBridge, createOpenArpLanguageModelProvider } from './llm/openarp-provider-bridge';
export type {
  LanguageModelV1CallOptions,
  LanguageModelV1GenerateResult,
  LanguageModelV1StreamResult,
  LanguageModelV1StreamPart,
  OpenArpBridgeOptions,
} from './llm/openarp-provider-bridge';

// A2Data
export { A2DataEngine } from './a2data/engine';

// A2UI
export { A2UIEngine, treeToFlat, flatToTree } from './a2ui/engine';
export type { GeneratePageOptions, GenerateBlockOptions, A2UIComponent } from './a2ui/engine';
export { validateSchema, fixSchema } from './a2ui/schema-validator';
export type { ValidationResult } from './a2ui/schema-validator';
export { ALL_EXAMPLES, CRUD_TABLE_EXAMPLE, FORM_EXAMPLE, DETAIL_EXAMPLE, DASHBOARD_EXAMPLE } from './a2ui/examples';

// A2Flow
export { A2FlowEngine } from './a2flow/engine';
export type { WorkflowDefinition, WorkflowNode } from './a2flow/engine';

// A2Menu
export { A2MenuEngine } from './a2menu/engine';
export type { MenuItemSuggestion, GeneratedMenus } from './a2menu/engine';

// Agent
export { AgentRuntime } from './agent/runtime';
export type { ExecutionContext } from './agent/runtime';
export { ToolRegistry } from './agent/tool-registry';
export type { ToolHandler } from './agent/tool-registry';
export { MultiAgentCoordinator } from './agent/coordinator';
export type { CoordinatorContext } from './agent/coordinator';
export { CritiqueEvaluator } from './agent/evaluator';

// Memory
export { VectorMemory } from './memory/vector-memory';
export type { VectorSearchResult } from './memory/vector-memory';

// Permissions & Enterprise Guard
export { AIPermissionManager } from './permissions/ai-permission-manager';
export type { AIPermissionConfig, RoleAIPermission, ToolPermissionConfig } from './permissions/ai-permission-manager';
export { BuilderAIPermission } from './permissions/builder-ai';
export type { BuilderAIConfig, AuditEntry } from './permissions/builder-ai';
export { ApprovalManager } from './permissions/approval';
export type { ApprovalRequest, ApprovalStatus, ContentType } from './permissions/approval';
export { aiPermissionMiddleware } from './permissions/middleware';
export {
  EnterprisePermissionPipeline,
  type PermissionMode,

  type PipelineEvaluationResult,
  PreflightGuardEngine,
  type PreflightGuardResult,
  type PreflightCheckContext,
  type PreflightViolation,
  DecoupledRiskClassifier,
  type OperationRiskAssessment,
  type RiskTier,
  type BlastRadius,
  PROTECTED_SYSTEM_COLLECTIONS,
  PROTECTED_CRITICAL_FIELDS,
  FORBIDDEN_SYSTEM_PATHS,
  checkProtectedAsset,
  type ProtectedAssetCheckResult,
} from './permissions';


// Runtime Skills
export { ResourceSkillRegistry } from './skills/resource-skill-registry';
export type { SkillExecutor, PreExecuteHook } from './skills/resource-skill-registry';
export { CollectionSkillAutoGenerator } from './skills/collection-skill-generator';
export type { CrudExecutorFactory } from './skills/collection-skill-generator';
export { SkillLogger, withLogging } from './skills/skill-logger';
export type { SkillLogEntry } from './skills/skill-logger';

// Domain Templates & Quality Baseline (ARP Phase 1)
export * from './templates';

// Proactive Runtime & Decision System (ARP Phase 2)
export { DecisionSimulationEngine } from './agent/decision-engine';
export type {
  ExternalDataSourceConnector,
  DecisionRequest,
  DecisionConstraint,
  ScenarioOption,
  ScenarioActionStep,
  EvidenceItem,
  DecisionReport,
} from './agent/decision-engine';
export { ProactiveAgentManager } from './agent/proactive-runner';
export type {
  ProactiveAgentConfig,
  MetricThresholdRule,
  InspectionViolation,
  InspectionResult,
} from './agent/proactive-runner';

// Blueprint Diff & Incremental Compiler (ARP Phase 3)
export { computeBlueprintDiff } from './compiler/blueprint-diff';
export type {
  BlueprintDiff,
  CollectionDiff,
  FieldDiff,
  PageDiff,
  WorkflowDiff,
} from './compiler/blueprint-diff';
export { IncrementalCompiler } from './compiler/incremental-compiler';
export type { IncrementalMigrationResult } from './compiler/incremental-compiler';

// Relational Cross-Validation & Healing
export { validateBlueprintIntegrity, autoRepairBlueprint } from './validation/cross-validator';
export type { ValidationError, BlueprintValidationResult } from './validation/cross-validator';
export type { DataChangeEvent } from './agent/proactive-runner';

// WrenAI-compatible TypeScript Native Semantic Modeling & Text-to-SQL Engine
export * from './semantic-sql';

// Natural Language Business Blueprint Studio Generator (ARP Phase 4)
export * from './blueprint';

// Enterprise MCP Server (JSON-RPC 2.0)
export {
  OpenArpMcpServer,
  MCP_PROTOCOL_VERSION,
  MCP_SERVER_NAME,
} from './mcp/server';
export type {
  JsonRpcRequest,
  JsonRpcError,
  JsonRpcResponse,
  McpToolDescriptor,
  McpResourceDescriptor,
  McpAbacPolicy,
  McpServerContext,
  OpenArpMcpServerOptions,
  McpPendingApprovalReceipt,
} from './mcp/server';
