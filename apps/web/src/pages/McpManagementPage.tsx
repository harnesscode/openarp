import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Card, Table, Tag, Typography, Space, Input, Button, Row, Col,
  Alert, Tabs, Empty, Tooltip, message, Descriptions, Select, Drawer,
} from 'antd';
import {
  ApiOutlined, ReloadOutlined, SearchOutlined, ThunderboltOutlined,
  FolderOpenOutlined, CodeOutlined, PlayCircleOutlined, CheckCircleOutlined,
  CloseCircleOutlined, SafetyCertificateOutlined, ClockCircleOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';
import {
  fusionFetch,
  fetchMcpAuditLogs,
  getActivePersona,
  PERSONA_CHANGE_EVENT,
  McpAuditLogItem,
} from '../services/fusionApi';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

export interface McpServerInfoState {
  serverName: string;
  serverVersion: string;
  protocolVersion: string;
  capabilities: Record<string, any>;
  latencyMs: number | null;
  healthy: boolean;
  error?: string;
}

export interface McpToolItem {
  name: string;
  description: string;
  inputSchema?: Record<string, any>;
}

export interface McpResourceItem {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

interface JsonRpcResultState {
  method: string;
  durationMs: number;
  ok: boolean;
  response: any;
  executedAt: string;
}

async function sendMcpRpc(method: string, params: Record<string, any> = {}, id: number | string = Date.now()) {
  const payload = {
    jsonrpc: '2.0',
    id,
    method,
    params,
  };
  return fusionFetch<any>('/api/mcp/rpc', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function McpManagementPage() {
  const { isDark } = useTheme();

  const [loading, setLoading] = useState(false);
  const [activePersona, setActivePersonaState] = useState(getActivePersona());

  const [serverInfo, setServerInfo] = useState<McpServerInfoState | null>(null);
  const [tools, setTools] = useState<McpToolItem[]>([]);
  const [resources, setResources] = useState<McpResourceItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<McpAuditLogItem[]>([]);
  const [rpcError, setRpcError] = useState<string | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);

  // Filters
  const [toolSearch, setToolSearch] = useState('');
  const [resourceSearch, setResourceSearch] = useState('');

  // Debug Console State
  const [debugMethod, setDebugMethod] = useState<string>('initialize');
  const [debugParamsText, setDebugParamsText] = useState<string>(
    JSON.stringify(
      {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'openarp-web-console', version: '2.0.0' },
      },
      null,
      2,
    ),
  );
  const [selectedResourceUri, setSelectedResourceUri] = useState<string>('mdl://schema');
  const [debugRunning, setDebugRunning] = useState(false);
  const [debugResult, setDebugResult] = useState<JsonRpcResultState | null>(null);

  // Schema / Audit detail drawer
  const [inspectingTool, setInspectingTool] = useState<McpToolItem | null>(null);
  const [inspectingAudit, setInspectingAudit] = useState<McpAuditLogItem | null>(null);

  const loadAuditLogs = useCallback(async () => {
    setAuditError(null);
    try {
      const res = await fetchMcpAuditLogs();
      setAuditLogs(res.data || []);
    } catch (err: any) {
      setAuditLogs([]);
      setAuditError(err?.message || '无法拉取 /api/ai/mcp/audit-logs');
    }
  }, []);

  const loadMcpData = useCallback(async () => {
    setLoading(true);
    setRpcError(null);

    try {
      const t0 = performance.now();
      const [initRes, toolsRes, resourcesRes, auditRes] = await Promise.allSettled([
        sendMcpRpc(
          'initialize',
          {
            protocolVersion: '2024-11-05',
            capabilities: {},
            clientInfo: { name: 'openarp-web-console', version: '2.0.0' },
          },
          1,
        ),
        sendMcpRpc('tools/list', {}, 2),
        sendMcpRpc('resources/list', {}, 3),
        fetchMcpAuditLogs(),
      ]);

      const elapsed = Math.round(performance.now() - t0);

      if (initRes.status === 'fulfilled') {
        const rpc = initRes.value;
        const result = rpc?.result ?? {};
        if (rpc?.error) {
          setServerInfo({
            serverName: 'openarp-enterprise-mcp',
            serverVersion: '-',
            protocolVersion: '-',
            capabilities: {},
            latencyMs: elapsed,
            healthy: false,
            error: rpc.error.message,
          });
          setRpcError(rpc.error.message);
        } else {
          setServerInfo({
            serverName: result?.serverInfo?.name || 'openarp-enterprise-mcp',
            serverVersion: result?.serverInfo?.version || '-',
            protocolVersion: result?.protocolVersion || '-',
            capabilities: result?.capabilities || {},
            latencyMs: elapsed,
            healthy: true,
          });
        }
      } else {
        setServerInfo({
          serverName: 'openarp-enterprise-mcp',
          serverVersion: '-',
          protocolVersion: '-',
          capabilities: {},
          latencyMs: null,
          healthy: false,
          error: initRes.reason?.message || 'MCP initialize failed',
        });
        setRpcError(initRes.reason?.message || 'POST /api/mcp/rpc initialize 请求失败');
      }

      if (toolsRes.status === 'fulfilled') {
        const list = toolsRes.value?.result?.tools;
        setTools(Array.isArray(list) ? list : []);
      } else {
        setTools([]);
      }

      if (resourcesRes.status === 'fulfilled') {
        const list = resourcesRes.value?.result?.resources;
        const parsed: McpResourceItem[] = Array.isArray(list) ? list : [];
        setResources(parsed);
        if (parsed.length > 0 && selectedResourceUri === 'mdl://schema') {
          setSelectedResourceUri(parsed[0].uri);
        }
      } else {
        setResources([]);
      }

      if (auditRes.status === 'fulfilled') {
        setAuditLogs(auditRes.value.data || []);
      } else {
        setAuditLogs([]);
        setAuditError(auditRes.reason?.message || '无法拉取 MCP 审计流水');
      }
    } finally {
      setLoading(false);
    }
  }, [selectedResourceUri]);

  useEffect(() => {
    loadMcpData();
  }, [loadMcpData]);

  useEffect(() => {
    const onPersonaChange = () => {
      setActivePersonaState(getActivePersona());
      loadMcpData();
    };
    window.addEventListener(PERSONA_CHANGE_EVENT, onPersonaChange);
    return () => window.removeEventListener(PERSONA_CHANGE_EVENT, onPersonaChange);
  }, [loadMcpData]);

  // Recent 24h audit logs calculation
  const recent24hLogs = useMemo(() => {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    return auditLogs.filter((log) => {
      const ts = log.timestamp || log.createdAt;
      if (!ts) return true;
      const parsed = new Date(ts).getTime();
      return Number.isNaN(parsed) || now - parsed <= dayMs;
    });
  }, [auditLogs]);

  const stats = useMemo(() => {
    const denied24h = recent24hLogs.filter(
      (l) => l.decision === 'deny' || l.status === 'denied' || l.decision === 'ask' || l.status === 'ask',
    ).length;
    return {
      toolsCount: tools.length,
      resourcesCount: resources.length,
      calls24h: recent24hLogs.length,
      intercepted24h: denied24h,
    };
  }, [tools, resources, recent24hLogs]);

  const filteredTools = useMemo(() => {
    if (!toolSearch) return tools;
    const kw = toolSearch.toLowerCase();
    return tools.filter(
      (t) => t.name.toLowerCase().includes(kw) || (t.description || '').toLowerCase().includes(kw),
    );
  }, [tools, toolSearch]);

  const filteredResources = useMemo(() => {
    if (!resourceSearch) return resources;
    const kw = resourceSearch.toLowerCase();
    return resources.filter(
      (r) =>
        r.uri.toLowerCase().includes(kw) ||
        r.name.toLowerCase().includes(kw) ||
        (r.description || '').toLowerCase().includes(kw),
    );
  }, [resources, resourceSearch]);

  const applyDebugPreset = (preset: 'initialize' | 'tools/list' | 'resources/list' | 'resources/read', customUri?: string) => {
    setDebugMethod(preset);
    if (preset === 'initialize') {
      setDebugParamsText(
        JSON.stringify(
          {
            protocolVersion: '2024-11-05',
            capabilities: {},
            clientInfo: { name: 'openarp-web-console', version: '2.0.0' },
          },
          null,
          2,
        ),
      );
    } else if (preset === 'tools/list' || preset === 'resources/list') {
      setDebugParamsText('{}');
    } else if (preset === 'resources/read') {
      const targetUri = customUri || selectedResourceUri || 'mdl://schema';
      setDebugParamsText(JSON.stringify({ uri: targetUri }, null, 2));
    }
  };

  const handlePrefillToolCall = (tool: McpToolItem) => {
    const props = tool.inputSchema?.properties || {};
    const sampleArgs: Record<string, any> = {};
    for (const [key, def] of Object.entries<any>(props)) {
      if (def?.type === 'number' || def?.type === 'integer') sampleArgs[key] = 0;
      else if (def?.type === 'boolean') sampleArgs[key] = false;
      else if (def?.type === 'array') sampleArgs[key] = [];
      else sampleArgs[key] = '';
    }
    setDebugMethod('tools/call');
    setDebugParamsText(JSON.stringify({ name: tool.name, arguments: sampleArgs }, null, 2));
    message.info(`已将工具 [${tool.name}] 填入下方在线 JSON-RPC 2.0 探活调试台`);
  };

  const handleExecuteRpc = async (overrideMethod?: string, overrideParams?: Record<string, any>) => {
    const methodToRun = overrideMethod || debugMethod.trim();
    if (!methodToRun) {
      message.warning('请输入 JSON-RPC method');
      return;
    }

    let parsedParams: Record<string, any> = {};
    if (overrideParams) {
      parsedParams = overrideParams;
    } else {
      try {
        parsedParams = debugParamsText.trim() ? JSON.parse(debugParamsText) : {};
      } catch (err: any) {
        message.error(`JSON 参数解析失败: ${err.message}`);
        return;
      }
    }

    setDebugRunning(true);
    const t0 = performance.now();
    try {
      const rpcRes = await sendMcpRpc(methodToRun, parsedParams, Date.now());
      const durationMs = Math.round(performance.now() - t0);
      const hasRpcError = Boolean(rpcRes?.error);
      setDebugResult({
        method: methodToRun,
        durationMs,
        ok: !hasRpcError,
        response: rpcRes,
        executedAt: new Date().toLocaleTimeString(),
      });
      if (hasRpcError) {
        message.warning(`JSON-RPC 返回拦截/错误: ${rpcRes.error.message}`);
      } else {
        message.success(`JSON-RPC [${methodToRun}] 调用成功 (${durationMs}ms)，审计记录已落库`);
      }
    } catch (err: any) {
      const durationMs = Math.round(performance.now() - t0);
      setDebugResult({
        method: methodToRun,
        durationMs,
        ok: false,
        response: { error: err?.message || 'Request failed' },
        executedAt: new Date().toLocaleTimeString(),
      });
      message.error(`调用失败: ${err?.message || 'Unknown error'}`);
    } finally {
      setDebugRunning(false);
      await loadAuditLogs();
    }
  };

  const cardBg = isDark ? '#19191c' : '#ffffff';
  const borderColor = isDark ? '#27272a' : '#e4e4e7';
  const textPrimary = isDark ? '#f4f4f5' : '#18181b';
  const textSecondary = isDark ? '#a1a1aa' : '#71717a';
  const codeBg = isDark ? '#111114' : '#f8fafc';

  const resourceUriOptions = useMemo(() => {
    const uris = new Set<string>(['mdl://schema']);
    for (const r of resources) {
      if (r.uri) uris.add(r.uri);
    }
    return Array.from(uris).map((uri) => ({ value: uri, label: uri }));
  }, [resources]);

  const toolColumns = [
    {
      title: '工具名称 (Tool Name)',
      dataIndex: 'name',
      key: 'name',
      width: 240,
      render: (name: string) => (
        <Space size={6}>
          <ThunderboltOutlined style={{ color: isDark ? '#60a5fa' : '#2563eb' }} />
          <code style={{ fontWeight: 600, color: textPrimary }}>{name}</code>
        </Space>
      ),
    },
    {
      title: '功能描述',
      dataIndex: 'description',
      key: 'description',
      render: (desc: string) => <span style={{ fontSize: 12.5, color: textSecondary }}>{desc || '-'}</span>,
    },
    {
      title: '入参字段',
      key: 'params',
      width: 220,
      render: (_: any, r: McpToolItem) => {
        const keys = Object.keys(r.inputSchema?.properties || {});
        const required: string[] = Array.isArray(r.inputSchema?.required) ? r.inputSchema.required : [];
        if (keys.length === 0) return <Text type="secondary">无参数</Text>;
        return (
          <Space size={4} wrap>
            {keys.slice(0, 4).map((k) => (
              <Tag key={k} color={required.includes(k) ? 'blue' : 'default'} style={{ fontSize: 11, margin: 0 }}>
                {k}{required.includes(k) ? '*' : ''}
              </Tag>
            ))}
            {keys.length > 4 && <Tag style={{ fontSize: 11, margin: 0 }}>+{keys.length - 4}</Tag>}
          </Space>
        );
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 190,
      render: (_: any, r: McpToolItem) => (
        <Space size={4}>
          <Button size="small" type="link" icon={<EyeOutlined />} onClick={() => setInspectingTool(r)}>
            Schema
          </Button>
          <Button size="small" type="link" icon={<PlayCircleOutlined />} onClick={() => handlePrefillToolCall(r)}>
            调试调用
          </Button>
        </Space>
      ),
    },
  ];

  const resourceColumns = [
    {
      title: '资源 URI',
      dataIndex: 'uri',
      key: 'uri',
      render: (uri: string) => (
        <Space size={6}>
          <FolderOpenOutlined style={{ color: '#10b981' }} />
          <code style={{ fontWeight: 600, color: isDark ? '#34d399' : '#059669' }}>{uri}</code>
        </Space>
      ),
    },
    {
      title: '资源名称',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => <span style={{ fontWeight: 500, color: textPrimary }}>{name}</span>,
    },
    {
      title: 'MIME 类型',
      dataIndex: 'mimeType',
      key: 'mimeType',
      width: 150,
      render: (m: string) => <Tag style={{ fontFamily: 'monospace' }}>{m || 'application/json'}</Tag>,
    },
    {
      title: '说明',
      dataIndex: 'description',
      key: 'description',
      render: (d: string) => <span style={{ fontSize: 12, color: textSecondary }}>{d || '-'}</span>,
    },
    {
      title: '操作',
      key: 'action',
      width: 130,
      render: (_: any, r: McpResourceItem) => (
        <Button
          size="small"
          type="link"
          icon={<PlayCircleOutlined />}
          onClick={() => {
            setSelectedResourceUri(r.uri);
            applyDebugPreset('resources/read', r.uri);
            handleExecuteRpc('resources/read', { uri: r.uri });
          }}
        >
          实时读取
        </Button>
      ),
    },
  ];

  const auditColumns = [
    {
      title: '时间',
      key: 'ts',
      width: 170,
      render: (_: any, r: McpAuditLogItem) => (
        <span style={{ fontSize: 12, color: textSecondary }}>
          {r.timestamp || r.createdAt ? new Date(r.timestamp || r.createdAt!).toLocaleString() : '-'}
        </span>
      ),
    },
    {
      title: 'RPC 方法 / 工具',
      key: 'method',
      render: (_: any, r: McpAuditLogItem) => (
        <Space size={6} wrap>
          <code style={{ fontWeight: 600, color: textPrimary }}>{r.method || r.action}</code>
          {r.toolName && <Tag color="blue" style={{ margin: 0 }}>{r.toolName}</Tag>}
        </Space>
      ),
    },
    {
      title: 'ABAC 身份视角',
      dataIndex: 'persona',
      key: 'persona',
      width: 120,
      render: (p: string) => (
        <Tag color={p === 'cfo' ? 'purple' : p === 'sales' ? 'cyan' : 'orange'}>
          {p || 'mcp'}
        </Tag>
      ),
    },
    {
      title: '5 级网关决策',
      key: 'decision',
      width: 150,
      render: (_: any, r: McpAuditLogItem) => {
        const d = (r.decision || '').toLowerCase();
        const s = (r.status || '').toLowerCase();
        if (d === 'deny' || s === 'denied') {
          return <Tag color="error" icon={<CloseCircleOutlined />}>DENY (拦截)</Tag>;
        }
        if (d === 'ask' || s === 'ask') {
          return <Tag color="warning" icon={<ClockCircleOutlined />}>ASK (待审批)</Tag>;
        }
        if (s === 'error') {
          return <Tag color="error">ERROR</Tag>;
        }
        return <Tag color="success" icon={<CheckCircleOutlined />}>ALLOW (放行)</Tag>;
      },
    },
    {
      title: '耗时',
      dataIndex: 'durationMs',
      key: 'durationMs',
      width: 90,
      render: (ms: number) => <span style={{ fontSize: 12, color: textSecondary }}>{ms ?? 0}ms</span>,
    },
    {
      title: '详情',
      key: 'detail',
      width: 90,
      render: (_: any, r: McpAuditLogItem) => (
        <Button size="small" type="link" onClick={() => setInspectingAudit(r)}>
          查看
        </Button>
      ),
    },
  ];

  return (
    <div className="openarp-page-container" style={{ minHeight: '100%' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 24 }}>🔌</span>
            <Title level={3} style={{ margin: 0, fontWeight: 700, letterSpacing: '-0.02em', color: textPrimary }}>
              MCP 企业协议网关与实时调试台
            </Title>
            <Tag color="blue" style={{ borderRadius: 6, fontWeight: 500, fontSize: 11 }}>
              JSON-RPC 2.0 · POST /api/mcp/rpc
            </Tag>
            <Tag color="purple" style={{ borderRadius: 6, fontWeight: 500, fontSize: 11 }}>
              当前视角: {activePersona.toUpperCase()}
            </Tag>
          </div>
          <Paragraph style={{ color: textSecondary, margin: '6px 0 0', fontSize: 13, maxWidth: 900 }}>
            直连服务端真实 JSON-RPC 2.0 MCP 协议网关（<code>{serverInfo?.serverName || 'openarp-enterprise-mcp'}</code>），
            实时获取协议能力、已注册工具清单、MDL/集合资源与 5 级权限管道审计落库记录。
          </Paragraph>
        </div>

        <Button icon={<ReloadOutlined />} loading={loading} onClick={loadMcpData}>
          重新握手探测
        </Button>
      </div>

      {rpcError && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16, borderRadius: 8 }}
          message="MCP 网关握手异常"
          description={rpcError}
        />
      )}

      {/* Server Capabilities Summary & KPIs */}
      <Row gutter={[14, 14]} style={{ marginBottom: 18 }}>
        <Col xs={24} md={12} lg={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor, height: '100%' }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>服务端标识 (initialize)</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Tag color={serverInfo?.healthy ? 'success' : 'error'} style={{ margin: 0 }}>
                {serverInfo?.healthy ? 'CONNECTED' : 'ERROR'}
              </Tag>
              <code style={{ fontSize: 13, fontWeight: 700, color: textPrimary }}>
                {serverInfo?.serverName || 'openarp-enterprise-mcp'}
              </code>
            </div>
            <div style={{ fontSize: 11.5, color: textSecondary, marginTop: 6 }}>
              协议版本: <code>{serverInfo?.protocolVersion || '-'}</code> · 服务端 v{serverInfo?.serverVersion || '-'}
              {serverInfo?.latencyMs !== null && serverInfo?.latencyMs !== undefined && ` · ${serverInfo.latencyMs}ms`}
            </div>
          </Card>
        </Col>

        <Col xs={12} md={6} lg={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor, height: '100%' }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>已暴露 MCP 工具 (tools/list)</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: isDark ? '#60a5fa' : '#2563eb' }}>
                {stats.toolsCount}
              </span>
              <span style={{ fontSize: 12, color: textSecondary }}>Real Tools</span>
            </div>
          </Card>
        </Col>

        <Col xs={12} md={6} lg={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor, height: '100%' }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>已暴露 MCP 资源 (resources/list)</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: '#10b981' }}>
                {stats.resourcesCount}
              </span>
              <span style={{ fontSize: 12, color: textSecondary }}>MDL / Collections</span>
            </div>
          </Card>
        </Col>

        <Col xs={12} md={6} lg={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor, height: '100%' }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>近 24 小时调用 / 拦截</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: textPrimary }}>{stats.calls24h}</span>
              <span style={{ fontSize: 12, color: stats.intercepted24h > 0 ? '#ef4444' : '#10b981' }}>
                {stats.intercepted24h} 次拦截/审批
              </span>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Online JSON-RPC 2.0 Probe & Debug Console */}
      <Card
        style={{
          marginBottom: 20,
          borderRadius: 8,
          background: cardBg,
          borderColor,
        }}
        title={
          <Space>
            <CodeOutlined style={{ color: isDark ? '#60a5fa' : '#2563eb' }} />
            <span style={{ color: textPrimary }}>在线 JSON-RPC 2.0 探活调试台</span>
            <Tag color="geekblue" style={{ fontSize: 11 }}>真实请求 POST /api/mcp/rpc 并落库审计</Tag>
          </Space>
        }
        extra={
          <Space wrap size={6}>
            <Button
              size="small"
              onClick={() => {
                applyDebugPreset('initialize');
                handleExecuteRpc('initialize', {
                  protocolVersion: '2024-11-05',
                  capabilities: {},
                  clientInfo: { name: 'openarp-web-console', version: '2.0.0' },
                });
              }}
            >
              一键 initialize
            </Button>
            <Button
              size="small"
              onClick={() => {
                applyDebugPreset('tools/list');
                handleExecuteRpc('tools/list', {});
              }}
            >
              一键 tools/list
            </Button>
            <Button
              size="small"
              onClick={() => {
                applyDebugPreset('resources/list');
                handleExecuteRpc('resources/list', {});
              }}
            >
              一键 resources/list
            </Button>
            <Button
              size="small"
              type="primary"
              ghost
              onClick={() => {
                applyDebugPreset('resources/read', selectedResourceUri);
                handleExecuteRpc('resources/read', { uri: selectedResourceUri });
              }}
            >
              一键 resources/read
            </Button>
          </Space>
        }
      >
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={11}>
            <Space direction="vertical" size={10} style={{ width: '100%' }}>
              <Row gutter={8}>
                <Col span={12}>
                  <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>JSON-RPC Method</div>
                  <Input
                    value={debugMethod}
                    onChange={(e) => setDebugMethod(e.target.value)}
                    placeholder="initialize / tools/list / resources/read / tools/call"
                    style={{ fontFamily: 'monospace' }}
                  />
                </Col>
                <Col span={12}>
                  <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>快速选择资源 URI（用于 resources/read）</div>
                  <Select
                    style={{ width: '100%' }}
                    value={selectedResourceUri}
                    options={resourceUriOptions}
                    onChange={(uri) => {
                      setSelectedResourceUri(uri);
                      applyDebugPreset('resources/read', uri);
                    }}
                  />
                </Col>
              </Row>

              <div>
                <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>Params (JSON)</div>
                <TextArea
                  rows={7}
                  value={debugParamsText}
                  onChange={(e) => setDebugParamsText(e.target.value)}
                  style={{ fontFamily: 'monospace', fontSize: 12, background: codeBg, color: textPrimary }}
                />
              </div>

              <Button
                type="primary"
                icon={<PlayCircleOutlined />}
                loading={debugRunning}
                onClick={() => handleExecuteRpc()}
              >
                发送 JSON-RPC 2.0 请求
              </Button>
            </Space>
          </Col>

          <Col xs={24} lg={13}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: textSecondary }}>
                服务端真实响应 (Response)
              </span>
              {debugResult && (
                <Space size={6}>
                  <Tag color={debugResult.ok ? 'success' : 'error'}>
                    {debugResult.ok ? '200 OK' : 'ERROR / BLOCKED'}
                  </Tag>
                  <Tag>{debugResult.method}</Tag>
                  <Text type="secondary" style={{ fontSize: 11.5 }}>
                    {debugResult.durationMs}ms · {debugResult.executedAt}
                  </Text>
                </Space>
              )}
            </div>
            <pre
              style={{
                margin: 0,
                padding: 12,
                borderRadius: 6,
                background: codeBg,
                border: `1px solid ${borderColor}`,
                color: isDark ? '#e4e4e7' : '#18181b',
                fontSize: 12,
                fontFamily: 'monospace',
                height: 235,
                overflow: 'auto',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {debugResult
                ? JSON.stringify(debugResult.response, null, 2)
                : '// 点击上方一键探活按钮或「发送 JSON-RPC 2.0 请求」查看实时服务端响应，审计记录将同步刷新。'}
            </pre>
          </Col>
        </Row>
      </Card>

      {/* Tabs: Tools / Resources / 24h Audit Logs */}
      <Card style={{ borderRadius: 8, background: cardBg, borderColor }}>
        <Tabs
          defaultActiveKey="tools"
          items={[
            {
              key: 'tools',
              label: (
                <Space size={6}>
                  <ThunderboltOutlined />
                  <span>已暴露工具清单 ({tools.length})</span>
                </Space>
              ),
              children: (
                <div>
                  <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <Input
                      prefix={<SearchOutlined style={{ color: textSecondary }} />}
                      placeholder="按工具名或描述搜索..."
                      value={toolSearch}
                      onChange={(e) => setToolSearch(e.target.value)}
                      allowClear
                      style={{ maxWidth: 320 }}
                    />
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      来自 <code>tools/list</code> 实时发现，受 5 级 PermissionPipeline 管控
                    </Text>
                  </div>
                  <Table
                    dataSource={filteredTools}
                    columns={toolColumns}
                    rowKey="name"
                    loading={loading}
                    pagination={{ pageSize: 10 }}
                    size="middle"
                    locale={{ emptyText: <Empty description="暂无已暴露的 MCP 工具" /> }}
                  />
                </div>
              ),
            },
            {
              key: 'resources',
              label: (
                <Space size={6}>
                  <FolderOpenOutlined />
                  <span>已暴露资源清单 ({resources.length})</span>
                </Space>
              ),
              children: (
                <div>
                  <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <Input
                      prefix={<SearchOutlined style={{ color: textSecondary }} />}
                      placeholder="按资源 URI 或名称搜索..."
                      value={resourceSearch}
                      onChange={(e) => setResourceSearch(e.target.value)}
                      allowClear
                      style={{ maxWidth: 320 }}
                    />
                    <Tooltip title="也可在上方调试台直接读取 mdl://schema">
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        支持 <code>openarp://collections/*</code> 与 <code>mdl://schema</code>
                      </Text>
                    </Tooltip>
                  </div>
                  <Table
                    dataSource={filteredResources}
                    columns={resourceColumns}
                    rowKey="uri"
                    loading={loading}
                    pagination={{ pageSize: 10 }}
                    size="middle"
                    locale={{ emptyText: <Empty description="暂无已暴露的 MCP 资源" /> }}
                  />
                </div>
              ),
            },
            {
              key: 'audit',
              label: (
                <Space size={6}>
                  <SafetyCertificateOutlined />
                  <span>近 24 小时 MCP 调用与拦截流水 ({recent24hLogs.length})</span>
                </Space>
              ),
              children: (
                <div>
                  {auditError && (
                    <Alert type="error" showIcon message={auditError} style={{ marginBottom: 12 }} />
                  )}
                  <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      数据源：<code>GET /api/ai/mcp/audit-logs</code>（真实持久化表 <code>arp_mcp_audit_logs</code>）
                    </Text>
                    <Button size="small" icon={<ReloadOutlined />} onClick={loadAuditLogs}>
                      刷新流水
                    </Button>
                  </div>
                  <Table
                    dataSource={recent24hLogs}
                    columns={auditColumns}
                    rowKey="id"
                    loading={loading}
                    pagination={{ pageSize: 10 }}
                    size="middle"
                    locale={{ emptyText: <Empty description="近 24 小时暂无 MCP 调用与拦截记录，可点击上方调试台触发一次真实 RPC 调用" /> }}
                  />
                </div>
              ),
            },
          ]}
        />
      </Card>

      {/* Tool Schema Drawer */}
      <Drawer
        title={`工具 Schema 详情：${inspectingTool?.name || ''}`}
        open={!!inspectingTool}
        onClose={() => setInspectingTool(null)}
        width={560}
        styles={{ body: { background: isDark ? '#111113' : '#fbfbfb' } }}
      >
        {inspectingTool && (
          <Space direction="vertical" size={14} style={{ width: '100%' }}>
            <Card size="small" style={{ background: cardBg, borderColor }}>
              <Descriptions column={1} size="small">
                <Descriptions.Item label="Tool Name">
                  <code>{inspectingTool.name}</code>
                </Descriptions.Item>
                <Descriptions.Item label="Description">{inspectingTool.description || '-'}</Descriptions.Item>
              </Descriptions>
            </Card>
            <Card size="small" title="inputSchema (JSON Schema)" style={{ background: cardBg, borderColor }}>
              <pre
                style={{
                  margin: 0,
                  fontSize: 12,
                  fontFamily: 'monospace',
                  color: textPrimary,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {JSON.stringify(inspectingTool.inputSchema || {}, null, 2)}
              </pre>
            </Card>
          </Space>
        )}
      </Drawer>

      {/* Audit Log Detail Drawer */}
      <Drawer
        title="MCP 审计记录详情"
        open={!!inspectingAudit}
        onClose={() => setInspectingAudit(null)}
        width={620}
        styles={{ body: { background: isDark ? '#111113' : '#fbfbfb' } }}
      >
        {inspectingAudit && (
          <Space direction="vertical" size={14} style={{ width: '100%' }}>
            <Card size="small" style={{ background: cardBg, borderColor }}>
              <Descriptions column={2} size="small">
                <Descriptions.Item label="记录 ID"><code>{String(inspectingAudit.id)}</code></Descriptions.Item>
                <Descriptions.Item label="来源">{inspectingAudit.source || 'mcp'}</Descriptions.Item>
                <Descriptions.Item label="Method"><code>{inspectingAudit.method || inspectingAudit.action}</code></Descriptions.Item>
                <Descriptions.Item label="Tool">{inspectingAudit.toolName || '-'}</Descriptions.Item>
                <Descriptions.Item label="Persona">{inspectingAudit.persona || '-'}</Descriptions.Item>
                <Descriptions.Item label="Decision">{inspectingAudit.decision || '-'}</Descriptions.Item>
                <Descriptions.Item label="Status">{inspectingAudit.status || '-'}</Descriptions.Item>
                <Descriptions.Item label="耗时">{inspectingAudit.durationMs ?? 0}ms</Descriptions.Item>
                {inspectingAudit.auditSignature && (
                  <Descriptions.Item label="审计签名" span={2}>
                    <code style={{ wordBreak: 'break-all' }}>{inspectingAudit.auditSignature}</code>
                  </Descriptions.Item>
                )}
                {inspectingAudit.errorMessage && (
                  <Descriptions.Item label="拦截/错误信息" span={2}>
                    <Text type="danger">{inspectingAudit.errorMessage}</Text>
                  </Descriptions.Item>
                )}
              </Descriptions>
            </Card>
            <Card size="small" title="Request Payload" style={{ background: cardBg, borderColor }}>
              <pre style={{ margin: 0, fontSize: 12, fontFamily: 'monospace', whiteSpace: 'pre-wrap', color: textPrimary }}>
                {JSON.stringify(inspectingAudit.requestPayload ?? {}, null, 2)}
              </pre>
            </Card>
            <Card size="small" title="Response Payload" style={{ background: cardBg, borderColor }}>
              <pre style={{ margin: 0, fontSize: 12, fontFamily: 'monospace', whiteSpace: 'pre-wrap', color: textPrimary }}>
                {JSON.stringify(inspectingAudit.responsePayload ?? {}, null, 2)}
              </pre>
            </Card>
          </Space>
        )}
      </Drawer>
    </div>
  );
}
