import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Typography,
  Tag,
  Button,
  Space,
  Input,
  Alert,
  Spin,
  Empty,
  Select,
  Tooltip,
  Tabs,
  Segmented,
  Switch,
  Table,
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
  CheckCircleOutlined,
  BranchesOutlined,
  LinkOutlined,
  KeyOutlined,
  SearchOutlined,
  ReloadOutlined,
  ApiOutlined,
  BulbOutlined,
  EyeOutlined,
  PartitionOutlined,
  FormOutlined,
  TableOutlined,
  ApartmentOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  EditOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';
import { BlueprintErGraph } from '../components/BlueprintErGraph';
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
  const { isDark } = useTheme();
  const intentInputRef = useRef<any>(null);

  // IDE Workspace Controls
  const [explorerSearch, setExplorerSearch] = useState<string>('');
  const [hideSystemTables, setHideSystemTables] = useState<boolean>(true);
  const [explorerCollapsed, setExplorerCollapsed] = useState<boolean>(false);
  const [centerViewMode, setCenterViewMode] = useState<'er' | 'fields'>('er');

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

  // Right Panel Tabs & A2UI Live Preview State (strictly over real compiled/MDL data)
  const [rightTabKey, setRightTabKey] = useState<string>('preview');
  const [previewEntityName, setPreviewEntityName] = useState<string>('');
  const [selectedPreviewAction, setSelectedPreviewAction] = useState<BlueprintAction | null>(null);
  const [previewFormValues, setPreviewFormValues] = useState<Record<string, any>>({});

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
      setRightTabKey('diff');
      setSelectedPreviewAction(null);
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

  // Derived active blueprint topology (strictly from real compiledSpec or MDL/collections, zero mock)
  const activeBlueprintEntities: BlueprintEntity[] = useMemo(() => {
    const compiled = compileResult?.compiledSpec?.entities;
    if (Array.isArray(compiled) && compiled.length > 0) {
      return compiled;
    }
    const baseModels =
      selectedModelName !== 'all'
        ? resolvedModels.filter((m) => m.name === selectedModelName)
        : resolvedModels;
    return baseModels.map((m) => ({
      name: m.name,
      label: m.description || m.name,
      fields: m.columns || [],
      description: m.tableReference ? `表映射: ${m.tableReference}` : undefined,
    }));
  }, [compileResult?.compiledSpec?.entities, resolvedModels, selectedModelName]);

  const activeBlueprintActions: BlueprintAction[] = useMemo(() => {
    const compiled = compileResult?.compiledSpec?.actions;
    return Array.isArray(compiled) ? compiled : [];
  }, [compileResult?.compiledSpec?.actions]);

  const activeBlueprintRules: BlueprintRule[] = useMemo(() => {
    const compiled = compileResult?.compiledSpec?.rules || [];
    const base = mdlSchema.rules || [];
    if (compiled.length === 0) return base;
    const seen = new Set(compiled.map((r) => r.code));
    return [...compiled, ...base.filter((r) => !seen.has(r.code))];
  }, [compileResult?.compiledSpec?.rules, mdlSchema.rules]);

  const conflictingRuleCodes = useMemo(() => {
    const set = new Set<string>();
    conflicts.forEach((c) => {
      if (c.ruleA) set.add(c.ruleA);
      if (c.ruleB) set.add(c.ruleB);
    });
    return set;
  }, [conflicts]);

  const activePreviewEntity: BlueprintEntity | null = useMemo(() => {
    if (activeBlueprintEntities.length === 0) return null;
    if (previewEntityName) {
      const found = activeBlueprintEntities.find((e) => e.name === previewEntityName);
      if (found) return found;
    }
    return activeBlueprintEntities[0];
  }, [activeBlueprintEntities, previewEntityName]);

  const parsedPreviewFields: MdlColumn[] = useMemo(() => {
    if (!activePreviewEntity) return [];
    const raw = activePreviewEntity.fields;
    if (Array.isArray(raw)) {
      return raw.map((f: any) =>
        typeof f === 'string'
          ? { name: f, type: 'string' }
          : {
              name: f.name || f.field || String(f),
              type: f.type || 'string',
              description: f.description || f.label || f.title,
              primaryKey: Boolean(f.primaryKey || f.isPk),
              isFk: Boolean(f.isFk || f.target),
              target: f.target,
              required: Boolean(f.required),
            },
      );
    }
    if (typeof raw === 'string' && raw.trim()) {
      return raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name) => ({ name, type: 'string' }));
    }
    return [];
  }, [activePreviewEntity]);


  const SYSTEM_TABLE_SET = useMemo(
    () =>
      new Set([
        "collections",
        "fields",
        "users",
        "roles",
        "permissions",
        "roles_permissions",
        "users_roles",
        "migrations",
        "audit_logs",
        "system_settings",
        "ui_schemas",
        "attachments",
        "jobs",
        "sessions",
        "tokens",
      ]),
    [],
  );

  const explorerModels = useMemo(() => {
    const q = explorerSearch.trim().toLowerCase();
    return resolvedModels.filter((m) => {
      if (hideSystemTables && SYSTEM_TABLE_SET.has(m.name.toLowerCase())) {
        return false;
      }
      if (q) {
        return (
          m.name.toLowerCase().includes(q) ||
          (m.description || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [resolvedModels, explorerSearch, hideSystemTables, SYSTEM_TABLE_SET]);

  const inspectedModel: MdlModel | null = useMemo(() => {
    if (selectedModelName !== "all") {
      return resolvedModels.find((m) => m.name === selectedModelName) || null;
    }
    return explorerModels[0] || resolvedModels[0] || null;
  }, [selectedModelName, resolvedModels, explorerModels]);

  const handleSelectModel = useCallback((name: string) => {
    setSelectedModelName(name);
    if (name !== "all") {
      setPreviewEntityName(name);
    }
  }, []);

  const handleStartConstraintForModel = useCallback((modelName: string) => {
    setSelectedModelName(modelName);
    setIntentText((prev) =>
      prev.trim()
        ? prev
        : `针对 ${modelName} 模型：`,
    );
    setTimeout(() => {
      intentInputRef.current?.focus();
    }, 40);
  }, []);

  const handleProbeSemanticForModel = useCallback((modelName: string) => {
    setSelectedModelName(modelName);
    setSemanticQuery(`查询 ${modelName} 最近 10 条核心业务记录与关联汇总`);
    setRightTabKey("semantic");
  }, []);

  return (
    <div
      style={{
        height: "100%",
        minHeight: 520,
        display: "flex",
        flexDirection: "column",
        gap: 8,
        color: "var(--openarp-text-primary)",
      }}
    >
      {/* ─── 1. Compact 38px Studio Context Bar ───────────────────────────── */}
      <div
        style={{
          height: 38,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <CodeOutlined style={{ color: "#3b82f6", fontSize: 15 }} />
          <Text strong style={{ fontSize: 14, color: "var(--openarp-text-primary)", whiteSpace: "nowrap" }}>
            架构师蓝图编译器
          </Text>
          <Tag color="geekblue" style={{ margin: 0, borderRadius: 4, fontSize: 11 }}>
            Studio IDE
          </Tag>
          <Tag color="purple" style={{ margin: 0, borderRadius: 4, fontSize: 11, textTransform: "uppercase" }}>
            {activePersona}
          </Tag>
          {mdlSchema.version && (
            <Tag style={{ margin: 0, fontFamily: "monospace", fontSize: 11 }}>
              {mdlSchema.version}
            </Tag>
          )}
          <Text style={{ fontSize: 11, color: "var(--openarp-text-tertiary)", whiteSpace: "nowrap" }}>
            {resolvedModels.length} 模型 · {resolvedRelationships.length} 关联 · {activeBlueprintRules.length} 规则
          </Text>
        </div>

        <Space size={6} style={{ flexShrink: 0 }}>
          <Button
            size="small"
            icon={<ReloadOutlined />}
            loading={schemaLoading}
            onClick={loadSchemaAndCollections}
            style={{ borderRadius: 6, fontSize: 12 }}
          >
            刷新 MDL
          </Button>
          <Button
            size="small"
            type="primary"
            ghost
            icon={<SyncOutlined spin={syncingSchema} />}
            loading={syncingSchema}
            onClick={handleSyncFromDb}
            style={{ borderRadius: 6, fontSize: 12 }}
          >
            同步数据库 Schema
          </Button>
        </Space>
      </div>

      {/* ─── 2. Docked Full-Width IDE Intent Command Bar ──────────────────── */}
      <div
        style={{
          background: "var(--openarp-surface)",
          border: "1px solid var(--openarp-border)",
          borderRadius: 8,
          padding: "8px 12px",
          display: "flex",
          flexDirection: "column",
          gap: 6,
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Select
            size="small"
            value={selectedModelName}
            onChange={handleSelectModel}
            style={{ width: 185, flexShrink: 0 }}
            options={[
              { value: "all", label: "全局域模型 (All)" },
              ...resolvedModels.map((m) => ({
                value: m.name,
                label: m.name,
              })),
            ]}
          />
          <Input
            ref={intentInputRef}
            size="small"
            value={intentText}
            onChange={(e) => setIntentText(e.target.value)}
            onPressEnter={() => handleCompileDiff()}
            placeholder="输入修改意图或业务约束（Enter 编译）：例如「对金额超过 ¥500,000 的采购订单强制触发财务总监双签」..."
            style={{
              flex: 1,
              borderRadius: 6,
              fontSize: 12.5,
              background: "var(--openarp-surface-secondary)",
            }}
            allowClear
          />
          <Button
            size="small"
            type="primary"
            icon={<ThunderboltOutlined />}
            loading={compiling}
            onClick={handleCompileDiff}
            style={{ borderRadius: 6, fontWeight: 600, flexShrink: 0, paddingInline: 14 }}
          >
            {compiling ? "编译中..." : "编译差异 (Compile Diff)"}
          </Button>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <Text style={{ fontSize: 11, color: "var(--openarp-text-tertiary)" }}>
              <BulbOutlined /> 快捷约束模板:
            </Text>
            {CONSTRAINT_INTENT_EXAMPLES.map((ex) => (
              <Tag
                key={ex.label}
                onClick={() => {
                  setIntentText(ex.prompt);
                  intentInputRef.current?.focus();
                }}
                style={{
                  margin: 0,
                  cursor: "pointer",
                  fontSize: 11,
                  borderRadius: 4,
                  background: "var(--openarp-surface-secondary)",
                }}
              >
                + {ex.label}
              </Tag>
            ))}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {compileError && (
              <Text type="danger" style={{ fontSize: 11 }}>
                编译异常: {compileError}
              </Text>
            )}
            {compileResult && (
              <Space size={4}>
                <Tag color={conflicts.length > 0 ? "error" : "success"} style={{ margin: 0, fontSize: 11 }}>
                  {conflicts.length > 0 ? `冲突 ${conflicts.length} 项` : "ConstraintSolver 通过"}
                </Tag>
                <Tag color={hasBlockingDrift ? "error" : "blue"} style={{ margin: 0, fontSize: 11 }}>
                  {hasBlockingDrift ? "存在破坏性漂移" : "防漂移通过"}
                </Tag>
              </Space>
            )}
          </div>
        </div>
      </div>

      {schemaError && (
        <Alert
          type="error"
          showIcon
          banner
          message={schemaError}
          action={
            <Button size="small" onClick={loadSchemaAndCollections}>
              重试
            </Button>
          }
        />
      )}

      {/* ─── 3. 3-Pane IDE Workspace ──────────────────────────────────────── */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          gap: 10,
          overflow: "hidden",
        }}
      >
        {/* ══ PANE 1: Left MDL Model Explorer ═════════════════════════════ */}
        <div
          style={{
            width: explorerCollapsed ? 42 : 228,
            flexShrink: 0,
            background: "var(--openarp-surface)",
            border: "1px solid var(--openarp-border)",
            borderRadius: 8,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            transition: "width 0.18s ease",
          }}
        >
          <div
            style={{
              height: 36,
              padding: explorerCollapsed ? "0 8px" : "0 10px",
              borderBottom: "1px solid var(--openarp-border)",
              background: "var(--openarp-surface-secondary)",
              display: "flex",
              alignItems: "center",
              justifyContent: explorerCollapsed ? "center" : "space-between",
              flexShrink: 0,
            }}
          >
            {!explorerCollapsed && (
              <Text strong style={{ fontSize: 12 }}>
                MDL 模型 ({explorerModels.length})
              </Text>
            )}
            <Tooltip title={explorerCollapsed ? "展开模型浏览器" : "收起模型浏览器"}>
              <Button
                type="text"
                size="small"
                icon={explorerCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                onClick={() => setExplorerCollapsed((v) => !v)}
              />
            </Tooltip>
          </div>

          {!explorerCollapsed && (
            <>
              <div
                style={{
                  padding: "8px 8px 6px",
                  borderBottom: "1px solid var(--openarp-border-subtle)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  flexShrink: 0,
                }}
              >
                <Input
                  size="small"
                  prefix={<SearchOutlined style={{ color: "var(--openarp-text-tertiary)" }} />}
                  placeholder="筛选实体表..."
                  value={explorerSearch}
                  onChange={(e) => setExplorerSearch(e.target.value)}
                  allowClear
                />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ fontSize: 11, color: "var(--openarp-text-secondary)" }}>
                    隐藏系统底层表
                  </Text>
                  <Switch
                    size="small"
                    checked={hideSystemTables}
                    onChange={setHideSystemTables}
                  />
                </div>
              </div>

              <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 6 }}>
                <div
                  onClick={() => handleSelectModel("all")}
                  style={{
                    padding: "6px 8px",
                    borderRadius: 6,
                    cursor: "pointer",
                    marginBottom: 4,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    background:
                      selectedModelName === "all"
                        ? isDark
                          ? "rgba(59,130,246,0.18)"
                          : "#eff6ff"
                        : "transparent",
                    color: selectedModelName === "all" ? "#3b82f6" : "var(--openarp-text-primary)",
                    fontSize: 12,
                    fontWeight: selectedModelName === "all" ? 600 : 500,
                  }}
                >
                  <span>🌐 全部业务全景</span>
                  <span style={{ fontSize: 11, opacity: 0.7 }}>{explorerModels.length}</span>
                </div>

                {schemaLoading ? (
                  <div style={{ padding: 24, textAlign: "center" }}>
                    <Spin size="small" />
                  </div>
                ) : (
                  explorerModels.map((m) => {
                    const isSelected = selectedModelName === m.name;
                    const ruleCount = activeBlueprintRules.filter((r) =>
                      r.relatedEntities?.includes(m.name),
                    ).length;
                    return (
                      <div
                        key={m.name}
                        onClick={() => handleSelectModel(m.name)}
                        style={{
                          padding: "6px 8px",
                          borderRadius: 6,
                          cursor: "pointer",
                          marginBottom: 2,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 6,
                          background: isSelected
                            ? isDark
                              ? "rgba(59,130,246,0.18)"
                              : "#eff6ff"
                            : "transparent",
                          borderLeft: isSelected ? "2px solid #3b82f6" : "2px solid transparent",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                          <DatabaseOutlined
                            style={{
                              fontSize: 11,
                              color: isSelected ? "#3b82f6" : "var(--openarp-text-tertiary)",
                              flexShrink: 0,
                            }}
                          />
                          <Text
                            ellipsis
                            style={{
                              fontSize: 12,
                              fontFamily: "monospace",
                              fontWeight: isSelected ? 600 : 400,
                              color: isSelected ? "#3b82f6" : "var(--openarp-text-primary)",
                            }}
                          >
                            {m.name}
                          </Text>
                        </div>
                        <Space size={4} style={{ flexShrink: 0 }}>
                          {ruleCount > 0 && (
                            <span
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: "50%",
                                background: "#8b5cf6",
                                display: "inline-block",
                              }}
                              title={`${ruleCount} 条规则`}
                            />
                          )}
                          <Text style={{ fontSize: 10, color: "var(--openarp-text-tertiary)", fontFamily: "monospace" }}>
                            {m.columns?.length || 0}
                          </Text>
                        </Space>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>

        {/* ══ PANE 2: Center Visual ER Graph & Entity Inspector ═══════════ */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            background: "var(--openarp-surface)",
            border: "1px solid var(--openarp-border)",
            borderRadius: 8,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          {/* Center Toolbar */}
          <div
            style={{
              height: 38,
              padding: "0 12px",
              borderBottom: "1px solid var(--openarp-border)",
              background: "var(--openarp-surface-secondary)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              flexShrink: 0,
            }}
          >
            <Segmented
              size="small"
              value={centerViewMode}
              onChange={(v) => setCenterViewMode(v as "er" | "fields")}
              options={[
                {
                  value: "er",
                  label: (
                    <Space size={4}>
                      <ApartmentOutlined />
                      <span>ER 关系图谱</span>
                    </Space>
                  ),
                },
                {
                  value: "fields",
                  label: (
                    <Space size={4}>
                      <TableOutlined />
                      <span>字段与规则明细</span>
                    </Space>
                  ),
                },
              ]}
            />

            {inspectedModel && (
              <Space size={6}>
                <Tag color="blue" style={{ margin: 0, fontFamily: "monospace", fontSize: 11 }}>
                  当前聚焦: {inspectedModel.name}
                </Tag>
                <Button
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => handleStartConstraintForModel(inspectedModel.name)}
                  style={{ fontSize: 11 }}
                >
                  为此表添加约束
                </Button>
                <Button
                  size="small"
                  icon={<SearchOutlined />}
                  onClick={() => handleProbeSemanticForModel(inspectedModel.name)}
                  style={{ fontSize: 11 }}
                >
                  语义查数
                </Button>
              </Space>
            )}
          </div>

          {/* Center Body */}
          <div style={{ flex: 1, minHeight: 0, overflow: "hidden", position: "relative" }}>
            {centerViewMode === "er" ? (
              <BlueprintErGraph
                models={explorerModels}
                relationships={resolvedRelationships}
                rules={activeBlueprintRules}
                selectedModelName={selectedModelName}
                onSelectModel={handleSelectModel}
                isDark={isDark}
              />
            ) : !inspectedModel ? (
              <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Empty description="请在左侧选择一个实体模型" />
              </div>
            ) : (
              <div style={{ height: "100%", overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <Text strong style={{ fontSize: 14, fontFamily: "monospace" }}>
                      {inspectedModel.name}
                    </Text>
                    {inspectedModel.description && (
                      <Text style={{ fontSize: 12, color: "var(--openarp-text-secondary)", marginLeft: 8 }}>
                        {inspectedModel.description}
                      </Text>
                    )}
                  </div>
                  <Tag style={{ margin: 0, fontSize: 11 }}>
                    {inspectedModel.columns?.length || 0} 字段
                  </Tag>
                </div>

                <Table
                  size="small"
                  pagination={false}
                  rowKey="name"
                  dataSource={inspectedModel.columns || []}
                  columns={[
                    {
                      title: "字段名",
                      dataIndex: "name",
                      key: "name",
                      render: (name: string, col: MdlColumn) => (
                        <Space size={4}>
                          {Boolean(col.primaryKey || col.isPk || name === "id") && (
                            <KeyOutlined style={{ color: "#f59e0b", fontSize: 11 }} />
                          )}
                          {Boolean(col.isFk || col.target) && (
                            <LinkOutlined style={{ color: "#3b82f6", fontSize: 11 }} />
                          )}
                          <Text style={{ fontFamily: "monospace", fontSize: 12 }}>{name}</Text>
                        </Space>
                      ),
                    },
                    {
                      title: "类型",
                      dataIndex: "type",
                      key: "type",
                      width: 110,
                      render: (t: string) => (
                        <Tag style={{ margin: 0, fontFamily: "monospace", fontSize: 11 }}>{t}</Tag>
                      ),
                    },
                    {
                      title: "外键映射",
                      dataIndex: "target",
                      key: "target",
                      width: 140,
                      render: (target?: string) =>
                        target ? (
                          <Tag color="blue" style={{ margin: 0, fontFamily: "monospace", fontSize: 11 }}>
                            → {target}
                          </Tag>
                        ) : (
                          <Text style={{ color: "var(--openarp-text-tertiary)", fontSize: 11 }}>—</Text>
                        ),
                    },
                    {
                      title: "语义说明",
                      dataIndex: "description",
                      key: "description",
                      render: (desc?: string) => (
                        <Text style={{ fontSize: 11.5, color: "var(--openarp-text-secondary)" }}>
                          {desc || "—"}
                        </Text>
                      ),
                    },
                  ]}
                />

                {/* Active Rules for this Entity */}
                <div>
                  <Text strong style={{ fontSize: 12, display: "block", marginBottom: 6 }}>
                    <SafetyCertificateOutlined style={{ color: "#8b5cf6", marginRight: 6 }} />
                    关联业务约束规则
                  </Text>
                  {activeBlueprintRules.filter(
                    (r) => !r.relatedEntities || r.relatedEntities.includes(inspectedModel.name),
                  ).length === 0 ? (
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 6,
                        border: "1px dashed var(--openarp-border)",
                        fontSize: 12,
                        color: "var(--openarp-text-tertiary)",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <span>该实体暂未绑定专属业务约束</span>
                      <Button
                        size="small"
                        type="link"
                        onClick={() => handleStartConstraintForModel(inspectedModel.name)}
                      >
                        立即通过自然语言添加 →
                      </Button>
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {activeBlueprintRules
                        .filter((r) => !r.relatedEntities || r.relatedEntities.includes(inspectedModel.name))
                        .map((rule) => (
                          <div
                            key={rule.code}
                            style={{
                              padding: "8px 10px",
                              borderRadius: 6,
                              border: "1px solid var(--openarp-border)",
                              background: "var(--openarp-surface-secondary)",
                              fontSize: 12,
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
                              <Text strong style={{ fontFamily: "monospace", fontSize: 11.5 }}>
                                {rule.code}
                              </Text>
                              <Tag color={rule.severity === "error" ? "red" : "orange"} style={{ margin: 0, fontSize: 10 }}>
                                {rule.severity}
                              </Tag>
                            </div>
                            <Text style={{ fontSize: 11.5, color: "var(--openarp-text-secondary)" }}>
                              {rule.desc}
                            </Text>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ══ PANE 3: Right Workbench (A2UI Preview / Diff / Semantic SQL) ═ */}
        <div
          style={{
            width: 430,
            flexShrink: 0,
            background: "var(--openarp-surface)",
            border: "1px solid var(--openarp-border)",
            borderRadius: 8,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <Tabs
            activeKey={rightTabKey}
            onChange={setRightTabKey}
            size="small"
            tabBarStyle={{
              margin: 0,
              padding: "0 12px",
              background: "var(--openarp-surface-secondary)",
              borderBottom: "1px solid var(--openarp-border)",
              height: 38,
            }}
            style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
            items={[
              {
                key: "preview",
                label: (
                  <span>
                    <EyeOutlined /> A2UI 实时预览
                  </span>
                ),
                children: (
                  <div style={{ height: "calc(100vh - 265px)", overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
                    {activeBlueprintEntities.length === 0 ? (
                      <Empty description="暂无可预览的实体模型" />
                    ) : (
                      <>
                        {/* Entity Selector + Quick Stats */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                          <Select
                            size="small"
                            style={{ flex: 1 }}
                            value={activePreviewEntity?.name}
                            onChange={(val) => setPreviewEntityName(val)}
                            options={activeBlueprintEntities.map((e) => ({
                              value: e.name,
                              label: `${e.label || e.name} (${e.name})`,
                            }))}
                          />
                          <Tag color="geekblue" style={{ margin: 0, fontSize: 11 }}>
                            {compileResult?.compiledSpec ? "已编译预览" : "当前 MDL 预览"}
                          </Tag>
                        </div>

                        {/* Interactive A2UI Form Card */}
                        {activePreviewEntity && (
                          <div
                            style={{
                              border: "1px solid var(--openarp-border)",
                              borderRadius: 8,
                              padding: 12,
                              background: "var(--openarp-surface-secondary)",
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                              <Text strong style={{ fontSize: 12.5 }}>
                                <FormOutlined style={{ marginRight: 6, color: "#3b82f6" }} />
                                {activePreviewEntity.label || activePreviewEntity.name} · 交互表单预览
                              </Text>
                              <Text style={{ fontSize: 11, color: "var(--openarp-text-tertiary)", fontFamily: "monospace" }}>
                                {parsedPreviewFields.length} 字段
                              </Text>
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                              {parsedPreviewFields.slice(0, 6).map((f) => (
                                <div key={f.name}>
                                  <Text style={{ fontSize: 11, color: "var(--openarp-text-secondary)", display: "block", marginBottom: 2 }}>
                                    {f.description || f.name}
                                    {f.required && <span style={{ color: "#ef4444" }}> *</span>}
                                  </Text>
                                  <Input
                                    size="small"
                                    placeholder={`${f.type}${f.target ? " → " + f.target : ""}`}
                                    value={previewFormValues[f.name] ?? ""}
                                    onChange={(e) =>
                                      setPreviewFormValues((prev) => ({ ...prev, [f.name]: e.target.value }))
                                    }
                                    style={{ fontSize: 11.5 }}
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Actions Preview */}
                        {activeBlueprintActions.length > 0 && (
                          <div>
                            <Text strong style={{ fontSize: 12, display: "block", marginBottom: 6 }}>
                              <PartitionOutlined style={{ marginRight: 6, color: "#6366f1" }} />
                              可执行动作与风控分级 ({activeBlueprintActions.length})
                            </Text>
                            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                              {activeBlueprintActions.map((act) => (
                                <div
                                  key={act.name}
                                  onClick={() => setSelectedPreviewAction(act)}
                                  style={{
                                    padding: "8px 10px",
                                    borderRadius: 6,
                                    cursor: "pointer",
                                    border:
                                      selectedPreviewAction?.name === act.name
                                        ? "1px solid #3b82f6"
                                        : "1px solid var(--openarp-border)",
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                  }}
                                >
                                  <div>
                                    <Text strong style={{ fontSize: 12 }}>{act.label || act.name}</Text>
                                    {act.description && (
                                      <Text style={{ fontSize: 11, color: "var(--openarp-text-secondary)", display: "block" }}>
                                        {act.description}
                                      </Text>
                                    )}
                                  </div>
                                  <Tag
                                    color={act.riskLevel === "high" ? "red" : act.riskLevel === "medium" ? "orange" : "green"}
                                    style={{ margin: 0, fontSize: 10 }}
                                  >
                                    {act.riskLevel}
                                  </Tag>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Active Rules Preview */}
                        <div>
                          <Text strong style={{ fontSize: 12, display: "block", marginBottom: 6 }}>
                            <SafetyCertificateOutlined style={{ marginRight: 6, color: "#10b981" }} />
                            生效约束规则 ({activeBlueprintRules.length})
                          </Text>
                          {activeBlueprintRules.length === 0 ? (
                            <Text style={{ fontSize: 11.5, color: "var(--openarp-text-tertiary)" }}>
                              暂无约束规则，可在上方命令栏输入自然语言生成。
                            </Text>
                          ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                              {activeBlueprintRules.slice(0, 6).map((rule) => (
                                <div
                                  key={rule.code}
                                  style={{
                                    padding: "6px 10px",
                                    borderRadius: 6,
                                    border: conflictingRuleCodes.has(rule.code)
                                      ? "1px solid #ef4444"
                                      : "1px solid var(--openarp-border)",
                                    fontSize: 11.5,
                                  }}
                                >
                                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                                    <Text strong style={{ fontFamily: "monospace", fontSize: 11 }}>{rule.code}</Text>
                                    <Tag color={rule.severity === "error" ? "red" : "orange"} style={{ margin: 0, fontSize: 10 }}>
                                      {rule.severity}
                                    </Tag>
                                  </div>
                                  <Text style={{ fontSize: 11, color: "var(--openarp-text-secondary)" }}>
                                    {rule.desc}
                                  </Text>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                ),
              },
              {
                key: "diff",
                label: (
                  <span>
                    <BranchesOutlined /> 编译 Diff & 冲突
                  </span>
                ),
                children: (
                  <div style={{ height: "calc(100vh - 265px)", overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
                    {publishResult && (
                      <Alert
                        type="success"
                        showIcon
                        message={publishResult.message || "热发布成功"}
                        description={
                          <Text style={{ fontSize: 11, fontFamily: "monospace" }}>
                            {publishResult.version ? `v${publishResult.version} · ` : ""}
                            {publishResult.provenanceHash ? `Hash: ${publishResult.provenanceHash.slice(0, 16)}...` : ""}
                          </Text>
                        }
                      />
                    )}

                    {!compileResult ? (
                      <div
                        style={{
                          padding: 16,
                          borderRadius: 8,
                          border: "1px dashed var(--openarp-border)",
                          background: "var(--openarp-surface-secondary)",
                        }}
                      >
                        <Text strong style={{ fontSize: 13, display: "block", marginBottom: 8 }}>
                          如何修改架构蓝图？
                        </Text>
                        <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12, color: "var(--openarp-text-secondary)" }}>
                          <div>1. 在左侧列表或中间 <b>ER 关系图谱</b> 中点击要修改的业务表；</div>
                          <div>2. 点击「<b>为此表添加约束</b>」或在上方命令栏输入修改意图；</div>
                          <div>3. 点击「<b>编译差异</b>」查看 Git Diff、冲突求解与防漂移校验，通过后一键热发布。</div>
                        </div>
                      </div>
                    ) : (
                      <>
                        {compileResult.summary && (
                          <Alert type="info" showIcon message={compileResult.summary} />
                        )}

                        {conflicts.length > 0 && (
                          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            <Text strong style={{ fontSize: 12, color: "#ef4444" }}>
                              <WarningOutlined /> ConstraintSolver 检测到 {conflicts.length} 项冲突
                            </Text>
                            {conflicts.map((c, idx) => (
                              <div
                                key={idx}
                                style={{
                                  padding: 10,
                                  borderRadius: 6,
                                  border: "1px solid rgba(239,68,68,0.4)",
                                  background: isDark ? "rgba(239,68,68,0.08)" : "#fef2f2",
                                  fontSize: 11.5,
                                }}
                              >
                                <div style={{ fontWeight: 600, marginBottom: 2 }}>
                                  {c.ruleA} ⚡ {c.ruleB} ({c.conflictType})
                                </div>
                                <div style={{ color: "var(--openarp-text-secondary)" }}>{c.description}</div>
                                {c.suggestedFix && (
                                  <Button
                                    size="small"
                                    type="link"
                                    style={{ padding: 0, height: "auto", marginTop: 4, fontSize: 11.5 }}
                                    onClick={() => {
                                      setIntentText(c.suggestedFix || "");
                                      intentInputRef.current?.focus();
                                    }}
                                  >
                                    采纳建议到命令栏 →
                                  </Button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {driftReport && (
                          <Alert
                            type={hasBlockingDrift ? "error" : "success"}
                            showIcon
                            icon={hasBlockingDrift ? <WarningOutlined /> : <CheckCircleOutlined />}
                            message={driftReport.summary || (hasBlockingDrift ? "SemanticDriftGuard 检测到破坏性漂移" : "SemanticDriftGuard 校验通过")}
                          />
                        )}

                        <div
                          style={{
                            border: "1px solid var(--openarp-border)",
                            borderRadius: 6,
                            overflow: "hidden",
                            fontFamily: "monospace",
                            fontSize: 11.5,
                          }}
                        >
                          {gitDiffLines.length === 0 ? (
                            <div style={{ padding: 12, color: "var(--openarp-text-tertiary)" }}>
                              无文本差异
                            </div>
                          ) : (
                            gitDiffLines.map((line, i) => (
                              <div
                                key={i}
                                style={{
                                  padding: "3px 10px",
                                  background:
                                    line.type === "add"
                                      ? diffColors.addBg
                                      : line.type === "remove"
                                        ? diffColors.removeBg
                                        : line.type === "hunk"
                                          ? diffColors.hunkBg
                                          : "transparent",
                                  color:
                                    line.type === "add"
                                      ? diffColors.addText
                                      : line.type === "remove"
                                        ? diffColors.removeText
                                        : line.type === "hunk"
                                          ? diffColors.hunkText
                                          : "var(--openarp-text-primary)",
                                  whiteSpace: "pre-wrap",
                                  wordBreak: "break-word",
                                }}
                              >
                                {line.type === "add" ? "+ " : line.type === "remove" ? "- " : ""}
                                {line.text}
                              </div>
                            ))
                          )}
                        </div>
                      </>
                    )}
                  </div>
                ),
              },
              {
                key: "semantic",
                label: (
                  <span>
                    <ApiOutlined /> 语义 SQL 验证
                  </span>
                ),
                children: (
                  <div style={{ height: "calc(100vh - 265px)", overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
                    <Space.Compact style={{ width: "100%" }}>
                      <Input
                        size="small"
                        value={semanticQuery}
                        onChange={(e) => setSemanticQuery(e.target.value)}
                        onPressEnter={handleSemanticAsk}
                        placeholder="输入自然语言问题验证当前 MDL 关联路径..."
                      />
                      <Button
                        size="small"
                        type="primary"
                        loading={askingSemantic}
                        onClick={handleSemanticAsk}
                      >
                        运行探针
                      </Button>
                    </Space.Compact>

                    {semanticResult ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {semanticResult.sql && (
                          <pre
                            style={{
                              margin: 0,
                              padding: 10,
                              borderRadius: 6,
                              background: "var(--openarp-surface-secondary)",
                              border: "1px solid var(--openarp-border)",
                              fontSize: 11,
                              overflowX: "auto",
                            }}
                          >
                            {semanticResult.sql}
                          </pre>
                        )}
                        {semanticResult.explanation && (
                          <Alert type="info" showIcon message={semanticResult.explanation} />
                        )}
                        {Array.isArray(semanticResult.rows) && semanticResult.rows.length > 0 && (
                          <Table
                            size="small"
                            pagination={{ pageSize: 5 }}
                            dataSource={semanticResult.rows.map((r: any, idx: number) => ({ ...r, __key: idx }))}
                            rowKey="__key"
                            scroll={{ x: true }}
                            columns={Object.keys(semanticResult.rows[0]).map((col) => ({
                              title: col,
                              dataIndex: col,
                              key: col,
                              ellipsis: true,
                            }))}
                          />
                        )}
                      </div>
                    ) : (
                      <Empty description="输入问题并点击「运行探针」验证真实 Semantic SQL 编译结果" />
                    )}
                  </div>
                ),
              },
            ]}
          />

          {/* Pinned Publish Footer */}
          <div
            style={{
              padding: "8px 12px",
              background: "var(--openarp-surface-secondary)",
              borderTop: "1px solid var(--openarp-border)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
              flexShrink: 0,
            }}
          >
            <Text style={{ fontSize: 11, color: "var(--openarp-text-secondary)" }} ellipsis>
              {!compileResult
                ? "点击模型或输入意图编译差异后可热发布"
                : conflicts.length > 0
                  ? "⚠️ 存在冲突规则，已禁止热发布"
                  : hasBlockingDrift
                    ? "⚠️ 存在破坏性漂移，已禁止热发布"
                    : "✓ 校验通过，可执行热发布"}
            </Text>
            <Space size={6} style={{ flexShrink: 0 }}>
              {compileResult && (
                <Button
                  size="small"
                  onClick={() => {
                    setCompileResult(null);
                    setPublishResult(null);
                    setCompileError(null);
                    setSelectedPreviewAction(null);
                  }}
                >
                  清空
                </Button>
              )}
              <Button
                type="primary"
                size="small"
                icon={<RocketOutlined />}
                disabled={!canPublish}
                loading={publishing}
                onClick={handleHotPublish}
                style={{ borderRadius: 6, fontWeight: 600 }}
              >
                热发布 (Publish)
              </Button>
            </Space>
          </div>
        </div>
      </div>
    </div>
  );
}
