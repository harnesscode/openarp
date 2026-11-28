/**
 * Unified API Client for OpenARP Fusion
 * Handles authentication tokens, active ABAC persona headers, and typed REST calls.
 */

export type PersonaRole = 'cfo' | 'sales' | 'mcp';

export const ABAC_PERSONA_STORAGE_KEY = 'openarp_abac_persona';
export const PERSONA_CHANGE_EVENT = 'openarp-persona-change';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export function getToken(): string | null {
  try {
    return localStorage.getItem('openarp_token');
  } catch {
    return null;
  }
}

export function getActivePersona(): PersonaRole {
  try {
    const raw = localStorage.getItem(ABAC_PERSONA_STORAGE_KEY);
    if (raw === 'cfo' || raw === 'sales' || raw === 'mcp') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'cfo';
}

export function setActivePersona(persona: PersonaRole): void {
  try {
    localStorage.setItem(ABAC_PERSONA_STORAGE_KEY, persona);
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(PERSONA_CHANGE_EVENT, {
        detail: { persona },
      }),
    );
  }
}

export async function fusionFetch<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken();
  const persona = getActivePersona();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Openarp-Persona': persona,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  let json: any = null;
  const text = await res.text();
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { message: text };
    }
  }

  if (!res.ok) {
    const errMsg =
      json?.errors?.[0]?.message ||
      json?.message ||
      json?.error ||
      `HTTP ${res.status}`;
    throw new Error(errMsg);
  }

  return json as T;
}

// ─── Domain Types ────────────────────────────────────────────────────────────

export interface DecisionOption {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  netProfitDeltaCny?: number;
  marginDeltaPct?: number;
  expectedMarginPreserved?: number;
  workingCapitalDeltaCny?: number;
  slaImpact?: string;
  riskLevel?: 'low' | 'medium' | 'high' | string;
  recommended?: boolean;
  tags?: string[];
  [key: string]: any;
}

export interface GuardrailTier {
  tier: number | string;
  name: string;
  status: 'pass' | 'warn' | 'block' | 'masked' | string;
  detail: string;
  ruleCode?: string;
  masked?: boolean;
  [key: string]: any;
}

export interface DecisionGuardrails {
  costFloor?: string | number | null;
  costFloorMasked?: boolean;
  maskedFields?: string[];
  persona?: PersonaRole | string;
  abacPolicy?: string;
  tiers?: GuardrailTier[];
  [key: string]: any;
}

export interface ChannelCardPreview {
  channel?: 'feishu' | 'wecom' | string;
  title?: string;
  subtitle?: string;
  summary?: string;
  fields?: Array<{ label: string; value: string }>;
  statusText?: string;
  [key: string]: any;
}

export interface DecisionSliderConfig {
  label?: string;
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: number;
  unit?: string;
}

export interface DecisionApprovalReceipt {
  provenanceHash?: string;
  outboxId?: string;
  outboxStatus?: string;
  approvedAt?: string;
  approvedBy?: string;
  channel?: 'web' | 'feishu' | 'wecom' | string;
  selectedOptionId?: string;
  sliderValue?: number;
}

export interface DecisionBrief {
  id: string;
  title: string;
  summary?: string;
  employeeRole: string;
  employeeName?: string;
  severity?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | string;
  riskExposureCny: number;
  savedCny?: number;
  confidence?: number;
  status: 'pending' | 'approved' | 'rejected' | string;
  createdAt?: string;
  updatedAt?: string;
  options: DecisionOption[];
  selectedOptionId?: string;
  sliderConfig?: DecisionSliderConfig;
  guardrails?: DecisionGuardrails;
  channelPreviews?: {
    feishu?: ChannelCardPreview;
    wecom?: ChannelCardPreview;
  };
  approvalReceipt?: DecisionApprovalReceipt;
  provenanceHash?: string;
  outboxId?: string;
  reasoningTrace?: Array<{
    phaseName: string;
    detail: string;
    status?: string;
    timestamp?: string;
  }>;
  [key: string]: any;
}

