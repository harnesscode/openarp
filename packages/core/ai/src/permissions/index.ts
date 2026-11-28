export {
  AIPermissionManager,
  type AIPermissionConfig,
  type RoleAIPermission,
  type ToolPermissionConfig,
} from './ai-permission-manager';
export { BuilderAIPermission, type BuilderAIConfig, type AuditEntry } from './builder-ai';
export {
  ApprovalManager,
  type ApprovalRequest,
  type ApprovalStatus,
  type ContentType,
} from './approval';
export { aiPermissionMiddleware } from './middleware';

// Enterprise Security & Permission Components
export {
  PROTECTED_SYSTEM_COLLECTIONS,
  PROTECTED_CRITICAL_FIELDS,
  FORBIDDEN_SYSTEM_PATHS,
  checkProtectedAsset,
  type ProtectedAssetCheckResult,
} from './protected-assets';

export {
  PreflightGuardEngine,
  type PreflightGuardResult,
  type PreflightCheckContext,
  type PreflightViolation,
} from './preflight-guard';

export {
  DecoupledRiskClassifier,
  type OperationRiskAssessment,
  type RiskTier,
  type BlastRadius,
} from './risk-classifier';

export {
  EnterprisePermissionPipeline,
  type PermissionMode,
  type PipelineEvaluationResult,
} from './permission-pipeline';

