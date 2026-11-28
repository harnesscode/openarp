import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Card,
  Tag,
  Button,
  Typography,
  Space,
  Input,
  Row,
  Col,
  Table,
  Alert,
  Empty,
  Spin,
  Segmented,
  Tooltip,
  Badge,
  message,
} from 'antd';
import {
  CodeOutlined,
  PlayCircleOutlined,
  DatabaseOutlined,
  SafetyCertificateOutlined,
  ReloadOutlined,
  CopyOutlined,
  ThunderboltOutlined,
  ClockCircleOutlined,
  ClearOutlined,
  CheckCircleOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';
import {
  fusionFetch,
  askSemanticSql,
  SemanticAskResult,
  PersonaRole,
  getActivePersona,
  PERSONA_CHANGE_EVENT,
} from '../services/fusionApi';

const { Title, Text } = Typography;
const { TextArea } = Input;

interface MdlColumn {
  name: string;
  type: string;
  description?: string;
  primaryKey?: boolean;
}

interface MdlModel {
  name: string;
  tableReference?: string;
  description?: string;
  primaryKey?: string;
  columns?: MdlColumn[];
}

interface MdlSchemaPayload {
  version?: string;
  models: MdlModel[];
  relationships?: any[];
  metrics?: any[];
}

interface QueryHistoryEntry {
  id: string;
  prompt: string;
  dryRun: boolean;
  persona: PersonaRole;
  timestamp: string;
  result: SemanticAskResult;
}

const PERSONA_META: Record<
  PersonaRole,
  { label: string; policy: string; color: string }
> = {
  cfo: {
    label: 'CFO 全局视角',
    policy: '全量字段明文可见（含成本底价 / 利润率）',
    color: 'green',
  },
  sales: {
    label: '华东销售',
    policy: 'ABAC 行列脱敏生效（仅限华东区域 / 成本底价掩码）',
    color: 'blue',
  },
  mcp: {
    label: 'WorkBuddy MCP',
    policy: '外部 Agent 只读受限视角（敏感列脱敏 / 高危变更需审批）',
    color: 'purple',
  },
};

export function BusinessOperationsPage() {
  const { isDark } = useTheme();

  const tokens = useMemo(
    () => ({
      surface: isDark ? '#19191c' : '#ffffff',
      surfaceSecondary: isDark ? '#151518' : '#f7f7f8',
      border: isDark ? '#27272a' : '#e4e4e7',
      borderSubtle: isDark ? '#222225' : '#f1f1f4',
      textPrimary: isDark ? '#f4f4f5' : '#18181b',
      textSecondary: isDark ? '#9ca3af' : '#71717a',
      primary: isDark ? '#3b82f6' : '#2563eb',
      codeBg: isDark ? '#111113' : '#f8fafc',
    }),
    [isDark],
  );

  // Active ABAC persona synced with global header switcher
  const [persona, setPersona] = useState<PersonaRole>(() => getActivePersona());

  // Real MDL models state
  const [mdl, setMdl] = useState<MdlSchemaPayload>({
    models: [],
    relationships: [],
    metrics: [],
  });
  const [mdlLoading, setMdlLoading] = useState(true);
  const [mdlError, setMdlError] = useState<string | null>(null);
  const [selectedModelName, setSelectedModelName] = useState<string | null>(null);

  // Natural language query / operation state
  const [prompt, setPrompt] = useState('');
  const [dryRun, setDryRun] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [execError, setExecError] = useState<string | null>(null);
  const [result, setResult] = useState<SemanticAskResult | null>(null);
  const [lastExecutedMeta, setLastExecutedMeta] = useState<{
    prompt: string;
    dryRun: boolean;
    persona: PersonaRole;
    timestamp: string;
  } | null>(null);

  // Real session execution history (initialized empty, populated only by real API responses)
  const [history, setHistory] = useState<QueryHistoryEntry[]>([]);

  const loadMdlSchema = useCallback(async () => {
    setMdlLoading(true);
    setMdlError(null);
    try {
      const res = await fusionFetch<any>('/api/ai/semantic/mdl', {
        method: 'GET',
      });
      const payload = res?.data ?? res ?? {};
      const models = Array.isArray(payload.models) ? payload.models : [];
      setMdl({
        version: payload.version,
        models,
        relationships: Array.isArray(payload.relationships)
          ? payload.relationships
          : [],
        metrics: Array.isArray(payload.metrics) ? payload.metrics : [],
      });
    } catch (err: any) {
      setMdlError(err?.message || '无法从服务端加载 MDL 业务模型');
      setMdl({ models: [], relationships: [], metrics: [] });
    } finally {
      setMdlLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMdlSchema();
  }, [loadMdlSchema]);

  useEffect(() => {
    const handlePersonaChange = (e: Event) => {
      const custom = e as CustomEvent<{ persona?: PersonaRole }>;
      const next = custom?.detail?.persona || getActivePersona();
      setPersona(next);
      loadMdlSchema();
    };
    window.addEventListener(PERSONA_CHANGE_EVENT, handlePersonaChange);
    return () =>
      window.removeEventListener(PERSONA_CHANGE_EVENT, handlePersonaChange);
  }, [loadMdlSchema]);

  const handleExecute = async () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      message.warning('请输入自然语言查询或业务操作指令');
      return;
    }
    setExecuting(true);
    setExecError(null);
    try {
      const res = await askSemanticSql(trimmed, dryRun);
      const data = res?.data ?? {};
      const nowStr = new Date().toLocaleTimeString();
      setResult(data);
      setLastExecutedMeta({
        prompt: trimmed,
        dryRun,
        persona,
        timestamp: nowStr,
      });
      setHistory((prev) => [
        {
          id: `q-${Date.now()}`,
          prompt: trimmed,
          dryRun,
          persona,
          timestamp: nowStr,
          result: data,
        },
        ...prev.slice(0, 9),
      ]);
    } catch (err: any) {
      setExecError(err?.message || 'Semantic Ask 执行失败');
      setResult(null);
    } finally {
      setExecuting(false);
    }
  };

  // Example prompts (strictly populate input box only; never fabricate results)
  const examplePrompts = useMemo(() => {
    const firstModel = mdl.models[0];
    const secondModel = mdl.models[1];
    const items: Array<{ label: string; text: string }> = [];

    if (firstModel) {
      items.push({
        label: `查询 ${firstModel.description || firstModel.name} 明细`,
        text: `查询 ${firstModel.name} 表最新 20 条记录`,
      });
    }
    if (secondModel) {
      items.push({
        label: `关联统计 ${secondModel.description || secondModel.name}`,
        text: `统计各 ${secondModel.name} 的业务记录数量与汇总状态`,
      });
    }
    items.push({
      label: '查询高风险 / 异常状态数据',
      text: '查询当前所有处于异常、阻塞或高风险状态的业务记录',
    });
    items.push({
      label: '统计汇总指标',
      text: '按状态分组统计订单数量与总金额',
    });
    return items;
  }, [mdl.models]);

  // Dynamic columns & rows for real ABAC-masked result table
  const rawRows = useMemo(() => {
    if (!result) return [];
    if (Array.isArray(result.rows)) return result.rows;
    if (Array.isArray(result.previewData)) return result.previewData;
    return [];
  }, [result]);

  const tableColumns = useMemo(() => {
    const colNames =
      result?.columns && result.columns.length > 0
        ? result.columns
        : rawRows.length > 0
          ? Object.keys(rawRows[0])
          : [];

    return colNames.map((col) => ({
      title: col,
      dataIndex: col,
      key: col,
      ellipsis: true,
      render: (val: any) => {
        if (val === null || val === undefined) {
          return <Text style={{ color: tokens.textSecondary }}>--</Text>;
        }
        if (typeof val === 'string' && val.includes('***')) {
          return (
            <Tag color="orange" style={{ margin: 0, fontFamily: 'monospace' }}>
              {val}
            </Tag>
          );
        }
        if (typeof val === 'object') {
          return (
            <Text style={{ fontFamily: 'monospace', fontSize: 12 }}>
              {JSON.stringify(val)}
            </Text>
          );
        }
        return String(val);
      },
    }));
  }, [result, rawRows, tokens.textSecondary]);

  const displayRows = useMemo(
    () =>
      rawRows.map((row, idx) => ({
        ...row,
        __rowKey: row?.id ?? row?.key ?? `row-${idx}`,
      })),
    [rawRows],
  );

  const selectedModel = useMemo(
    () => mdl.models.find((m) => m.name === selectedModelName) || null,
    [mdl.models, selectedModelName],
  );

  const personaMeta = PERSONA_META[persona];

  return (
    <div style={{ maxWidth: 1440, margin: '0 auto' }}>
      {/* ─── Header: Title + Active ABAC Persona + MDL Status ─────────────── */}
      <Card
        style={{
          background: tokens.surface,
          border: `1px solid ${tokens.border}`,
          borderRadius: 12,
          marginBottom: 16,
        }}
        styles={{ body: { padding: '18px 22px' } }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div>
            <Space align="center" size={10} wrap>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  background: isDark ? 'rgba(59, 130, 246, 0.16)' : '#eff6ff',
                  border: `1px solid ${isDark ? 'rgba(59, 130, 246, 0.35)' : '#bfdbfe'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: tokens.primary,
                }}
              >
                <CodeOutlined style={{ fontSize: 18 }} />
              </div>
              <div>
                <Space size={8} align="center" wrap>
                  <Title
                    level={4}
                    style={{
                      margin: 0,
                      color: tokens.textPrimary,
                      fontWeight: 700,
                    }}
                  >
                    AI Semantic Operations 工作台
                  </Title>
                  <Tag
                    color={personaMeta.color}
                    icon={<SafetyCertificateOutlined />}
                    style={{ margin: 0, fontWeight: 600 }}
                  >
                    ABAC 视角：{personaMeta.label}
                  </Tag>
                  {mdl.version && (
                    <Tag style={{ margin: 0, fontFamily: 'monospace' }}>
                      {mdl.version}
                    </Tag>
                  )}
                </Space>
                <div
                  style={{
                    fontSize: 12.5,
                    color: tokens.textSecondary,
                    marginTop: 4,
                  }}
                >
                  {personaMeta.policy} · 实时读取 MDL 语义模型并经由{' '}
                  <code>POST /api/ai/semantic/ask</code> 编译执行
                </div>
              </div>
            </Space>
          </div>

          <Space size={8}>
            <Tag color="blue" style={{ margin: 0 }}>
              可用模型：{mdl.models.length}
            </Tag>
            <Tag style={{ margin: 0 }}>
              关系映射：{mdl.relationships?.length ?? 0}
            </Tag>
            <Tag style={{ margin: 0 }}>
              语义指标：{mdl.metrics?.length ?? 0}
            </Tag>
            <Button
              size="small"
              icon={<ReloadOutlined spin={mdlLoading} />}
              onClick={loadMdlSchema}
              disabled={mdlLoading}
            >
              刷新 MDL 模型
            </Button>
          </Space>
        </div>

        {/* Real MDL Models Bar */}
        <div
          style={{
            marginTop: 14,
            paddingTop: 14,
            borderTop: `1px solid ${tokens.borderSubtle}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 8,
            }}
          >
            <Space size={6}>
              <DatabaseOutlined style={{ color: tokens.primary }} />
              <Text
                strong
                style={{ fontSize: 12.5, color: tokens.textPrimary }}
              >
                当前可用业务模型（来自 GET /api/ai/semantic/mdl）
              </Text>
            </Space>
            {selectedModel && (
              <Button
                type="link"
                size="small"
                style={{ padding: 0, height: 'auto', fontSize: 12 }}
                onClick={() => setSelectedModelName(null)}
              >
                收起字段详情
              </Button>
            )}
          </div>

          {mdlLoading ? (
            <div style={{ padding: '12px 0' }}>
              <Spin size="small" />{' '}
              <Text style={{ fontSize: 12, color: tokens.textSecondary }}>
                正在读取 MDL 语义层模型...
              </Text>
            </div>
          ) : mdlError ? (
            <Alert
              type="error"
              showIcon
              message="MDL 模型加载失败"
              description={mdlError}
              action={
                <Button size="small" onClick={loadMdlSchema}>
                  重试
                </Button>
              }
            />
          ) : mdl.models.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="当前 MDL 语义层暂无已注册业务模型"
              style={{ margin: '8px 0' }}
            />
          ) : (
            <>
              <Space size={[8, 8]} wrap>
                {mdl.models.map((m) => {
                  const isSelected = selectedModelName === m.name;
                  return (
                    <Tag
                      key={m.name}
                      onClick={() =>
                        setSelectedModelName(isSelected ? null : m.name)
                      }
                      color={isSelected ? 'blue' : undefined}
                      style={{
                        cursor: 'pointer',
                        padding: '4px 10px',
                        borderRadius: 6,
                        margin: 0,
                        background: isSelected
                          ? undefined
                          : tokens.surfaceSecondary,
                        borderColor: isSelected
                          ? tokens.primary
                          : tokens.border,
                        color: isSelected ? undefined : tokens.textPrimary,
                      }}
                    >
                      <Space size={6}>
                        <span style={{ fontWeight: 600 }}>{m.name}</span>
                        {m.description && m.description !== m.name && (
                          <span
                            style={{
                              fontSize: 11,
                              color: tokens.textSecondary,
                            }}
                          >
                            {m.description}
                          </span>
                        )}
                        <Badge
                          count={m.columns?.length ?? 0}
                          style={{
                            backgroundColor: isDark ? '#27272a' : '#e4e4e7',
                            color: tokens.textSecondary,
                            boxShadow: 'none',
                            fontSize: 10,
                          }}
                        />
                      </Space>
                    </Tag>
                  );
                })}
              </Space>

              {selectedModel && (
                <div
                  style={{
                    marginTop: 10,
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: tokens.surfaceSecondary,
                    border: `1px solid ${tokens.border}`,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 8,
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    <Space size={8}>
                      <Text strong style={{ color: tokens.textPrimary }}>
                        {selectedModel.name}
                      </Text>
                      {selectedModel.tableReference && (
                        <Tag style={{ margin: 0, fontFamily: 'monospace' }}>
                          table: {selectedModel.tableReference}
                        </Tag>
                      )}
                      {selectedModel.description && (
                        <Text
                          style={{ fontSize: 12, color: tokens.textSecondary }}
                        >
                          {selectedModel.description}
                        </Text>
                      )}
                    </Space>
                    <Button
                      size="small"
                      type="link"
                      onClick={() =>
                        setPrompt(
                          `查询 ${selectedModel.name} 表前 20 条记录并展示主要字段`,
                        )
                      }
                    >
                      填入查询示例
                    </Button>
                  </div>
                  <Space size={[6, 6]} wrap>
                    {(selectedModel.columns || []).map((col) => (
                      <Tooltip
                        key={col.name}
                        title={col.description || `${col.name} (${col.type})`}
                      >
                        <Tag
                          style={{
                            margin: 0,
                            fontFamily: 'monospace',
                            fontSize: 11,
                          }}
                        >
                          {col.name}: {col.type}
                          {col.primaryKey ? ' [PK]' : ''}
                        </Tag>
                      </Tooltip>
                    ))}
                  </Space>
                </div>
              )}
            </>
          )}
        </div>
      </Card>

      {/* ─── Main Split Workspace: Input + Real Execution Results ─────────── */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          {/* Natural Language Query / Operation Input */}
          <Card
            style={{
              background: tokens.surface,
              border: `1px solid ${tokens.border}`,
              borderRadius: 12,
              marginBottom: 16,
            }}
            styles={{ body: { padding: '16px 20px' } }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                marginBottom: 12,
              }}
            >
              <Space size={8}>
                <ThunderboltOutlined style={{ color: tokens.primary }} />
                <Text strong style={{ color: tokens.textPrimary }}>
                  自然语言查询与受控语义操作
                </Text>
              </Space>

              <Space size={8}>
                <Segmented
                  size="small"
                  value={dryRun ? 'dry-run' : 'execute'}
                  onChange={(val) => setDryRun(val === 'dry-run')}
                  options={[
                    { value: 'dry-run', label: '只读分析 (Dry-Run)' },
                    { value: 'execute', label: '受控试执行' },
                  ]}
                />
                {!dryRun && (
                  <Tag
                    color="warning"
                    icon={<WarningOutlined />}
                    style={{ margin: 0 }}
                  >
                    已开启写操作试执行模式
                  </Tag>
                )}
              </Space>
            </div>

            <TextArea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  handleExecute();
                }
              }}
              placeholder="输入自然语言业务查询或操作指令，例如：统计各客户订单总额及风险等级（按 ⌘+Enter / Ctrl+Enter 执行）..."
              style={{ marginBottom: 12 }}
            />

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <Space size={[6, 6]} wrap>
                <Text style={{ fontSize: 12, color: tokens.textSecondary }}>
                  快捷示例（仅填充输入框）：
                </Text>
                {examplePrompts.map((ex) => (
                  <Button
                    key={ex.label}
                    size="small"
                    onClick={() => setPrompt(ex.text)}
                  >
                    {ex.label}
                  </Button>
                ))}
              </Space>

              <Space size={8}>
                {prompt && (
                  <Button
                    size="small"
                    icon={<ClearOutlined />}
                    onClick={() => setPrompt('')}
                  >
                    清空
                  </Button>
                )}
                <Button
                  type="primary"
                  icon={<PlayCircleOutlined />}
                  loading={executing}
                  onClick={handleExecute}
                >
                  {dryRun ? '执行只读分析' : '受控试执行'}
                </Button>
              </Space>
            </div>
          </Card>

          {/* Real Result Display */}
          <Card
            style={{
              background: tokens.surface,
              border: `1px solid ${tokens.border}`,
              borderRadius: 12,
            }}
            styles={{ body: { padding: '16px 20px' } }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <Text strong style={{ color: tokens.textPrimary }}>
                编译结果与 ABAC 脱敏数据视图
              </Text>
              {lastExecutedMeta && (
                <Space size={6} wrap>
                  <Tag color={PERSONA_META[lastExecutedMeta.persona].color}>
                    {PERSONA_META[lastExecutedMeta.persona].label}
                  </Tag>
                  <Tag color={lastExecutedMeta.dryRun ? 'blue' : 'orange'}>
                    {lastExecutedMeta.dryRun ? 'Dry-Run' : '受控试执行'}
                  </Tag>
                  <Text style={{ fontSize: 11.5, color: tokens.textSecondary }}>
                    <ClockCircleOutlined /> {lastExecutedMeta.timestamp}
                  </Text>
                </Space>
              )}
            </div>

            {executing && (
              <div style={{ padding: '48px 0', textAlign: 'center' }}>
                <Spin tip="SemanticAskPipeline 正在编译 SQL 并校验 ABAC 策略..." />
              </div>
            )}

            {!executing && execError && (
              <Alert
                type="error"
                showIcon
                message="语义执行失败"
                description={execError}
              />
            )}

            {!executing && !execError && !result && (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  <span style={{ color: tokens.textSecondary, fontSize: 13 }}>
                    在上方输入自然语言指令并执行，将真实调用 POST /api/ai/semantic/ask 并展示编译 SQL 与返回行
                  </span>
                }
              />
            )}

            {!executing && !execError && result && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                {/* Execution Metrics & Flags */}
                <Space size={8} wrap>
                  {result.resultType && (
                    <Tag color="geekblue">类型：{result.resultType}</Tag>
                  )}
                  {typeof result.executionTimeMs === 'number' && (
                    <Tag color="cyan">耗时：{result.executionTimeMs} ms</Tag>
                  )}
                  {result.selfCorrected && (
                    <Tag color="purple" icon={<CheckCircleOutlined />}>
                      SQL 自纠错已修正
                    </Tag>
                  )}
                  {typeof result.affectedCount === 'number' && (
                    <Tag color="orange">影响行数：{result.affectedCount}</Tag>
                  )}
                  {result.requiresConfirmation && (
                    <Tag color="warning">需要人工确认写操作</Tag>
                  )}
                </Space>

                {/* Compiled SQL */}
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: 8,
                    background: tokens.codeBg,
                    border: `1px solid ${tokens.border}`,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 6,
                    }}
                  >
                    <Text
                      strong
                      style={{ fontSize: 12, color: tokens.textSecondary }}
                    >
                      真实编译 SQL 语句
                    </Text>
                    {result.sql && (
                      <Button
                        type="text"
                        size="small"
                        icon={<CopyOutlined />}
                        onClick={() => {
                          navigator.clipboard?.writeText(result.sql || '');
                          message.success('已复制 SQL');
                        }}
                      >
                        复制 SQL
                      </Button>
                    )}
                  </div>
                  <pre
                    style={{
                      margin: 0,
                      fontSize: 12.5,
                      fontFamily:
                        "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
                      color: tokens.textPrimary,
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}
                  >
                    {result.sql || '-- 服务端未返回 SQL 语句'}
                  </pre>
                </div>

                {/* Summary / Explanation */}
                {(result.summary || result.explanation || result.message) && (
                  <Alert
                    type="info"
                    showIcon
                    message={result.summary || result.message}
                    description={result.explanation}
                  />
                )}

                {/* ABAC Masked Data Rows Table (honestly renders empty table if 0 rows) */}
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 8,
                    }}
                  >
                    <Text
                      strong
                      style={{ fontSize: 12.5, color: tokens.textPrimary }}
                    >
                      ABAC 脱敏后数据行（共 {displayRows.length} 条）
                    </Text>
                  </div>
                  <Table
                    size="small"
                    bordered
                    dataSource={displayRows}
                    columns={tableColumns}
                    rowKey="__rowKey"
                    scroll={{ x: 'max-content' }}
                    pagination={{ pageSize: 10, hideOnSinglePage: true }}
                    locale={{
                      emptyText: (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description="查询已完成，当前返回 0 条数据行"
                        />
                      ),
                    }}
                  />
                </div>
              </div>
            )}
          </Card>
        </Col>

        {/* Right Column: Real Session Execution History */}
        <Col xs={24} lg={8}>
          <Card
            style={{
              background: tokens.surface,
              border: `1px solid ${tokens.border}`,
              borderRadius: 12,
            }}
            styles={{ body: { padding: '16px 18px' } }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <Text strong style={{ color: tokens.textPrimary }}>
                本次会话真实执行记录
              </Text>
              {history.length > 0 && (
                <Button
                  type="text"
                  size="small"
                  onClick={() => setHistory([])}
                >
                  清空记录
                </Button>
              )}
            </div>

            {history.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="暂无执行记录（仅记录本次会话真实发起的查询）"
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {history.map((item) => {
                  const rowCount = Array.isArray(item.result.rows)
                    ? item.result.rows.length
                    : Array.isArray(item.result.previewData)
                      ? item.result.previewData.length
                      : 0;
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        setPrompt(item.prompt);
                        setDryRun(item.dryRun);
                        setResult(item.result);
                        setExecError(null);
                        setLastExecutedMeta({
                          prompt: item.prompt,
                          dryRun: item.dryRun,
                          persona: item.persona,
                          timestamp: item.timestamp,
                        });
                      }}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 8,
                        background: tokens.surfaceSecondary,
                        border: `1px solid ${tokens.border}`,
                        cursor: 'pointer',
                      }}
                    >
                      <div
                        style={{
                          fontSize: 12.5,
                          fontWeight: 500,
                          color: tokens.textPrimary,
                          marginBottom: 6,
                          wordBreak: 'break-word',
                        }}
                      >
                        {item.prompt}
                      </div>
                      <Space size={6} wrap>
                        <Tag
                          color={PERSONA_META[item.persona].color}
                          style={{ margin: 0, fontSize: 10.5 }}
                        >
                          {PERSONA_META[item.persona].label}
                        </Tag>
                        <Tag style={{ margin: 0, fontSize: 10.5 }}>
                          {item.dryRun ? 'Dry-Run' : '试执行'}
                        </Tag>
                        <Tag style={{ margin: 0, fontSize: 10.5 }}>
                          {rowCount} 行
                        </Tag>
                        {typeof item.result.executionTimeMs === 'number' && (
                          <Text
                            style={{
                              fontSize: 11,
                              color: tokens.textSecondary,
                            }}
                          >
                            {item.result.executionTimeMs}ms
                          </Text>
                        )}
                      </Space>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
export default BusinessOperationsPage;