export interface DecisionsResponse {
  data: DecisionBrief[];
  meta: {
    total?: number;
    totalSavedCny: number;
    persona?: PersonaRole | string;
    [key: string]: any;
  };
}

export interface CreateDecisionPayload {
  scenarioPrompt: string;
  employeeRole?: string;
}

export interface ApproveDecisionPayload {
  selectedOptionId: string;
  sliderValue?: number;
  channel?: 'web' | 'feishu' | 'wecom';
}

export interface ApproveDecisionResponse {
  data: {
    id?: string;
    status?: string;
    provenanceHash: string;
    outboxId: string;
    outboxStatus?: string;
    channel?: string;
    approvedAt?: string;
    decision?: DecisionBrief;
    [key: string]: any;
  };
}

export interface DualGraphResponse {
  data: {
    nodes: any[];
    edges: any[];
    meta?: Record<string, any>;
    [key: string]: any;
  };
}

export interface CompileBlueprintDiffPayload {
  intent: string;
  currentBlueprint?: any;
}

export interface CompileBlueprintDiffResponse {
  data: {
    diff?: any;
    blueprint?: any;
    summary?: string;
    warnings?: string[];
    [key: string]: any;
  };
}

export interface PublishBlueprintResponse {
  data: {
    published?: boolean;
    version?: string;
    provenanceHash?: string;
    [key: string]: any;
  };
}

export interface SemanticAskResult {
  resultType?: 'query' | 'crud';
  sql?: string;
  rows?: Record<string, any>[];
  columns?: string[];
  summary?: string;
  explanation?: string;
  selfCorrected?: boolean;
  executionTimeMs?: number;
  action?: string;
  model?: string;
  affectedCount?: number;
  previewData?: Record<string, any>[];
  executed?: boolean;
  message?: string;
  requiresConfirmation?: boolean;
  [key: string]: any;
}

export interface McpAuditLogItem {
  id: string | number;
  timestamp?: string;
  createdAt?: string;
  toolName?: string;
  serverName?: string;
  actor?: string;
  persona?: string;
  action?: string;
  decision?: 'allow' | 'deny' | 'intercepted' | 'blocked' | string;
  status?: string;
  reason?: string;
  resource?: string;
  riskLevel?: string;
  [key: string]: any;
}

export interface CreditsStatus {
  used?: number;
  limit?: number;
  remaining?: number;
  balance?: number;
  plan?: string;
  unit?: string;
  resetAt?: string;
  [key: string]: any;
}

// ─── Payload Normalizers (Backend <-> Fusion UI Alignment) ────────────────────

