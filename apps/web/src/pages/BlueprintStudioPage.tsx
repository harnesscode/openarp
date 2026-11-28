import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Row,
  Col,
  Typography,
  Tag,
  Button,
  Space,
  Input,
  Alert,
  Spin,
  Empty,
  Divider,
  Select,
  Tooltip,
  Badge,
  Collapse,
  message,
} from 'antd';
import {
  DatabaseOutlined,
  SyncOutlined,
  CodeOutlined,
  ThunderboltOutlined,
  RocketOutlined,
  SafetyCertificateOutlined,
  WarningOutlined,
  CloseCircleOutlined,
  CheckCircleOutlined,
  BranchesOutlined,
  LinkOutlined,
  KeyOutlined,
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
  MinusOutlined,
  ApiOutlined,
  BulbOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '@openarp/client';
import {
  fusionFetch,
  compileBlueprintDiff,
  publishBlueprint,
  askSemanticSql,
  PERSONA_CHANGE_EVENT,
  getActivePersona,
} from '../services/fusionApi';

const { Title, Text } = Typography;
const { TextArea } = Input;

// ─── Preserved Shared Exports (referenced by BlueprintAIStudio.tsx) ──────────

export interface BlueprintEntity {
  name: string;
  label: string;
  fields: string | any[];
  isRef?: boolean;
  refFrom?: string;
  description?: string;
}

export interface BlueprintAction {
  name: string;
  label: string;
  type: string;
  riskLevel: 'low' | 'medium' | 'high';
  description?: string;
  rationale?: string;
  governingRules?: string[];
}

export interface BlueprintRule {
  code: string;
  desc: string;
  severity: 'error' | 'warning';
  relatedEntities?: string[];
  expression?: any;
  priority?: number;
  rationale?: string;
  actionOnViolation?: string;
}

export interface BlueprintItem {
  id: string;
  code: string;
  name: string;
  category: string;
  version: string;
  status: 'published' | 'draft' | 'archived';
  description: string;
  dependencies: string[];
  entitiesCount: number;
  actionsCount: number;
  rulesCount: number;
  lastUpdated: string;
  sourceText?: string;
  spec: {
    entities: BlueprintEntity[];
    actions: BlueprintAction[];
    rules: BlueprintRule[];
  };
  aiMetadata?: any;
}

// ─── Studio Compiler API Contract Types ──────────────────────────────────────

export interface MdlColumn {
  name: string;
  type: string;
  description?: string;
  primaryKey?: boolean;
  isPk?: boolean;
  isFk?: boolean;
  target?: string;
  required?: boolean;
}

export interface MdlModel {
  name: string;
  tableReference?: string;
  description?: string;
  primaryKey?: string;
  columns: MdlColumn[];
}

export interface MdlRelationship {
  name: string;
  models: string[];
  joinType?: string;
  condition?: string;
  description?: string;
}

export interface MdlSchema {
  version?: string;
  models: MdlModel[];
  relationships: MdlRelationship[];
  metrics?: any[];
  rules?: BlueprintRule[];
}

export interface ConstraintConflict {
  ruleA: string;
  ruleB: string;
  conflictType: 'contradiction' | 'deadlock' | 'shadowed' | 'redundant' | string;
  description: string;
  severity: 'critical' | 'warning' | 'error' | string;
  suggestedFix?: string;
}

export interface SemanticDriftReport {
  hasDrift: boolean;
  passed?: boolean;
  blocking?: boolean;
  droppedEntities?: string[];
  weakenedRules?: Array<{ code: string; from: string; to: string; reason: string }>;
  breakingFieldChanges?: Array<{ entity: string; field: string; issue: string }>;
  warnings?: string[];
  violations?: Array<{ type: string; message: string; severity: 'error' | 'warning' | string }>;
  summary?: string;
}

export interface DiffLineItem {
  type: 'add' | 'remove' | 'context' | 'hunk';
  text: string;
  scope?: string;
}

export interface CompileDiffResult {
  compileId?: string;
  blueprintCode?: string;
  summary?: string;
  diff?: Record<string, any>;
  diffText?: string;
  unifiedDiff?: string;
  patch?: string;
  diffLines?: DiffLineItem[];
  compiledSpec?: {
    entities?: BlueprintEntity[];
    actions?: BlueprintAction[];
    rules?: BlueprintRule[];
  };
  conflicts: ConstraintConflict[];
  driftReport: SemanticDriftReport | null;
}

export interface PublishBlueprintResult {
  version?: string;
  provenanceHash?: string;
  publishedAt?: string;
  message?: string;
  syncedModelsCount?: number;
  activeRulesCount?: number;
}

// ─── Prompt Preset Chips (Editor Convenience Only, Zero Fake Results) ─────────

const CONSTRAINT_INTENT_EXAMPLES = [
  {
    label: '大额采购双签风控',
    prompt: '对金额超过 ¥500,000 的采购订单强制触发财务总监审批，且评级低于 B 的供应商禁止自动放行。',
  },
  {
    label: '低毛利授信封顶',
    prompt: '客户近90天综合毛利率低于 15% 时，单笔信用授信上限严格限制在 ¥2,000,000 以内，并禁止特批覆盖。',
  },
  {
    label: '安全库存下限约束',
    prompt: '核心物料可用库存低于 14 天产能消耗时，自动锁定高风险现货出库动作并生成应急补货提案。',
  },
];

// ─── Unified REST Client Wrapper (delegates to fusionApi.ts) ────────────────

async function fusionRequest<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  return fusionFetch<T>(path, options);
}

// ─── Diff Normalization Helper (Converts real backend diff to Git lines) ──────

