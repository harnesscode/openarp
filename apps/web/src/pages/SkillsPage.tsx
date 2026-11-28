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
  Alert,
  Empty,
  Spin,
  Segmented,
  Badge,
  message,
} from 'antd';
import {
  ApiOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  CodeOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  CopyOutlined,
  SearchOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';
import {
  fusionFetch,
  PersonaRole,
  getActivePersona,
  PERSONA_CHANGE_EVENT,
} from '../services/fusionApi';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

interface JsonSchemaProperty {
  type?: string;
  description?: string;
  enum?: string[];
  default?: any;
  items?: { type?: string };
}

interface McpToolDescriptor {
  name: string;
  description?: string;
  inputSchema?: {
    type?: string;
    properties?: Record<string, JsonSchemaProperty>;
    required?: string[];
    [key: string]: any;
  };
}

interface RpcCallReceipt {
  toolName: string;
  persona: PersonaRole;
  timestamp: string;
  durationMs: number;
  outcome: 'allow' | 'deny' | 'pending_approval' | 'error';
  rawResponse: any;
  errorMessage?: string;
}

const PERSONA_LABELS: Record<PersonaRole, { label: string; color: string }> = {
  cfo: { label: 'CFO 全局视角', color: 'green' },
  sales: { label: '华东销售', color: 'blue' },
  mcp: { label: 'WorkBuddy MCP', color: 'purple' },
};

function buildArgsTemplate(tool: McpToolDescriptor | null): string {
  const props = tool?.inputSchema?.properties;
  if (!props || typeof props !== 'object') {
    return '{}';
  }
  const requiredSet = new Set(tool?.inputSchema?.required || []);
  const template: Record<string, any> = {};
  for (const [key, prop] of Object.entries(props)) {
    if (prop.default !== undefined) {
      template[key] = prop.default;
    } else if (Array.isArray(prop.enum) && prop.enum.length > 0) {
      template[key] = prop.enum[0];
    } else if (prop.type === 'number' || prop.type === 'integer') {
      template[key] = 0;
    } else if (prop.type === 'boolean') {
      template[key] = false;
    } else if (prop.type === 'array') {
      template[key] = [];
    } else if (prop.type === 'object') {
      template[key] = {};
    } else if (requiredSet.has(key) || Object.keys(props).length <= 4) {
      template[key] = '';
    }
  }
  return JSON.stringify(template, null, 2);
}

function classifyTool(name: string): 'semantic' | 'compiler' | 'crud' {
  if (name.includes('semantic')) return 'semantic';
  if (name.startsWith('a2_')) return 'compiler';
  return 'crud';
}

export function SkillsPage() {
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

  const [persona, setPersona] = useState<PersonaRole>(() => getActivePersona());
  const [tools, setTools] = useState<McpToolDescriptor[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<
    'all' | 'semantic' | 'compiler' | 'crud'
  >('all');
  const [searchKeyword, setSearchKeyword] = useState('');

  // Selected tool & trial-run state
  const [selectedToolName, setSelectedToolName] = useState<string | null>(null);
  const [argsJson, setArgsJson] = useState<string>('{}');
  const [calling, setCalling] = useState(false);
  const [receipt, setReceipt] = useState<RpcCallReceipt | null>(null);

  const fetchTools = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fusionFetch<any>('/api/mcp/rpc', {
        method: 'POST',
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now(),
          method: 'tools/list',
          params: {},
        }),
      });
      if (res?.error) {
        throw new Error(res.error.message || 'MCP tools/list 返回错误');
      }
      const list: McpToolDescriptor[] = Array.isArray(res?.result?.tools)
        ? res.result.tools
        : [];
      setTools(list);
      setSelectedToolName((prev) => {
        if (prev && list.some((t) => t.name === prev)) return prev;
        return list[0]?.name ?? null;
      });
    } catch (err: any) {
      setLoadError(err?.message || '无法加载 MCP 工具与技能注册表');
      setTools([]);
      setSelectedToolName(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTools();
  }, [fetchTools]);

  useEffect(() => {
    const handlePersonaChange = (e: Event) => {
      const custom = e as CustomEvent<{ persona?: PersonaRole }>;
      setPersona(custom?.detail?.persona || getActivePersona());
      fetchTools();
    };
    window.addEventListener(PERSONA_CHANGE_EVENT, handlePersonaChange);
    return () =>
      window.removeEventListener(PERSONA_CHANGE_EVENT, handlePersonaChange);
  }, [fetchTools]);

  const selectedTool = useMemo(
    () => tools.find((t) => t.name === selectedToolName) || null,
    [tools, selectedToolName],
  );

  // Sync default args template whenever selected tool changes
  useEffect(() => {
    setArgsJson(buildArgsTemplate(selectedTool));
    setReceipt(null);
  }, [selectedTool]);

  const filteredTools = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    return tools.filter((t) => {
      if (categoryFilter !== 'all' && classifyTool(t.name) !== categoryFilter) {
        return false;
      }
      if (!kw) return true;
      return (
        t.name.toLowerCase().includes(kw) ||
        (t.description || '').toLowerCase().includes(kw)
      );
    });
  }, [tools, categoryFilter, searchKeyword]);

  const counts = useMemo(() => {
    let semantic = 0;
    let compiler = 0;
    let crud = 0;
    for (const t of tools) {
      const c = classifyTool(t.name);
      if (c === 'semantic') semantic += 1;
      else if (c === 'compiler') compiler += 1;
      else crud += 1;
    }
    return { total: tools.length, semantic, compiler, crud };
  }, [tools]);

  const handleRunTool = async () => {
    if (!selectedTool) {
      message.warning('请先从左侧选择一个 MCP 工具或技能');
      return;
    }

    let parsedArgs: Record<string, any> = {};
    try {
      const raw = argsJson.trim() || '{}';
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        message.error('参数必须是合法的 JSON 对象（例如 {"question": "..."}）');
        return;
      }
      parsedArgs = parsed;
    } catch (err: any) {
      message.error(`JSON 参数解析失败：${err?.message || '语法错误'}`);
      return;
    }

    setCalling(true);
    const startMs = performance.now();
    try {
      const res = await fusionFetch<any>('/api/mcp/rpc', {
        method: 'POST',
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now(),
          method: 'tools/call',
          params: {
            name: selectedTool.name,
            arguments: parsedArgs,
          },
        }),
      });
      const durationMs = Math.round(performance.now() - startMs);
      const timestamp = new Date().toLocaleTimeString();

      if (res?.error) {
        const code = res.error.code;
        const msg = res.error.message || 'MCP 工具调用被拒绝';
        const isAsk =
          code === -32004 ||
          res.error?.data?.decision === 'ask' ||
          msg.toLowerCase().includes('approval');
        const isDeny =
          code === -32003 ||
          res.error?.data?.blocked === true ||
          res.error?.data?.decision === 'deny' ||
          msg.toLowerCase().includes('forbidden') ||
          msg.toLowerCase().includes('denied');

        setReceipt({
          toolName: selectedTool.name,
          persona,
          timestamp,
          durationMs,
          outcome: isAsk ? 'pending_approval' : isDeny ? 'deny' : 'error',
          rawResponse: res,
          errorMessage: msg,
        });
      } else if (
        res?.result?.status === 'pending_approval' ||
        res?.result?.evaluation?.decision === 'ask'
      ) {
        setReceipt({
          toolName: selectedTool.name,
          persona,
          timestamp,
          durationMs,
          outcome: 'pending_approval',
          rawResponse: res,
        });
      } else {
        setReceipt({
          toolName: selectedTool.name,
          persona,
          timestamp,
          durationMs,
          outcome: 'allow',
          rawResponse: res,
        });
      }
    } catch (err: any) {
      const durationMs = Math.round(performance.now() - startMs);
      setReceipt({
        toolName: selectedTool.name,
        persona,
        timestamp: new Date().toLocaleTimeString(),
        durationMs,
        outcome: 'error',
        rawResponse: { error: err?.message || '请求失败' },
        errorMessage: err?.message || 'tools/call 请求失败',
      });
    } finally {
      setCalling(false);
    }
  };

  const formattedResultContent = useMemo(() => {
    if (!receipt?.rawResponse?.result) return null;
    const content = receipt.rawResponse.result.content;
    if (!Array.isArray(content) || content.length === 0) return null;
    return content.map((c: any, idx: number) => {
      if (c?.type === 'text' && typeof c.text === 'string') {
        try {
          const parsed = JSON.parse(c.text);
          return {
            key: idx,
            text: JSON.stringify(parsed, null, 2),
          };
        } catch {
          return { key: idx, text: c.text };
        }
      }
      return { key: idx, text: JSON.stringify(c, null, 2) };
    });
  }, [receipt]);

  const personaInfo = PERSONA_LABELS[persona];

  return (
    <div style={{ maxWidth: 1440, margin: '0 auto' }}>
      {/* ─── Header Banner ─────────────────────────────────────────────────── */}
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
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <Space align="center" size={12}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: isDark ? 'rgba(99, 102, 241, 0.18)' : '#eef2ff',
                border: `1px solid ${isDark ? 'rgba(99, 102, 241, 0.35)' : '#c7d2fe'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#6366f1',
              }}
            >
              <ApiOutlined style={{ fontSize: 20 }} />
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
                  MCP 工具与技能注册中心
                </Title>
                <Tag
                  color={personaInfo.color}
                  icon={<SafetyCertificateOutlined />}
                  style={{ margin: 0 }}
                >
                  当前视角：{personaInfo.label}
                </Tag>
                <Tag style={{ margin: 0, fontFamily: 'monospace' }}>
                  JSON-RPC 2.0 · /api/mcp/rpc
                </Tag>
              </Space>
              <div
                style={{
                  fontSize: 12.5,
                  color: tokens.textSecondary,
                  marginTop: 4,
                }}
              >
                实时同步服务端 <code>tools/list</code> 已注册语义工具与集合 CRUD 技能，支持在线{' '}
                <code>tools/call</code> 试跑与 5 级权限管道拦截验证
              </div>
            </div>
          </Space>

          <Space size={8} wrap>
            <Tag color="blue" style={{ margin: 0 }}>
              已注册工具：{counts.total}
            </Tag>
            <Tag color="purple" style={{ margin: 0 }}>
              语义/编译：{counts.semantic + counts.compiler}
            </Tag>
            <Tag color="cyan" style={{ margin: 0 }}>
              集合 CRUD：{counts.crud}
            </Tag>
            <Button
              size="small"
              icon={<ReloadOutlined spin={loading} />}
              onClick={fetchTools}
              disabled={loading}
            >
              刷新 tools/list
            </Button>
          </Space>
        </div>
      </Card>

      {/* ─── Filter Bar ────────────────────────────────────────────────────── */}
      <Card
        style={{
          background: tokens.surface,
          border: `1px solid ${tokens.border}`,
          borderRadius: 12,
          marginBottom: 16,
        }}
        styles={{ body: { padding: '12px 18px' } }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <Segmented
            size="small"
            value={categoryFilter}
            onChange={(val) => setCategoryFilter(val as any)}
            options={[
              { value: 'all', label: `全部工具 (${counts.total})` },
              { value: 'semantic', label: `语义查询 (${counts.semantic})` },
              { value: 'compiler', label: `编译工具 (${counts.compiler})` },
              { value: 'crud', label: `集合 CRUD (${counts.crud})` },
            ]}
          />

          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: tokens.textSecondary }} />}
            placeholder="按工具名称或描述过滤..."
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            style={{ width: 280 }}
          />
        </div>
      </Card>

      {/* ─── Master-Detail Layout: Registered Tools List + Online Trial Call ── */}
      {loading ? (
        <Card
          style={{
            background: tokens.surface,
            border: `1px solid ${tokens.border}`,
            borderRadius: 12,
          }}
        >
          <div style={{ padding: '48px 0', textAlign: 'center' }}>
            <Spin tip="正在调用 POST /api/mcp/rpc (tools/list) 拉取已注册工具..." />
          </div>
        </Card>
      ) : loadError ? (
        <Alert
          type="error"
          showIcon
          message="MCP 工具列表加载失败"
          description={loadError}
          action={
            <Button size="small" onClick={fetchTools}>
              重试
            </Button>
          }
        />
      ) : (
        <Row gutter={[16, 16]}>
          {/* Left: Registered Tools & JSON Schema Cards */}
          <Col xs={24} lg={13}>
            {filteredTools.length === 0 ? (
              <Card
                style={{
                  background: tokens.surface,
                  border: `1px solid ${tokens.border}`,
                  borderRadius: 12,
                }}
              >
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="暂无匹配的 MCP 工具或技能"
                />
              </Card>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {filteredTools.map((tool) => {
                  const isSelected = selectedToolName === tool.name;
                  const props = tool.inputSchema?.properties || {};
                  const propEntries = Object.entries(props);
                  const requiredSet = new Set(tool.inputSchema?.required || []);
                  const kind = classifyTool(tool.name);

                  return (
                    <Card
                      key={tool.name}
                      hoverable
                      onClick={() => setSelectedToolName(tool.name)}
                      style={{
                        background: tokens.surface,
                        border: isSelected
                          ? `1.5px solid ${tokens.primary}`
                          : `1px solid ${tokens.border}`,
                        borderRadius: 10,
                      }}
                      styles={{ body: { padding: '14px 16px' } }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: 10,
                          marginBottom: 6,
                        }}
                      >
                        <Space size={8} wrap>
                          <ThunderboltOutlined
                            style={{
                              color: isSelected
                                ? tokens.primary
                                : tokens.textSecondary,
                            }}
                          />
                          <Text
                            strong
                            style={{
                              fontFamily:
                                "'JetBrains Mono', ui-monospace, monospace",
                              fontSize: 13.5,
                              color: tokens.textPrimary,
                            }}
                          >
                            {tool.name}
                          </Text>
                          <Tag
                            color={
                              kind === 'semantic'
                                ? 'purple'
                                : kind === 'compiler'
                                  ? 'blue'
                                  : 'cyan'
                            }
                            style={{ margin: 0, fontSize: 10.5 }}
                          >
                            {kind === 'semantic'
                              ? 'Semantic'
                              : kind === 'compiler'
                                ? 'Compiler'
                                : 'CRUD Skill'}
                          </Tag>
                        </Space>

                        <Button
                          size="small"
                          type={isSelected ? 'primary' : 'default'}
                          icon={<PlayCircleOutlined />}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedToolName(tool.name);
                          }}
                        >
                          {isSelected ? '已选中' : '试跑'}
                        </Button>
                      </div>

                      <Paragraph
                        style={{
                          margin: '0 0 10px',
                          fontSize: 12.5,
                          color: tokens.textSecondary,
                        }}
                      >
                        {tool.description || '暂无工具描述'}
                      </Paragraph>

                      {/* JSON Schema Parameters */}
                      <div
                        style={{
                          padding: '8px 10px',
                          borderRadius: 6,
                          background: tokens.surfaceSecondary,
                          border: `1px solid ${tokens.borderSubtle}`,
                        }}
                      >
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            color: tokens.textSecondary,
                            marginBottom: propEntries.length > 0 ? 6 : 0,
                          }}
                        >
                          JSON Schema 参数（{propEntries.length} 个字段）
                        </div>
                        {propEntries.length === 0 ? (
                          <Text
                            style={{
                              fontSize: 11.5,
                              color: tokens.textSecondary,
                            }}
                          >
                            无参数要求（传入 {'{}'}）
                          </Text>
                        ) : (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 4,
                            }}
                          >
                            {propEntries.map(([paramName, schema]) => (
                              <div
                                key={paramName}
                                style={{
                                  display: 'flex',
                                  alignItems: 'baseline',
                                  gap: 6,
                                  fontSize: 11.5,
                                  flexWrap: 'wrap',
                                }}
                              >
                                <code
                                  style={{
                                    color: tokens.primary,
                                    fontWeight: 600,
                                  }}
                                >
                                  {paramName}
                                </code>
                                <Tag
                                  style={{
                                    margin: 0,
                                    fontSize: 10,
                                    lineHeight: '16px',
                                  }}
                                >
                                  {schema.type || 'any'}
                                </Tag>
                                {requiredSet.has(paramName) && (
                                  <Tag
                                    color="red"
                                    style={{
                                      margin: 0,
                                      fontSize: 10,
                                      lineHeight: '16px',
                                    }}
                                  >
                                    required
                                  </Tag>
                                )}
                                {Array.isArray(schema.enum) && (
                                  <Text
                                    style={{
                                      fontSize: 11,
                                      fontFamily: 'monospace',
                                      color: tokens.textSecondary,
                                    }}
                                  >
                                    [{schema.enum.join(' | ')}]
                                  </Text>
                                )}
                                {schema.description && (
                                  <Text
                                    style={{
                                      fontSize: 11.5,
                                      color: tokens.textSecondary,
                                    }}
                                  >
                                    — {schema.description}
                                  </Text>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </Col>

          {/* Right: Live Online Trial Call (tools/call) & 5-Tier Pipeline Receipt */}
          <Col xs={24} lg={11}>
            <Card
              style={{
                background: tokens.surface,
                border: `1px solid ${tokens.border}`,
                borderRadius: 12,
                position: 'sticky',
                top: 72,
              }}
              styles={{ body: { padding: '16px 18px' } }}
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
                <Space size={8}>
                  <CodeOutlined style={{ color: tokens.primary }} />
                  <Text strong style={{ color: tokens.textPrimary }}>
                    在线试跑 (tools/call)
                  </Text>
                </Space>
                {selectedTool && (
                  <Tag
                    color="blue"
                    style={{ margin: 0, fontFamily: 'monospace' }}
                  >
                    {selectedTool.name}
                  </Tag>
                )}
              </div>

              {!selectedTool ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="请从左侧选择一个工具以填写参数并在线试跑"
                />
              ) : (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <div
                    style={{
                      fontSize: 12,
                      color: tokens.textSecondary,
                    }}
                  >
                    {selectedTool.description}
                  </div>

                  <div>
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
                        style={{ fontSize: 12, color: tokens.textPrimary }}
                      >
                        JSON 参数 (params.arguments)
                      </Text>
                      <Button
                        type="link"
                        size="small"
                        style={{ padding: 0, height: 'auto', fontSize: 12 }}
                        onClick={() =>
                          setArgsJson(buildArgsTemplate(selectedTool))
                        }
                      >
                        重置为 Schema 模板
                      </Button>
                    </div>
                    <TextArea
                      rows={7}
                      value={argsJson}
                      onChange={(e) => setArgsJson(e.target.value)}
                      style={{
                        fontFamily:
                          "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
                        fontSize: 12.5,
                      }}
                    />
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <Space size={6}>
                      <Badge
                        color={
                          persona === 'cfo'
                            ? 'green'
                            : persona === 'sales'
                              ? 'blue'
                              : 'purple'
                        }
                      />
                      <Text
                        style={{ fontSize: 11.5, color: tokens.textSecondary }}
                      >
                        经由 5 级权限管道校验 ({personaInfo.label})
                      </Text>
                    </Space>
                    <Button
                      type="primary"
                      icon={<PlayCircleOutlined />}
                      loading={calling}
                      onClick={handleRunTool}
                    >
                      在线试跑 (tools/call)
                    </Button>
                  </div>

                  {/* Real Execution / Interception Receipt */}
                  {calling && (
                    <div style={{ padding: '24px 0', textAlign: 'center' }}>
                      <Spin tip="正在发送 JSON-RPC tools/call 并校验 5 级权限管道..." />
                    </div>
                  )}

                  {!calling && receipt && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                        marginTop: 4,
                        paddingTop: 12,
                        borderTop: `1px solid ${tokens.borderSubtle}`,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 6,
                        }}
                      >
                        <Space size={6}>
                          {receipt.outcome === 'allow' && (
                            <Tag
                              color="success"
                              icon={<CheckCircleOutlined />}
                              style={{ margin: 0 }}
                            >
                              ALLOW · 执行成功
                            </Tag>
                          )}
                          {receipt.outcome === 'deny' && (
                            <Tag
                              color="error"
                              icon={<CloseCircleOutlined />}
                              style={{ margin: 0 }}
                            >
                              DENY · 5 级权限管道已拦截
                            </Tag>
                          )}
                          {receipt.outcome === 'pending_approval' && (
                            <Tag
                              color="warning"
                              icon={<ClockCircleOutlined />}
                              style={{ margin: 0 }}
                            >
                              PENDING_APPROVAL · 挂起等待人工审批
                            </Tag>
                          )}
                          {receipt.outcome === 'error' && (
                            <Tag
                              color="error"
                              icon={<CloseCircleOutlined />}
                              style={{ margin: 0 }}
                            >
                              RPC ERROR
                            </Tag>
                          )}
                          <Tag style={{ margin: 0 }}>{receipt.durationMs} ms</Tag>
                        </Space>

                        <Text
                          style={{
                            fontSize: 11,
                            color: tokens.textSecondary,
                          }}
                        >
                          {receipt.timestamp}
                        </Text>
                      </div>

                      {receipt.outcome === 'deny' && (
                        <Alert
                          type="error"
                          showIcon
                          message="权限管道拦截回执 (deny)"
                          description={
                            receipt.errorMessage ||
                            receipt.rawResponse?.error?.message
                          }
                        />
                      )}

                      {receipt.outcome === 'pending_approval' && (
                        <Alert
                          type="warning"
                          showIcon
                          message="高危操作挂起审批回执 (pending_approval)"
                          description={
                            <div>
                              <div>
                                {receipt.rawResponse?.result?.evaluation
                                  ?.rationale ||
                                  receipt.errorMessage ||
                                  '该调用命中高危策略，已转入 Human-in-the-Loop 审批队列。'}
                              </div>
                              {receipt.rawResponse?.result?.approvalId && (
                                <div
                                  style={{
                                    marginTop: 4,
                                    fontFamily: 'monospace',
                                    fontSize: 11.5,
                                  }}
                                >
                                  approvalId:{' '}
                                  {receipt.rawResponse.result.approvalId}
                                </div>
                              )}
                            </div>
                          }
                        />
                      )}

                      {receipt.outcome === 'error' && (
                        <Alert
                          type="error"
                          showIcon
                          message="工具调用失败"
                          description={receipt.errorMessage}
                        />
                      )}

                      {formattedResultContent && (
                        <div
                          style={{
                            padding: '10px 12px',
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
                              style={{
                                fontSize: 11.5,
                                color: tokens.textSecondary,
                              }}
                            >
                              返回内容 (result.content)
                            </Text>
                            <Button
                              type="text"
                              size="small"
                              icon={<CopyOutlined />}
                              onClick={() => {
                                navigator.clipboard?.writeText(
                                  formattedResultContent
                                    .map((c) => c.text)
                                    .join('\n'),
                                );
                                message.success('已复制返回内容');
                              }}
                            >
                              复制
                            </Button>
                          </div>
                          {formattedResultContent.map((c) => (
                            <pre
                              key={c.key}
                              style={{
                                margin: 0,
                                fontSize: 12,
                                fontFamily:
                                  "'JetBrains Mono', ui-monospace, monospace",
                                color: tokens.textPrimary,
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                maxHeight: 240,
                                overflowY: 'auto',
                              }}
                            >
                              {c.text}
                            </pre>
                          ))}
                        </div>
                      )}

                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: 8,
                          background: tokens.surfaceSecondary,
                          border: `1px solid ${tokens.border}`,
                        }}
                      >
                        <Text
                          strong
                          style={{
                            fontSize: 11.5,
                            color: tokens.textSecondary,
                            display: 'block',
                            marginBottom: 6,
                          }}
                        >
                          原始 JSON-RPC 2.0 回执
                        </Text>
                        <pre
                          style={{
                            margin: 0,
                            fontSize: 11.5,
                            fontFamily:
                              "'JetBrains Mono', ui-monospace, monospace",
                            color: tokens.textSecondary,
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                            maxHeight: 200,
                            overflowY: 'auto',
                          }}
                        >
                          {JSON.stringify(receipt.rawResponse, null, 2)}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Card>
          </Col>
        </Row>
      )}
    </div>
  );
}
export default SkillsPage;