function normalizeDecision(raw: any): DecisionBrief {
  if (!raw || typeof raw !== 'object') {
    return raw;
  }

  const persona = getActivePersona();
  const rawOptions = Array.isArray(raw.options)
    ? raw.options
    : Array.isArray(raw.scenarios)
      ? raw.scenarios.map((s: any) => ({
          id: s.id,
          title: s.title || s.name || s.id,
          subtitle: s.description || '',
          description: s.description || '',
          netProfitDeltaCny:
            s.netProfitDeltaCny ?? s.financialImpact?.netProfit ?? s.delta ?? 0,
          marginDeltaPct: s.marginDeltaPct,
          expectedMarginPreserved: s.expectedMarginPreserved,
          workingCapitalDeltaCny:
            s.workingCapitalDeltaCny ?? s.financialImpact?.estimatedCost,
          slaImpact: s.deliveryImpactDays !== undefined ? `${s.deliveryImpactDays} 天` : s.slaImpact,
          riskLevel:
            s.riskLevel ||
            (typeof s.riskScore === 'number'
              ? s.riskScore > 0.6
                ? 'high'
                : s.riskScore > 0.3
                  ? 'medium'
                  : 'low'
              : 'medium'),
          recommended:
            typeof s.recommended === 'boolean'
              ? s.recommended
              : s.id === raw.recommendedScenarioId,
          tags: Array.isArray(s.tags) ? s.tags : [],
        }))
      : [];

  const isMasked =
    raw.guardrails?.costFloorMasked ??
    (typeof raw.costFloor === 'string' && raw.costFloor.includes('***'));

  const defaultTiers: GuardrailTier[] = Array.isArray(raw.guardrails?.tiers)
    ? raw.guardrails.tiers
    : Array.isArray(raw.tiers)
      ? raw.tiers
      : [
          {
            tier: 1,
            name: 'Protected Assets & Cost Floor',
            status: isMasked ? 'masked' : 'pass',
            detail: isMasked
              ? 'costFloor 字段已依据当前视角执行 ABAC 列级脱敏'
              : '受保护系统集合与成本底价校验通过',
            masked: isMasked,
          },
          {
            tier: 3,
            name: 'Decoupled Risk Classifier',
            status: raw.status === 'approved' ? 'pass' : 'warn',
            detail: raw.diagnosis || '多路径风险评估完成',
          },
          {
            tier: 5,
            name: 'HITL Approval Escrow',
            status: raw.status === 'approved' ? 'pass' : 'warn',
            detail:
              raw.status === 'approved'
                ? '已获人工签发并留存 RFC 8785 凭证'
                : '挂起等待负责人确认后入队 Outbox',
          },
        ];

  const riskExposureCny =
    typeof raw.riskExposureCny === 'number'
      ? raw.riskExposureCny
      : Number(raw.estimatedImpactCny ?? 0);

  return {
    ...raw,
    id: String(raw.id || ''),
    title: raw.title || raw.scenarioPrompt || '未命名决策简报',
    summary: raw.summary || raw.executiveSummary || raw.diagnosis || '',
    employeeRole: raw.employeeRole || 'cfo',
    riskExposureCny,
    savedCny:
      typeof raw.savedCny === 'number'
        ? raw.savedCny
        : raw.status === 'approved'
          ? riskExposureCny
          : 0,
    confidence:
      typeof raw.confidence === 'number'
        ? raw.confidence
        : raw.scenarios?.[0]?.confidence ?? 0.9,
    status: raw.status || 'pending',
    options: rawOptions,
    selectedOptionId:
      raw.selectedOptionId || raw.recommendedScenarioId || rawOptions[0]?.id,
    sliderConfig: raw.sliderConfig || {
      label: raw.sliderLabel || '人机协同参数微调',
      min: 0,
      max: 100,
      step: 5,
      defaultValue: typeof raw.sliderValue === 'number' ? raw.sliderValue : 60,
      unit: '%',
    },
    guardrails: raw.guardrails || {
      costFloor: raw.costFloor,
      costFloorMasked: isMasked,
      maskedFields: isMasked ? ['costFloor'] : [],
      persona,
      tiers: defaultTiers,
    },
    approvalReceipt: raw.approvalReceipt ||
      (raw.provenanceHash
        ? {
            provenanceHash: raw.provenanceHash,
            outboxId: raw.outboxId,
            approvedAt: raw.approvedAt,
            channel: raw.channel,
            selectedOptionId: raw.selectedOptionId,
            sliderValue: raw.sliderValue,
          }
        : undefined),
  };
}

// ─── API Methods ─────────────────────────────────────────────────────────────

export async function fetchDecisions(
  employeeRole?: string,
): Promise<DecisionsResponse> {
  const qs =
    employeeRole && employeeRole !== 'all'
      ? `?employeeRole=${encodeURIComponent(employeeRole)}`
      : '';
  const res = await fusionFetch<any>(`/api/ai/decisions${qs}`, {
    method: 'GET',
  });
  const rawList: any[] = Array.isArray(res?.data)
    ? res.data
    : Array.isArray(res?.decisions)
      ? res.decisions
      : [];
  const list = rawList.map(normalizeDecision);
  const meta = {
    ...(res?.meta || {}),
    totalSavedCny:
      typeof res?.meta?.totalSavedCny === 'number'
        ? res.meta.totalSavedCny
        : list.reduce((acc, item) => acc + (Number(item.savedCny) || 0), 0),
  };
  return { data: list, meta };
}