function buildGitDiffLines(result: CompileDiffResult | null): DiffLineItem[] {
  if (!result) return [];

  if (Array.isArray(result.diffLines) && result.diffLines.length > 0) {
    return result.diffLines;
  }

  const rawPatch = result.diffText || result.unifiedDiff || result.patch;
  if (typeof rawPatch === 'string' && rawPatch.trim().length > 0) {
    return rawPatch.split('\n').map((line) => {
      if (line.startsWith('@@')) return { type: 'hunk', text: line };
      if (line.startsWith('+') && !line.startsWith('+++')) return { type: 'add', text: line.slice(1) };
      if (line.startsWith('-') && !line.startsWith('---')) return { type: 'remove', text: line.slice(1) };
      return { type: 'context', text: line };
    });
  }

  const diff = result.diff;
  if (!diff || typeof diff !== 'object') return [];

  const lines: DiffLineItem[] = [];

  if (Array.isArray(diff.removeRules) && diff.removeRules.length > 0) {
    lines.push({ type: 'hunk', text: '@@ -rules (移除/替换旧约束) @@' });
    diff.removeRules.forEach((r: any) => {
      const text = typeof r === 'string' ? r : `${r.code}: ${r.desc || ''}`;
      lines.push({ type: 'remove', text: `RULE ${text}` });
    });
  }

  if (Array.isArray(diff.addRules) && diff.addRules.length > 0) {
    lines.push({ type: 'hunk', text: '@@ +rules (新增/强化业务约束) @@' });
    diff.addRules.forEach((r: any) => {
      const expr = r.expression
        ? ` [${r.expression.entity || '*'}.${r.expression.field} ${r.expression.operator} ${JSON.stringify(r.expression.value)}]`
        : '';
      lines.push({
        type: 'add',
        text: `RULE ${r.code} (${r.severity || 'error'}): ${r.desc || ''}${expr}`,
      });
    });
  }

  if (Array.isArray(diff.removeEntities) && diff.removeEntities.length > 0) {
    lines.push({ type: 'hunk', text: '@@ -entities @@' });
    diff.removeEntities.forEach((e: string) => lines.push({ type: 'remove', text: `ENTITY ${e}` }));
  }

  if (Array.isArray(diff.addEntities) && diff.addEntities.length > 0) {
    lines.push({ type: 'hunk', text: '@@ +entities @@' });
    diff.addEntities.forEach((e: any) => {
      lines.push({ type: 'add', text: `ENTITY ${e.name} (${e.label || e.name})` });
    });
  }

  if (Array.isArray(diff.modifyEntities) && diff.modifyEntities.length > 0) {
    lines.push({ type: 'hunk', text: '@@ ~entities (字段增量变更) @@' });
    diff.modifyEntities.forEach((mod: any) => {
      (mod.removeFields || []).forEach((f: string) =>
        lines.push({ type: 'remove', text: `${mod.name}.${f}` }),
      );
      (mod.addFields || []).forEach((f: any) =>
        lines.push({ type: 'add', text: `${mod.name}.${f.name}: ${f.type}` }),
      );
    });
  }

  if (Array.isArray(diff.removeActions) && diff.removeActions.length > 0) {
    lines.push({ type: 'hunk', text: '@@ -actions @@' });
    diff.removeActions.forEach((a: string) => lines.push({ type: 'remove', text: `ACTION ${a}` }));
  }

  if (Array.isArray(diff.addActions) && diff.addActions.length > 0) {
    lines.push({ type: 'hunk', text: '@@ +actions @@' });
    diff.addActions.forEach((a: any) => {
      lines.push({
        type: 'add',
        text: `ACTION ${a.name} [${a.riskLevel || 'medium'}] - ${a.label || a.description || ''}`,
      });
    });
  }

  // Generic added / removed / modified arrays if backend returns those keys
  if (Array.isArray(diff.removed)) {
    diff.removed.forEach((item: any) =>
      lines.push({ type: 'remove', text: typeof item === 'string' ? item : JSON.stringify(item) }),
    );
  }
  if (Array.isArray(diff.added)) {
    diff.added.forEach((item: any) =>
      lines.push({ type: 'add', text: typeof item === 'string' ? item : JSON.stringify(item) }),
    );
  }
  if (Array.isArray(diff.modified)) {
    diff.modified.forEach((item: any) => {
      if (item && typeof item === 'object' && ('before' in item || 'after' in item)) {
        if (item.before !== undefined) {
          lines.push({ type: 'remove', text: `${item.key || item.code || 'constraint'}: ${JSON.stringify(item.before)}` });
        }
        if (item.after !== undefined) {
          lines.push({ type: 'add', text: `${item.key || item.code || 'constraint'}: ${JSON.stringify(item.after)}` });
        }
      } else {
        lines.push({ type: 'add', text: typeof item === 'string' ? item : JSON.stringify(item) });
      }
    });
  }

  if (lines.length === 0 && Object.keys(diff).length > 0) {
    JSON.stringify(diff, null, 2)
      .split('\n')
      .forEach((line) => lines.push({ type: 'context', text: line }));
  }

  return lines;
}

// ─── Main BlueprintStudioPage Component ───────────────────────────────────────

export function BlueprintStudioPage() {
  const navigate = useNavigate();
  const { isDark } = useTheme();

  // Left Panel: Real MDL Schema + DB Collections
  const [schemaLoading, setSchemaLoading] = useState<boolean>(true);
  const [syncingSchema, setSyncingSchema] = useState<boolean>(false);
  const [schemaError, setSchemaError] = useState<string | null>(null);
  const [mdlSchema, setMdlSchema] = useState<MdlSchema>({ models: [], relationships: [] });
  const [collections, setCollections] = useState<any[]>([]);
  const [selectedModelName, setSelectedModelName] = useState<string>('all');

  // Semantic Ask Probe
  const [semanticQuery, setSemanticQuery] = useState<string>('');
  const [askingSemantic, setAskingSemantic] = useState<boolean>(false);
  const [semanticResult, setSemanticResult] = useState<any>(null);

  // Right Panel: Intent-Constraint Compiler
  const [intentText, setIntentText] = useState<string>('');
  const [compiling, setCompiling] = useState<boolean>(false);
  const [compileError, setCompileError] = useState<string | null>(null);
  const [compileResult, setCompileResult] = useState<CompileDiffResult | null>(null);

  // Publish State
  const [publishing, setPublishing] = useState<boolean>(false);
  const [publishResult, setPublishResult] = useState<PublishBlueprintResult | null>(null);

  const loadSchemaAndCollections = useCallback(async () => {
    setSchemaLoading(true);
    setSchemaError(null);
    try {
      const [schemaRes, colRes] = await Promise.allSettled([
        fusionRequest('/api/ai/semantic/mdl', { method: 'GET' }),
        fusionRequest('/api/collections?pageSize=200', { method: 'GET' }),
      ]);

      if (schemaRes.status === 'fulfilled') {
        const rawSchema = schemaRes.value?.data ?? schemaRes.value ?? {};
        setMdlSchema({
          version: rawSchema.version,
          models: Array.isArray(rawSchema.models) ? rawSchema.models : [],
          relationships: Array.isArray(rawSchema.relationships) ? rawSchema.relationships : [],
          metrics: Array.isArray(rawSchema.metrics) ? rawSchema.metrics : [],
          rules: Array.isArray(rawSchema.rules) ? rawSchema.rules : [],
        });
      } else {
        setMdlSchema({ models: [], relationships: [] });
        setSchemaError(schemaRes.reason?.message || '获取 MDL Schema 失败');
      }

      if (colRes.status === 'fulfilled') {
        const list = colRes.value?.data ?? colRes.value ?? [];
        setCollections(Array.isArray(list) ? list : []);
      } else {
        setCollections([]);
      }
    } finally {
      setSchemaLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSchemaAndCollections();
  }, [loadSchemaAndCollections]);

  // Reload MDL schema when ABAC Persona switches
  useEffect(() => {
    const onPersonaChange = () => {
      loadSchemaAndCollections();
    };
    window.addEventListener(PERSONA_CHANGE_EVENT, onPersonaChange);
    return () => window.removeEventListener(PERSONA_CHANGE_EVENT, onPersonaChange);
  }, [loadSchemaAndCollections]);

  const activePersona = getActivePersona();

  // Unified entity list merging real MDL models + DB collections
  const resolvedModels: MdlModel[] = useMemo(() => {
    if (mdlSchema.models.length > 0) return mdlSchema.models;
    return collections.map((c: any) => ({
      name: c.name,
      tableReference: c.tableName || c.name,
      description: c.title || c.description || c.name,
      primaryKey: 'id',
      columns: Array.isArray(c.fields)
        ? c.fields.map((f: any) => ({
            name: f.name,
            type: f.type || 'string',
            description: f.uiSchema?.title || f.title,
            primaryKey: Boolean(f.primaryKey || f.name === 'id'),
            isFk: Boolean(f.target || f.foreignKey || ['belongsTo', 'hasOne', 'hasMany', 'belongsToMany'].includes(f.type)),
            target: f.target,
          }))
        : [],
    }));
  }, [mdlSchema.models, collections]);

  // Derived FK / relationship list from MDL relationships + collection relation fields
  const resolvedRelationships: MdlRelationship[] = useMemo(() => {
    if (mdlSchema.relationships.length > 0) return mdlSchema.relationships;
    const inferred: MdlRelationship[] = [];
    for (const c of collections) {
      if (!Array.isArray(c.fields)) continue;
      for (const f of c.fields) {
        if (f.target && ['belongsTo', 'hasOne', 'hasMany', 'belongsToMany'].includes(f.type)) {
          inferred.push({
            name: `${c.name}_${f.name}`,
            models: [c.name, f.target],
            joinType: f.type,
            condition: `${c.name}.${f.foreignKey || f.name} -> ${f.target}.id`,
          });
        }
      }
    }
    return inferred;
  }, [mdlSchema.relationships, collections]);

  // Sync MDL Schema from Database
  const handleSyncFromDb = async () => {
    setSyncingSchema(true);
    try {
      const res = await fusionRequest('/api/ai/semantic/sync', {
        method: 'POST',
        body: JSON.stringify({
          source: 'database',
          collections: collections.map((c) => c.name),
        }),
      });
      const data = res?.data ?? res;
      if (data && Array.isArray(data.models)) {
        setMdlSchema({
          version: data.version,
          models: data.models,
          relationships: Array.isArray(data.relationships) ? data.relationships : [],
          metrics: Array.isArray(data.metrics) ? data.metrics : [],
          rules: Array.isArray(data.rules) ? data.rules : [],
        });
      } else {
        await loadSchemaAndCollections();
      }
      message.success(res?.message || '已从数据库同步最新 MDL Schema 与外键映射');
    } catch (err: any) {
      message.error(`同步 MDL Schema 失败: ${err.message}`);
    } finally {
      setSyncingSchema(false);
    }
  };

  // Semantic Ask Probe
  const handleSemanticAsk = async () => {
    const q = semanticQuery.trim();
    if (!q) {
      message.warning('请输入要向当前 MDL 模型验证的自然语言语义问题');
      return;
    }
    setAskingSemantic(true);
    setSemanticResult(null);
    try {
      const res = await askSemanticSql(q, true);
      setSemanticResult(res?.data ?? res);
    } catch (err: any) {
      message.error(`语义验证失败: ${err.message}`);
    } finally {
      setAskingSemantic(false);
    }
  };

  // Compile Diff via Constraint Compiler
  const handleCompileDiff = async () => {
    const trimmed = intentText.trim();
    if (!trimmed) {
      message.warning('请先输入自然语言业务约束规则或策略意图');
      return;
    }

    setCompiling(true);
    setCompileError(null);
    setPublishResult(null);
    try {
      const res = await compileBlueprintDiff({
        intent: trimmed,
        currentBlueprint: {
          code: selectedModelName !== 'all' ? selectedModelName : undefined,
          schema: mdlSchema,
          spec: {
            entities: resolvedModels.map((m) => ({
              name: m.name,
              label: m.description || m.name,
              fields: m.columns,
            })),
            rules: mdlSchema.rules || [],
          },
        },
      });
      const payload: any = res?.data ?? res ?? {};
      const normalized: CompileDiffResult = {
        compileId: payload.compileId,
        blueprintCode: payload.blueprintCode || (selectedModelName !== 'all' ? selectedModelName : undefined),
        summary: payload.summary,
        diff: payload.diff,
        diffText: payload.diffText,
        unifiedDiff: payload.unifiedDiff,
        patch: payload.patch,
        diffLines: Array.isArray(payload.diffLines) ? payload.diffLines : undefined,
        compiledSpec: payload.compiledSpec || payload.blueprint?.spec,
        conflicts: Array.isArray(payload.conflicts) ? payload.conflicts : [],
        driftReport: payload.driftReport || payload.driftCheck || payload.semanticDrift || null,
      };
      setCompileResult(normalized);
      if (normalized.conflicts.length > 0) {
        message.warning(`编译完成，但 ConstraintSolver 检测到 ${normalized.conflicts.length} 项约束冲突，已禁止热发布`);
      } else {
        message.success('约束编译 Diff 生成完成，ConstraintSolver 校验通过');
      }
    } catch (err: any) {
      setCompileError(err?.message || '编译 Diff 失败');
      setCompileResult(null);
    } finally {
      setCompiling(false);
    }
  };

  // Hot Publish compiled blueprint diff
  const handleHotPublish = async () => {
    if (!compileResult) return;
    if (compileResult.conflicts.length > 0) {
      message.error('存在未解决的约束冲突，禁止热发布');
      return;
    }

    setPublishing(true);
    try {
      const res = await publishBlueprint({
        compileId: compileResult.compileId,
        blueprintCode: compileResult.blueprintCode,
        diff: compileResult.diff,
        compiledSpec: compileResult.compiledSpec,
        intent: intentText.trim(),
      });
      const payload: any = res?.data ?? res ?? {};
      setPublishResult({
        version: payload.version,
        provenanceHash: payload.provenanceHash || payload.hash,
        publishedAt: payload.publishedAt,
        message: payload.message || '增量编译并热发布成功',
        syncedModelsCount: payload.syncedModelsCount,
        activeRulesCount: payload.activeRulesCount,
      });
      message.success('增量编译并热发布成功！已刷新最新 MDL Schema');
      await loadSchemaAndCollections();
    } catch (err: any) {
      message.error(`热发布失败: ${err.message}`);
    } finally {
      setPublishing(false);
    }
  };

  const gitDiffLines = useMemo(() => buildGitDiffLines(compileResult), [compileResult]);

  const conflicts = compileResult?.conflicts || [];
  const driftReport = compileResult?.driftReport || null;
  const hasBlockingDrift = Boolean(
    driftReport && (driftReport.passed === false || driftReport.blocking === true),
  );
  const canPublish = Boolean(
    compileResult && conflicts.length === 0 && !hasBlockingDrift,
  );

  // Theme-aware Git Diff colors
  const diffColors = useMemo(
    () => ({
      addBg: isDark ? 'rgba(16, 185, 129, 0.14)' : 'rgba(16, 185, 129, 0.10)',
      addText: isDark ? '#34d399' : '#047857',
      removeBg: isDark ? 'rgba(239, 68, 68, 0.14)' : 'rgba(239, 68, 68, 0.10)',
      removeText: isDark ? '#f87171' : '#b91c1c',
      hunkBg: isDark ? 'rgba(59, 130, 246, 0.12)' : 'rgba(37, 99, 235, 0.08)',
      hunkText: isDark ? '#60a5fa' : '#1d4ed8',
    }),
    [isDark],
  );

  return (
    <div
      style={{
        minHeight: 'calc(100vh - 104px)',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        color: 'var(--openarp-text-primary)',
      }}
    >
      {/* ─── Compiler Top Header ─────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Title level={4} style={{ margin: 0, color: 'var(--openarp-text-primary)' }}>
              隐形架构师蓝图编译器 (Blueprint Compiler Studio)
            </Title>
            <Tag color="geekblue" style={{ margin: 0, borderRadius: 4 }}>
              Intent-to-Constraint Compiler
            </Tag>
            <Tag color="purple" style={{ margin: 0, borderRadius: 4, textTransform: 'uppercase' }}>
              Persona: {activePersona}
            </Tag>
            {mdlSchema.version && (
              <Tag style={{ margin: 0, fontFamily: 'monospace', fontSize: 11 }}>
                {mdlSchema.version}
              </Tag>
            )}
          </div>
          <Text style={{ fontSize: 12, color: 'var(--openarp-text-secondary)' }}>
            面向实施顾问与架构师的语义约束编译器：同步真实数据库 MDL 本体、自然语言编译 Git Diff、形式化求解冲突并热发布
          </Text>
        </div>

        <Space wrap>
          <Button
            icon={<ReloadOutlined />}
            loading={schemaLoading}
            onClick={loadSchemaAndCollections}
            style={{ borderRadius: 6 }}
          >
            刷新 MDL
          </Button>
          <Button
            type="primary"
            ghost
            icon={<SyncOutlined spin={syncingSchema} />}
            loading={syncingSchema}
            onClick={handleSyncFromDb}
            style={{ borderRadius: 6 }}
          >
            从数据库同步 MDL Schema
          </Button>
        </Space>
      </div>

      {/* ─── Dual-Panel Compiler Workspace ───────────────────────────────── */}
      <Row gutter={[16, 16]} style={{ flex: 1 }}>
        {/* ══ LEFT PANEL: Real MDL Schema & Foreign Key Explorer ═══════════ */}
        <Col xs={24} lg={10}>
          <div
            style={{
              height: '100%',
              minHeight: 620,
              background: 'var(--openarp-surface)',
              border: '1px solid var(--openarp-border)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Left Panel Header */}
            <div
              style={{
                padding: '12px 16px',
                background: 'var(--openarp-surface-secondary)',
                borderBottom: '1px solid var(--openarp-border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Space size={8}>
                <DatabaseOutlined style={{ color: 'var(--openarp-primary)' }} />
                <Text strong style={{ fontSize: 13 }}>
                  真实 MDL 本体与数据库集合
                </Text>
                <Badge
                  count={resolvedModels.length}
                  showZero
                  style={{ backgroundColor: 'var(--openarp-primary)' }}
                />
              </Space>
              <Tag style={{ margin: 0, fontSize: 11 }}>
                外键关系 {resolvedRelationships.length} 条
              </Tag>
            </div>

            {/* Left Panel Body */}
            <div
              style={{
                flex: 1,
                padding: 14,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              {schemaError && (
                <Alert
                  type="warning"
                  showIcon
                  message="MDL Schema 加载提示"
                  description={schemaError}
                  action={
                    <Button size="small" onClick={loadSchemaAndCollections}>
                      重试
                    </Button>
                  }
                />
              )}

              {schemaLoading ? (
                <div style={{ padding: 48, textAlign: 'center' }}>
                  <Spin />
                  <div style={{ marginTop: 10, fontSize: 12, color: 'var(--openarp-text-secondary)' }}>
                    正在拉取 /api/ai/semantic/schema 与 /api/collections...
                  </div>
                </div>
              ) : resolvedModels.length === 0 ? (
                <div style={{ padding: '40px 16px', textAlign: 'center' }}>
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={
                      <div>
                        <Text strong style={{ display: 'block', marginBottom: 6 }}>
                          暂无已同步的 MDL 实体模型
                        </Text>
                        <Text style={{ fontSize: 12, color: 'var(--openarp-text-secondary)' }}>
                          当前数据库集合或语义引擎尚无实体定义，请先从数据库同步 MDL Schema 或前往数据源接入。
                        </Text>
                      </div>
                    }
                  >
                    <Space wrap>
                      <Button
                        type="primary"
                        icon={<SyncOutlined />}
                        loading={syncingSchema}
                        onClick={handleSyncFromDb}
                      >
                        从数据库同步 MDL Schema
                      </Button>
                      <Button
                        icon={<ApiOutlined />}
                        onClick={() => navigate('/admin/data-sources')}
                      >
                        前往配置数据源
                      </Button>
                    </Space>
                  </Empty>
                </div>
              ) : (
                <>
                  {/* MDL Entities Collapse */}
                  <div>
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: 'var(--openarp-text-tertiary)',
                        textTransform: 'uppercase',
                        display: 'block',
                        marginBottom: 8,
                      }}
                    >
                      MDL 实体模型映射 ({resolvedModels.length})
                    </Text>
                    <Collapse
                      size="small"
                      defaultActiveKey={resolvedModels.slice(0, 2).map((m) => m.name)}
                      items={resolvedModels.map((model) => ({
                        key: model.name,
                        label: (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                            <Space size={6}>
                              <Text strong style={{ fontSize: 12, fontFamily: 'monospace' }}>
                                {model.name}
                              </Text>
                              {model.description && model.description !== model.name && (
                                <Text style={{ fontSize: 11, color: 'var(--openarp-text-secondary)' }}>
                                  {model.description}
                                </Text>
                              )}
                            </Space>
                            <Tag style={{ margin: 0, fontSize: 10 }}>
                              {model.columns?.length || 0} 字段
                            </Tag>
                          </div>
                        ),
                        children: (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {(model.columns || []).length === 0 ? (
                              <Text style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)' }}>
                                暂无字段定义
                              </Text>
                            ) : (
                              model.columns.map((col) => {
                                const isPk = Boolean(col.primaryKey || col.isPk || col.name === model.primaryKey);
                                const isFk = Boolean(col.isFk || col.target);
                                return (
                                  <div
                                    key={col.name}
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      padding: '4px 8px',
                                      borderRadius: 6,
                                      background: 'var(--openarp-surface-secondary)',
                                      border: '1px solid var(--openarp-border-subtle)',
                                      fontSize: 11,
                                    }}
                                  >
                                    <Space size={6}>
                                      {isPk && (
                                        <Tooltip title="Primary Key">
                                          <KeyOutlined style={{ color: '#f59e0b' }} />
                                        </Tooltip>
                                      )}
                                      {isFk && (
                                        <Tooltip title={`Foreign Key -> ${col.target || 'related'}`}>
                                          <LinkOutlined style={{ color: '#10b981' }} />
                                        </Tooltip>
                                      )}
                                      <Text style={{ fontFamily: 'monospace', fontWeight: 600, fontSize: 11 }}>
                                        {col.name}
                                      </Text>
                                      {col.target && (
                                        <Tag color="green" style={{ margin: 0, fontSize: 10 }}>
                                          → {col.target}
                                        </Tag>
                                      )}
                                    </Space>
                                    <Tag style={{ margin: 0, fontSize: 10, fontFamily: 'monospace' }}>
                                      {col.type}
                                    </Tag>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        ),
                      }))}
                    />
                  </div>

                  {/* Foreign Key & Semantic Relationships */}
                  <div>
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: 'var(--openarp-text-tertiary)',
                        textTransform: 'uppercase',
                        display: 'block',
                        marginBottom: 8,
                      }}
                    >
                      外键与语义拓扑关系 ({resolvedRelationships.length})
                    </Text>
                    {resolvedRelationships.length === 0 ? (
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: 6,
                          background: 'var(--openarp-surface-secondary)',
                          border: '1px dashed var(--openarp-border)',
                          fontSize: 11,
                          color: 'var(--openarp-text-tertiary)',
                        }}
                      >
                        当前 MDL Schema 暂无显式外键关系
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {resolvedRelationships.map((rel, idx) => (
                          <div
                            key={rel.name || idx}
                            style={{
                              padding: '8px 10px',
                              borderRadius: 6,
                              background: 'var(--openarp-surface-secondary)',
                              border: '1px solid var(--openarp-border-subtle)',
                              fontSize: 11,
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <Space size={6}>
                                <LinkOutlined style={{ color: 'var(--openarp-primary)' }} />
                                <Text strong style={{ fontSize: 11, fontFamily: 'monospace' }}>
                                  {(rel.models || []).join(' ↔ ')}
                                </Text>
                              </Space>
                              {rel.joinType && (
                                <Tag color="blue" style={{ margin: 0, fontSize: 10 }}>
                                  {rel.joinType}
                                </Tag>
                              )}
                            </div>
                            {rel.condition && (
                              <div
                                style={{
                                  marginTop: 4,
                                  fontFamily: 'monospace',
                                  fontSize: 10,
                                  color: 'var(--openarp-text-secondary)',
                                }}
                              >
                                {rel.condition}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              <Divider style={{ margin: '4px 0' }} />

              {/* Semantic Ask Verification Probe (/api/ai/semantic/ask) */}
              <div>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: 'var(--openarp-text-tertiary)',
                    textTransform: 'uppercase',
                    display: 'block',
                    marginBottom: 6,
                  }}
                >
                  MDL 语义引擎探针 (Semantic Ask Dry-Run)
                </Text>
                <Space.Compact style={{ width: '100%' }}>
                  <Input
                    size="small"
                    prefix={<SearchOutlined style={{ color: 'var(--openarp-text-tertiary)' }} />}
                    placeholder="用自然语言验证当前 MDL 映射（如：统计高风险客户授信总额）"
                    value={semanticQuery}
                    onChange={(e) => setSemanticQuery(e.target.value)}
                    onPressEnter={handleSemanticAsk}
                  />
                  <Button
                    size="small"
                    type="primary"
                    loading={askingSemantic}
                    onClick={handleSemanticAsk}
                  >
                    验证
                  </Button>
                </Space.Compact>

                {semanticResult && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: 10,
                      borderRadius: 6,
                      background: 'var(--openarp-surface-secondary)',
                      border: '1px solid var(--openarp-border-subtle)',
                      fontSize: 11,
                    }}
                  >
                    {semanticResult.sql && (
                      <pre
                        style={{
                          margin: '0 0 6px',
                          padding: 8,
                          borderRadius: 4,
                          background: isDark ? '#111113' : '#f1f5f9',
                          color: 'var(--openarp-text-primary)',
                          fontSize: 11,
                          overflowX: 'auto',
                        }}
                      >
                        {semanticResult.sql}
                      </pre>
                    )}
                    <Text style={{ fontSize: 11, color: 'var(--openarp-text-secondary)' }}>
                      {semanticResult.answer ||
                        semanticResult.summary ||
                        semanticResult.explanation ||
                        (Array.isArray(semanticResult.rows)
                          ? `Dry-Run 成功，返回 ${semanticResult.rows.length} 行预览数据`
                          : '语义解析完成')}
                    </Text>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Col>

        {/* ══ RIGHT PANEL: Natural Language Constraint Compiler & Diff ════ */}
        <Col xs={24} lg={14}>
          <div
            style={{
              height: '100%',
              minHeight: 620,
              background: 'var(--openarp-surface)',
              border: '1px solid var(--openarp-border)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Right Panel Header */}
            <div
              style={{
                padding: '12px 16px',
                background: 'var(--openarp-surface-secondary)',
                borderBottom: '1px solid var(--openarp-border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <Space size={8}>
                <CodeOutlined style={{ color: '#7c3aed' }} />
                <Text strong style={{ fontSize: 13 }}>
                  自然语言约束编译器 · Git Diff & 形式化求解器
                </Text>
              </Space>

              <Space size={8}>
                {compileResult && (
                  <Tag
                    color={conflicts.length > 0 ? 'error' : 'success'}
                    icon={conflicts.length > 0 ? <CloseCircleOutlined /> : <CheckCircleOutlined />}
                    style={{ margin: 0 }}
                  >
                    Solver: {conflicts.length > 0 ? `${conflicts.length} 冲突阻断` : '0 冲突 (SAT)'}
                  </Tag>
                )}
                {driftReport && (
                  <Tag
                    color={hasBlockingDrift || driftReport.hasDrift ? 'warning' : 'success'}
                    icon={<SafetyCertificateOutlined />}
                    style={{ margin: 0 }}
                  >
                    DriftGuard: {hasBlockingDrift ? '阻断' : driftReport.hasDrift ? '有告警' : '通过'}
                  </Tag>
                )}
              </Space>
            </div>

            {/* Right Panel Body */}
            <div
              style={{
                flex: 1,
                padding: 16,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              {/* Constraint Input Section */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <Text strong style={{ fontSize: 12 }}>
                    输入业务约束规则 / 意图声明
                  </Text>
                  <Space size={6}>
                    <Text style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)' }}>作用域:</Text>
                    <Select
                      size="small"
                      style={{ minWidth: 160 }}
                      value={selectedModelName}
                      onChange={setSelectedModelName}
                      options={[
                        { value: 'all', label: '全局 MDL 域模型' },
                        ...resolvedModels.map((m) => ({
                          value: m.name,
                          label: m.name,
                        })),
                      ]}
                    />
                  </Space>
                </div>

                <TextArea
                  rows={4}
                  value={intentText}
                  onChange={(e) => setIntentText(e.target.value)}
                  placeholder="例如：当采购订单金额超过 ¥500,000 且供应商信用等级低于 B 级时，禁止自动执行放行动作，必须升级至财务总监审批..."
                  style={{
                    fontFamily: 'inherit',
                    borderRadius: 8,
                  }}
                />

                {/* Quick Example Prompt Chips */}
                <div
                  style={{
                    marginTop: 8,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <Space size={6} wrap>
                    <Text style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)' }}>
                      <BulbOutlined /> 快捷示例:
                    </Text>
                    {CONSTRAINT_INTENT_EXAMPLES.map((ex) => (
                      <Tag
                        key={ex.label}
                        style={{
                          cursor: 'pointer',
                          margin: 0,
                          fontSize: 11,
                          borderRadius: 4,
                        }}
                        onClick={() => setIntentText(ex.prompt)}
                      >
                        {ex.label}
                      </Tag>
                    ))}
                  </Space>

                  <Button
                    type="primary"
                    icon={<ThunderboltOutlined />}
                    loading={compiling}
                    onClick={handleCompileDiff}
                    style={{ borderRadius: 6, fontWeight: 600 }}
                  >
                    编译 Diff
                  </Button>
                </div>
              </div>

              {compileError && (
                <Alert
                  type="error"
                  showIcon
                  message="约束编译请求失败"
                  description={compileError}
                />
              )}

              {publishResult && (
                <Alert
                  type="success"
                  showIcon
                  icon={<RocketOutlined />}
                  message={publishResult.message || '增量编译并热发布成功'}
                  description={
                    <Space wrap size={12} style={{ fontSize: 12 }}>
                      {publishResult.version && <span>发布版本: <strong>{publishResult.version}</strong></span>}
                      {publishResult.provenanceHash && (
                        <span>
                          存证 Hash: <code>{publishResult.provenanceHash}</code>
                        </span>
                      )}
                      {typeof publishResult.activeRulesCount === 'number' && (
                        <span>生效约束: {publishResult.activeRulesCount} 条</span>
                      )}
                    </Space>
                  }
                />
              )}

              {/* Git-Style Diff View */}
              <div
                style={{
                  border: '1px solid var(--openarp-border)',
                  borderRadius: 8,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    padding: '8px 12px',
                    background: 'var(--openarp-surface-secondary)',
                    borderBottom: '1px solid var(--openarp-border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Space size={6}>
                    <BranchesOutlined style={{ color: 'var(--openarp-primary)' }} />
                    <Text strong style={{ fontSize: 12 }}>
                      Git 风格约束 Diff 视图
                    </Text>
                  </Space>
                  {compileResult?.compileId && (
                    <Text style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--openarp-text-tertiary)' }}>
                      compileId: {compileResult.compileId}
                    </Text>
                  )}
                </div>

                {compiling ? (
                  <div style={{ padding: 36, textAlign: 'center' }}>
                    <Spin />
                    <div style={{ marginTop: 8, fontSize: 12, color: 'var(--openarp-text-secondary)' }}>
                      正在调用后端约束编译器与 ConstraintSolver 生成增量 Diff...
                    </div>
                  </div>
                ) : !compileResult ? (
                  <div style={{ padding: 28, textAlign: 'center' }}>
                    <Text style={{ fontSize: 12, color: 'var(--openarp-text-tertiary)' }}>
                      在上方输入自然语言业务约束并点击「编译 Diff」，此处将实时呈现由后端返回的真实约束 Diff（+ 新增 / - 变更）。
                    </Text>
                  </div>
                ) : gitDiffLines.length === 0 ? (
                  <div style={{ padding: 24, textAlign: 'center' }}>
                    <Text style={{ fontSize: 12, color: 'var(--openarp-text-secondary)' }}>
                      {compileResult.summary || '编译完成，当前意图未产生结构性 Diff 变更。'}
                    </Text>
                  </div>
                ) : (
                  <div
                    style={{
                      fontFamily: "'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace",
                      fontSize: 12,
                      lineHeight: 1.6,
                      maxHeight: 260,
                      overflowY: 'auto',
                      background: isDark ? '#111113' : '#fafafa',
                    }}
                  >
                    {compileResult.summary && (
                      <div
                        style={{
                          padding: '6px 12px',
                          borderBottom: '1px solid var(--openarp-border-subtle)',
                          fontFamily: 'inherit',
                          fontSize: 11,
                          color: 'var(--openarp-text-secondary)',
                        }}
                      >
                        {compileResult.summary}
                      </div>
                    )}
                    {gitDiffLines.map((line, idx) => {
                      const bg =
                        line.type === 'add'
                          ? diffColors.addBg
                          : line.type === 'remove'
                          ? diffColors.removeBg
                          : line.type === 'hunk'
                          ? diffColors.hunkBg
                          : 'transparent';
                      const color =
                        line.type === 'add'
                          ? diffColors.addText
                          : line.type === 'remove'
                          ? diffColors.removeText
                          : line.type === 'hunk'
                          ? diffColors.hunkText
                          : 'var(--openarp-text-secondary)';
                      const prefixIcon =
                        line.type === 'add' ? (
                          <PlusOutlined style={{ fontSize: 10, marginRight: 8 }} />
                        ) : line.type === 'remove' ? (
                          <MinusOutlined style={{ fontSize: 10, marginRight: 8 }} />
                        ) : null;

                      return (
                        <div
                          key={idx}
                          style={{
                            padding: '3px 12px',
                            background: bg,
                            color,
                            display: 'flex',
                            alignItems: 'flex-start',
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                          }}
                        >
                          <span style={{ userSelect: 'none', flexShrink: 0, width: 18 }}>
                            {prefixIcon || (line.type === 'hunk' ? '' : ' ')}
                          </span>
                          <span>{line.text}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* ConstraintSolver Conflicts & SemanticDriftGuard Panels */}
              {compileResult && (
                <Row gutter={[12, 12]}>
                  {/* ConstraintSolver */}
                  <Col xs={24} md={12}>
                    <div
                      style={{
                        height: '100%',
                        padding: 12,
                        borderRadius: 8,
                        background: 'var(--openarp-surface-secondary)',
                        border:
                          conflicts.length > 0
                            ? '1px solid #ef4444'
                            : '1px solid var(--openarp-border-subtle)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <Space size={6}>
                          <SafetyCertificateOutlined
                            style={{ color: conflicts.length > 0 ? '#ef4444' : '#10b981' }}
                          />
                          <Text strong style={{ fontSize: 12 }}>
                            ConstraintSolver 冲突检测
                          </Text>
                        </Space>
                        <Tag color={conflicts.length > 0 ? 'error' : 'success'} style={{ margin: 0, fontSize: 10 }}>
                          {conflicts.length} 项
                        </Tag>
                      </div>

                      {conflicts.length === 0 ? (
                        <Text style={{ fontSize: 11, color: '#10b981' }}>
                          ✓ 形式化约束求解通过：无数学互斥、死锁或阴影覆盖规则，允许热发布。
                        </Text>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          <Alert
                            type="error"
                            showIcon
                            message="检测到约束冲突，已禁止发布"
                            style={{ padding: '6px 10px', fontSize: 11 }}
                          />
                          {conflicts.map((c, idx) => (
                            <div
                              key={idx}
                              style={{
                                padding: '8px 10px',
                                borderRadius: 6,
                                background: 'var(--openarp-surface)',
                                border: '1px solid rgba(239,68,68,0.35)',
                                fontSize: 11,
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                                <Text strong style={{ fontFamily: 'monospace', fontSize: 11 }}>
                                  {c.ruleA} × {c.ruleB}
                                </Text>
                                <Tag color="error" style={{ margin: 0, fontSize: 10 }}>
                                  {c.conflictType} ({c.severity})
                                </Tag>
                              </div>
                              <div style={{ color: 'var(--openarp-text-secondary)', marginBottom: 6 }}>
                                {c.description}
                              </div>
                              {c.suggestedFix && (
                                <div
                                  style={{
                                    padding: '6px 8px',
                                    borderRadius: 4,
                                    background: isDark ? 'rgba(59,130,246,0.12)' : '#eff6ff',
                                    color: isDark ? '#93c5fd' : '#1e40af',
                                  }}
                                >
                                  <div>修正建议: {c.suggestedFix}</div>
                                  <Button
                                    type="link"
                                    size="small"
                                    style={{ padding: 0, height: 'auto', fontSize: 11, marginTop: 2 }}
                                    onClick={() =>
                                      setIntentText((prev) =>
                                        prev ? `${prev}\n[冲突修正]: ${c.suggestedFix}` : c.suggestedFix || '',
                                      )
                                    }
                                  >
                                    采纳建议到编译器输入框 →
                                  </Button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </Col>

                  {/* SemanticDriftGuard */}
                  <Col xs={24} md={12}>
                    <div
                      style={{
                        height: '100%',
                        padding: 12,
                        borderRadius: 8,
                        background: 'var(--openarp-surface-secondary)',
                        border: hasBlockingDrift
                          ? '1px solid #ef4444'
                          : driftReport?.hasDrift
                          ? '1px solid #f59e0b'
                          : '1px solid var(--openarp-border-subtle)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <Space size={6}>
                          <WarningOutlined
                            style={{
                              color: hasBlockingDrift
                                ? '#ef4444'
                                : driftReport?.hasDrift
                                ? '#f59e0b'
                                : '#10b981',
                            }}
                          />
                          <Text strong style={{ fontSize: 12 }}>
                            SemanticDriftGuard 防漂移守卫
                          </Text>
                        </Space>
                        <Tag
                          color={
                            !driftReport
                              ? 'default'
                              : hasBlockingDrift
                              ? 'error'
                              : driftReport.hasDrift
                              ? 'warning'
                              : 'success'
                          }
                          style={{ margin: 0, fontSize: 10 }}
                        >
                          {!driftReport
                            ? '待检测'
                            : hasBlockingDrift
                            ? '阻断'
                            : driftReport.hasDrift
                            ? '存在警告'
                            : '安全'}
                        </Tag>
                      </div>

                      {!driftReport ? (
                        <Text style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)' }}>
                          后端暂未返回 driftReport 详情。
                        </Text>
                      ) : !driftReport.hasDrift &&
                        (!driftReport.warnings || driftReport.warnings.length === 0) &&
                        (!driftReport.violations || driftReport.violations.length === 0) ? (
                        <Text style={{ fontSize: 11, color: '#10b981' }}>
                          ✓ {driftReport.summary || '未检测到核心实体丢失、字段破坏性变更或高危规则降级。'}
                        </Text>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11 }}>
                          {driftReport.summary && (
                            <Text style={{ fontSize: 11, color: 'var(--openarp-text-primary)' }}>
                              {driftReport.summary}
                            </Text>
                          )}
                          {(driftReport.droppedEntities || []).map((ent) => (
                            <Tag key={ent} color="error" style={{ margin: 0 }}>
                              丢失实体: {ent}
                            </Tag>
                          ))}
                          {(driftReport.breakingFieldChanges || []).map((bf, i) => (
                            <div key={i} style={{ color: '#ef4444' }}>
                              • [{bf.entity}.{bf.field}] {bf.issue}
                            </div>
                          ))}
                          {(driftReport.weakenedRules || []).map((wr, i) => (
                            <div key={i} style={{ color: '#f59e0b' }}>
                              • 规则降级 [{wr.code}]: {wr.from} → {wr.to} ({wr.reason})
                            </div>
                          ))}
                          {(driftReport.violations || []).map((v, i) => (
                            <div key={i} style={{ color: v.severity === 'error' ? '#ef4444' : '#f59e0b' }}>
                              • [{v.type}] {v.message}
                            </div>
                          ))}
                          {(driftReport.warnings || []).map((w, i) => (
                            <div key={i} style={{ color: 'var(--openarp-text-secondary)' }}>
                              • {w}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </Col>
                </Row>
              )}
            </div>

            {/* Right Panel Footer: Hot Publish Action */}
            <div
              style={{
                padding: '12px 16px',
                background: 'var(--openarp-surface-secondary)',
                borderTop: '1px solid var(--openarp-border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <Text style={{ fontSize: 11, color: 'var(--openarp-text-secondary)' }}>
                {!compileResult
                  ? '请先运行「编译 Diff」完成约束求解与防漂移校验'
                  : conflicts.length > 0
                  ? '⚠️ 存在冲突规则，请按 ConstraintSolver 建议修正并重新编译后发布'
                  : hasBlockingDrift
                  ? '⚠️ SemanticDriftGuard 检测到破坏性漂移，已禁止热发布'
                  : '✓ 约束求解与防漂移校验均已通过，可执行增量热发布'}
              </Text>

              <Space>
                {compileResult && (
                  <Button
                    size="middle"
                    onClick={() => {
                      setCompileResult(null);
                      setPublishResult(null);
                      setCompileError(null);
                    }}
                  >
                    清空结果
                  </Button>
                )}
                <Tooltip
                  title={
                    !compileResult
                      ? '请先编译 Diff'
                      : conflicts.length > 0
                      ? 'ConstraintSolver 检测到约束冲突，禁止发布'
                      : hasBlockingDrift
                      ? 'SemanticDriftGuard 检测到阻断性漂移，禁止发布'
                      : '增量发布至运行时约束引擎并刷新 MDL'
                  }
                >
                  <Button
                    type="primary"
                    size="middle"
                    icon={<RocketOutlined />}
                    disabled={!canPublish}
                    loading={publishing}
                    onClick={handleHotPublish}
                    style={{ borderRadius: 6, fontWeight: 600 }}
                  >
                    增量编译并热发布
                  </Button>
                </Tooltip>
              </Space>
            </div>
          </div>
        </Col>
      </Row>
    </div>
  );
}