export async function createDecision(
  payload: CreateDecisionPayload,
): Promise<{ data: DecisionBrief }> {
  const res = await fusionFetch<any>('/api/ai/decisions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return {
    data: normalizeDecision(res?.data ?? res),
  };
}

export async function approveDecision(
  id: string,
  body: ApproveDecisionPayload,
): Promise<ApproveDecisionResponse> {
  const res = await fusionFetch<any>(
    `/api/ai/decisions/${encodeURIComponent(id)}/approve`,
    {
      method: 'POST',
      body: JSON.stringify(body),
    },
  );
  const payload = res?.data ?? res ?? {};
  const normalizedDecision = payload.decision
    ? normalizeDecision(payload.decision)
    : undefined;
  return {
    data: {
      ...payload,
      decision: normalizedDecision,
      provenanceHash:
        payload.provenanceHash ||
        payload.provenance_hash ||
        normalizedDecision?.provenanceHash ||
        '',
      outboxId:
        payload.outboxId ||
        payload.outbox_id ||
        payload.outbox?.id ||
        '',
      outboxStatus:
        payload.outboxStatus || payload.outbox?.status || 'pending',
    },
  };
}

export async function fetchDualGraph(): Promise<DualGraphResponse> {
  const res = await fusionFetch<any>('/api/ai/dual-graph', {
    method: 'GET',
  });
  return {
    data: res?.data ?? res ?? { nodes: [], edges: [] },
  };
}

export async function compileBlueprintDiff(
  payload: CompileBlueprintDiffPayload,
): Promise<CompileBlueprintDiffResponse> {
  const res = await fusionFetch<any>('/api/ai/blueprint/compile-diff', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return {
    data: res?.data ?? res ?? {},
  };
}

export async function publishBlueprint(
  blueprint: any,
): Promise<PublishBlueprintResponse> {
  const res = await fusionFetch<any>('/api/ai/blueprint/publish', {
    method: 'POST',
    body: JSON.stringify(
      blueprint && typeof blueprint === 'object' && 'blueprint' in blueprint
        ? blueprint
        : { blueprint },
    ),
  });
  return {
    data: res?.data ?? res ?? {},
  };
}

export async function askSemanticSql(
  prompt: string,
  dryRun = true,
): Promise<{ data: SemanticAskResult }> {
  const res = await fusionFetch<any>('/api/ai/semantic/ask', {
    method: 'POST',
    body: JSON.stringify({ prompt, dryRun }),
  });
  return {
    data: res?.data ?? res ?? {},
  };
}

export async function fetchMcpAuditLogs(): Promise<{
  data: McpAuditLogItem[];
  meta?: any;
}> {
  const res = await fusionFetch<any>('/api/ai/mcp/audit-logs', {
    method: 'GET',
  });
  const rawLogs: any[] = Array.isArray(res?.data)
    ? res.data
    : Array.isArray(res?.logs)
      ? res.logs
      : Array.isArray(res)
        ? res
        : [];
  const logs: McpAuditLogItem[] = rawLogs.map((row) => ({
    ...row,
    timestamp: row.timestamp || row.createdAt,
    action: row.action || row.method,
    reason: row.reason || row.errorMessage || row.auditSignature,
    serverName: row.serverName || row.source,
  }));
  return { data: logs, meta: res?.meta };
}

export async function fetchCreditsStatus(): Promise<{ data: CreditsStatus }> {
  const res = await fusionFetch<any>('/api/ai/credits/status', {
    method: 'GET',
  });
  const d = res?.data ?? res ?? {};
  return {
    data: {
      ...d,
      used: d.used ?? d.usedCredits ?? 0,
      limit: d.limit ?? d.totalCredits ?? 80000,
      remaining: d.remaining ?? d.remainingCredits ?? 80000,
      plan: d.plan || d.activeTier || d.tier || 'full',
      unit: d.unit || 'Credits',
    },
  };
}
