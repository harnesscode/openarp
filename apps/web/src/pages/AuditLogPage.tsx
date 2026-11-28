import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Card, Table, Tag, Typography, Space, Input, Select, Button, Row, Col,
  Tabs, Empty, Alert, Drawer, Descriptions, Tooltip, message, Badge,
} from 'antd';
import {
  SafetyCertificateOutlined, ReloadOutlined, SearchOutlined,
  CheckCircleOutlined, CloseCircleOutlined, ClockCircleOutlined,
  CopyOutlined, EyeOutlined, FileProtectOutlined, ApiOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';
import {
  fetchMcpAuditLogs,
  fetchDecisions,
  fusionFetch,
  PERSONA_CHANGE_EVENT,
  McpAuditLogItem,
  DecisionBrief,
} from '../services/fusionApi';

const { Title, Text, Paragraph } = Typography;

interface OutboxRecordItem {
  id: string;
  decisionId: string;
  targetSystem?: string;
  status?: string;
  idempotencyKey?: string;
  externalVoucherNo?: string;
}

export function AuditLogPage() {
  const { isDark } = useTheme();

  const [loading, setLoading] = useState(false);
  const [mcpLogs, setMcpLogs] = useState<McpAuditLogItem[]>([]);
  const [mcpError, setMcpError] = useState<string | null>(null);

  const [decisions, setDecisions] = useState<DecisionBrief[]>([]);
  const [decisionsError, setDecisionsError] = useState<string | null>(null);
  const [outboxByDecision, setOutboxByDecision] = useState<Record<string, OutboxRecordItem>>({});

  // Tab 1 Filters (MCP & 5-Tier Pipeline)
  const [mcpSearch, setMcpSearch] = useState('');
  const [mcpDecisionFilter, setMcpDecisionFilter] = useState<string>('all');
  const [mcpStatusFilter, setMcpStatusFilter] = useState<string>('all');

  // Tab 2 Filters (Provenance Ledger)
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerRoleFilter, setLedgerRoleFilter] = useState<string>('all');

  // Detail Drawers
  const [inspectingMcp, setInspectingMcp] = useState<McpAuditLogItem | null>(null);
  const [inspectingDecision, setInspectingDecision] = useState<DecisionBrief | null>(null);

  const loadAuditCenter = useCallback(async () => {
    setLoading(true);
    setMcpError(null);
    setDecisionsError(null);

    try {
      const [mcpRes, decRes, outboxRes] = await Promise.allSettled([
        fetchMcpAuditLogs(),
        fetchDecisions(),
        fusionFetch<any>('/api/arp_outbox?pageSize=200', { method: 'GET' }),
      ]);

      if (mcpRes.status === 'fulfilled') {
        setMcpLogs(mcpRes.value.data || []);
      } else {
        setMcpLogs([]);
        setMcpError(mcpRes.reason?.message || '无法拉取 /api/ai/mcp/audit-logs');
      }

      if (decRes.status === 'fulfilled') {
        setDecisions(decRes.value.data || []);
      } else {
        setDecisions([]);
        setDecisionsError(decRes.reason?.message || '无法拉取 /api/ai/decisions');
      }

      if (outboxRes.status === 'fulfilled') {
        const list = outboxRes.value?.data ?? outboxRes.value ?? [];
        if (Array.isArray(list)) {
          const map: Record<string, OutboxRecordItem> = {};
          for (const item of list) {
            if (item?.decisionId) {
              map[String(item.decisionId)] = item;
            }
          }
          setOutboxByDecision(map);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAuditCenter();
  }, [loadAuditCenter]);

  useEffect(() => {
    const onPersonaChange = () => {
      loadAuditCenter();
    };
    window.addEventListener(PERSONA_CHANGE_EVENT, onPersonaChange);
    return () => window.removeEventListener(PERSONA_CHANGE_EVENT, onPersonaChange);
  }, [loadAuditCenter]);

  // Tab 1 filtered logs
  const filteredMcpLogs = useMemo(() => {
    return mcpLogs.filter((item) => {
      const dec = String(item.decision || '').toLowerCase();
      const st = String(item.status || '').toLowerCase();
      if (mcpDecisionFilter !== 'all' && dec !== mcpDecisionFilter) return false;
      if (mcpStatusFilter !== 'all' && st !== mcpStatusFilter) return false;
      if (mcpSearch) {
        const kw = mcpSearch.toLowerCase();
        return (
          String(item.method || item.action || '').toLowerCase().includes(kw) ||
          String(item.toolName || '').toLowerCase().includes(kw) ||
          String(item.persona || '').toLowerCase().includes(kw) ||
          String(item.auditSignature || '').toLowerCase().includes(kw) ||
          String(item.errorMessage || item.reason || '').toLowerCase().includes(kw)
        );
      }
      return true;
    });
  }, [mcpLogs, mcpDecisionFilter, mcpStatusFilter, mcpSearch]);

  // Tab 2: decisions with issued RFC 8785 provenanceHash
  const provenanceDecisions = useMemo(() => {
    return decisions.filter((d) => Boolean(d.provenanceHash || d.approvalReceipt?.provenanceHash));
  }, [decisions]);

  const filteredProvenanceDecisions = useMemo(() => {
    return provenanceDecisions.filter((d) => {
      if (ledgerRoleFilter !== 'all' && d.employeeRole !== ledgerRoleFilter) return false;
      if (ledgerSearch) {
        const kw = ledgerSearch.toLowerCase();
        const hash = (d.provenanceHash || d.approvalReceipt?.provenanceHash || '').toLowerCase();
        const outbox = outboxByDecision[d.id];
        return (
          d.title.toLowerCase().includes(kw) ||
          d.id.toLowerCase().includes(kw) ||
          hash.includes(kw) ||
          String(outbox?.id || d.outboxId || d.approvalReceipt?.outboxId || '').toLowerCase().includes(kw)
        );
      }
      return true;
    });
  }, [provenanceDecisions, ledgerRoleFilter, ledgerSearch, outboxByDecision]);

  const stats = useMemo(() => {
    const allowedCount = mcpLogs.filter((l) => String(l.decision || '').toLowerCase() === 'allow').length;
    const blockedOrAskCount = mcpLogs.filter((l) => {
      const d = String(l.decision || '').toLowerCase();
      return d === 'deny' || d === 'ask';
    }).length;
    return {
      mcpTotal: mcpLogs.length,
      allowedCount,
      blockedOrAskCount,
      provenanceCount: provenanceDecisions.length,
    };
  }, [mcpLogs, provenanceDecisions]);

  const handleCopyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      message.success('已复制 RFC 8785 SHA-256 存证哈希');
    } catch {
      message.warning('剪贴板复制不可用，请手动选中复制');
    }
  };

  const cardBg = isDark ? '#19191c' : '#ffffff';
  const borderColor = isDark ? '#27272a' : '#e4e4e7';
  const textPrimary = isDark ? '#f4f4f5' : '#18181b';
  const textSecondary = isDark ? '#a1a1aa' : '#71717a';

  const mcpColumns = [
    {
      title: '时间',
      key: 'timestamp',
      width: 170,
      render: (_: any, r: McpAuditLogItem) => {
        const ts = r.timestamp || r.createdAt;
        return (
          <span style={{ fontSize: 12, color: textSecondary }}>
            {ts ? new Date(ts).toLocaleString() : '-'}
          </span>
        );
      },
    },
    {
      title: '来源 / 渠道',
      key: 'source',
      width: 145,
      render: (_: any, r: McpAuditLogItem) => (
        <Tag color={r.source === 'permission_pipeline' ? 'purple' : 'blue'} style={{ borderRadius: 4 }}>
          {r.source || r.serverName || 'mcp'}
        </Tag>
      ),
    },
    {
      title: 'RPC 方法 / 工具',
      key: 'method',
      render: (_: any, r: McpAuditLogItem) => (
        <Space size={6} wrap>
          <code style={{ fontWeight: 600, color: textPrimary }}>{r.method || r.action || '-'}</code>
          {r.toolName && <Tag color="geekblue" style={{ margin: 0 }}>{r.toolName}</Tag>}
        </Space>
      ),
    },
    {
      title: 'ABAC 视角',
      dataIndex: 'persona',
      key: 'persona',
      width: 110,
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
        const dec = String(r.decision || '').toLowerCase();
        const st = String(r.status || '').toLowerCase();
        if (dec === 'deny' || st === 'denied') {
          return <Tag color="error" icon={<CloseCircleOutlined />}>DENY · 已拦截</Tag>;
        }
        if (dec === 'ask' || st === 'ask') {
          return <Tag color="warning" icon={<ClockCircleOutlined />}>ASK · 待人审</Tag>;
        }
        if (st === 'error') {
          return <Tag color="error">ERROR</Tag>;
        }
        return <Tag color="success" icon={<CheckCircleOutlined />}>ALLOW · 放行</Tag>;
      },
    },
    {
      title: '摘要 / 审计签名',
      key: 'summary',
      ellipsis: true,
      render: (_: any, r: McpAuditLogItem) => (
        <span style={{ fontSize: 12, color: textSecondary }}>
          {r.errorMessage || r.auditSignature || r.reason || '-'}
        </span>
      ),
    },
    {
      title: '耗时',
      dataIndex: 'durationMs',
      key: 'durationMs',
      width: 85,
      render: (ms: number) => <span style={{ fontSize: 12, color: textSecondary }}>{ms ?? 0}ms</span>,
    },
    {
      title: '操作',
      key: 'action',
      width: 90,
      render: (_: any, r: McpAuditLogItem) => (
        <Button size="small" type="link" icon={<EyeOutlined />} onClick={() => setInspectingMcp(r)}>
          详情
        </Button>
      ),
    },
  ];

  const ledgerColumns = [
    {
      title: '决策单 / 标题',
      key: 'title',
      render: (_: any, d: DecisionBrief) => (
        <div>
          <div style={{ fontWeight: 600, fontSize: 13.5, color: textPrimary }}>{d.title}</div>
          <div style={{ fontSize: 11.5, color: textSecondary, fontFamily: 'monospace' }}>
            ID: {d.id}
          </div>
        </div>
      ),
    },
    {
      title: '执行角色',
      dataIndex: 'employeeRole',
      key: 'employeeRole',
      width: 110,
      render: (role: string) => (
        <Tag color="purple" style={{ fontWeight: 500 }}>
          {String(role || 'cfo').toUpperCase()}
        </Tag>
      ),
    },
    {
      title: 'RFC 8785 SHA-256 存证哈希',
      key: 'provenanceHash',
      width: 280,
      render: (_: any, d: DecisionBrief) => {
        const hash = d.provenanceHash || d.approvalReceipt?.provenanceHash || '';
        return (
          <Space size={6}>
            <Tooltip title={hash}>
              <code
                style={{
                  fontSize: 12,
                  color: isDark ? '#34d399' : '#059669',
                  background: isDark ? '#142e2b' : '#f0fdf4',
                  padding: '2px 6px',
                  borderRadius: 4,
                  border: `1px solid ${isDark ? '#1e483e' : '#bbf7d0'}`,
                }}
              >
                {hash.slice(0, 12)}...{hash.slice(-10)}
              </code>
            </Tooltip>
            <Tooltip title="复制完整 SHA-256 存证哈希">
              <Button
                size="small"
                type="text"
                icon={<CopyOutlined />}
                onClick={() => handleCopyHash(hash)}
              />
            </Tooltip>
          </Space>
        );
      },
    },
    {
      title: 'Outbox 投递状态',
      key: 'outbox',
      width: 220,
      render: (_: any, d: DecisionBrief) => {
        const outbox = outboxByDecision[d.id];
        const outboxId = outbox?.id || d.outboxId || d.approvalReceipt?.outboxId;
        const outboxStatus = outbox?.status || d.approvalReceipt?.outboxStatus || (d.channel ? 'queued' : 'pending');
        const targetSystem = outbox?.targetSystem || d.channel || d.approvalReceipt?.channel || 'erp_outbox';
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Space size={6}>
              <Tag color={outboxStatus === 'dispatched' || outboxStatus === 'sent' ? 'success' : 'processing'} style={{ margin: 0 }}>
                {outboxStatus}
              </Tag>
              <Tag style={{ margin: 0, fontSize: 11 }}>{targetSystem}</Tag>
            </Space>
            {outboxId && (
              <code style={{ fontSize: 11, color: textSecondary }}>{outboxId}</code>
            )}
          </div>
        );
      },
    },
    {
      title: '签发时间',
      key: 'approvedAt',
      width: 170,
      render: (_: any, d: DecisionBrief) => {
        const ts = d.approvedAt || d.approvalReceipt?.approvedAt || d.updatedAt;
        return (
          <span style={{ fontSize: 12, color: textSecondary }}>
            {ts ? new Date(ts).toLocaleString() : '-'}
          </span>
        );
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 90,
      render: (_: any, d: DecisionBrief) => (
        <Button size="small" type="link" icon={<EyeOutlined />} onClick={() => setInspectingDecision(d)}>
          凭证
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
            <span style={{ fontSize: 24 }}>🛡️</span>
            <Title level={3} style={{ margin: 0, fontWeight: 700, letterSpacing: '-0.02em', color: textPrimary }}>
              OpenARP 双轨不可篡改审计中心
            </Title>
            <Tag color="green" style={{ borderRadius: 6, fontWeight: 600, fontSize: 11 }}>
              CE / EE 100% Real Persistence
            </Tag>
          </div>
          <Paragraph style={{ color: textSecondary, margin: '6px 0 0', fontSize: 13, maxWidth: 900 }}>
            双轨并行存证：左轨实时追踪 MCP 协议调用与 5 级权限网关拦截流水，右轨记录经 HITL 签发的 RFC 8785 规范化 SHA-256 决策存证与 Outbox 幂等投递凭证。
          </Paragraph>
        </div>

        <Button icon={<ReloadOutlined />} loading={loading} onClick={loadAuditCenter}>
          刷新双轨账本
        </Button>
      </div>

      {/* KPI Cards */}
      <Row gutter={[14, 14]} style={{ marginBottom: 18 }}>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>MCP / 网关审计记录</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: textPrimary }}>{stats.mcpTotal}</span>
              <span style={{ fontSize: 12, color: textSecondary }}>arp_mcp_audit_logs</span>
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>网关放行 (ALLOW)</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: '#10b981' }}>{stats.allowedCount}</span>
              <span style={{ fontSize: 12, color: textSecondary }}>已校验通过</span>
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>安全拦截 / 待审批</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: stats.blockedOrAskCount > 0 ? '#ef4444' : textPrimary }}>
                {stats.blockedOrAskCount}
              </span>
              <span style={{ fontSize: 12, color: textSecondary }}>DENY / ASK</span>
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>RFC 8785 已签发存证</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: '#8b5cf6' }}>{stats.provenanceCount}</span>
              <span style={{ fontSize: 12, color: textSecondary }}>SHA-256 Provenance</span>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Dual-Track Tabs */}
      <Card style={{ borderRadius: 8, background: cardBg, borderColor }}>
        <Tabs
          defaultActiveKey="mcp-gateway"
          items={[
            {
              key: 'mcp-gateway',
              label: (
                <Space size={6}>
                  <ApiOutlined />
                  <span>MCP 与 5 级权限网关审计流水</span>
                  <Badge count={mcpLogs.length} showZero color={isDark ? '#334155' : '#2563eb'} />
                </Space>
              ),
              children: (
                <div>
                  {mcpError && (
                    <Alert type="error" showIcon message={mcpError} style={{ marginBottom: 14 }} />
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
                    <Space wrap>
                      <Input
                        prefix={<SearchOutlined style={{ color: textSecondary }} />}
                        placeholder="搜索 RPC 方法、工具名、视角、签名..."
                        value={mcpSearch}
                        onChange={(e) => setMcpSearch(e.target.value)}
                        allowClear
                        style={{ width: 280 }}
                      />
                      <Select
                        value={mcpDecisionFilter}
                        onChange={setMcpDecisionFilter}
                        style={{ width: 150 }}
                        options={[
                          { value: 'all', label: '全部决策结果' },
                          { value: 'allow', label: 'ALLOW (放行)' },
                          { value: 'deny', label: 'DENY (拦截)' },
                          { value: 'ask', label: 'ASK (待审批)' },
                        ]}
                      />
                      <Select
                        value={mcpStatusFilter}
                        onChange={setMcpStatusFilter}
                        style={{ width: 150 }}
                        options={[
                          { value: 'all', label: '全部执行状态' },
                          { value: 'success', label: 'success' },
                          { value: 'denied', label: 'denied' },
                          { value: 'ask', label: 'ask' },
                          { value: 'error', label: 'error' },
                        ]}
                      />
                    </Space>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      共 {filteredMcpLogs.length} 条记录
                    </Text>
                  </div>

                  <Table
                    dataSource={filteredMcpLogs}
                    columns={mcpColumns}
                    rowKey="id"
                    loading={loading}
                    pagination={{ pageSize: 12, showSizeChanger: true }}
                    size="middle"
                    locale={{
                      emptyText: (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description="暂无 MCP 与权限网关审计流水（可在 MCP 网关管理页面发送一次 JSON-RPC 请求生成真实记录）"
                        />
                      ),
                    }}
                  />
                </div>
              ),
            },
            {
              key: 'provenance-ledger',
              label: (
                <Space size={6}>
                  <FileProtectOutlined />
                  <span>RFC 8785 决策存证账本 (Provenance Ledger)</span>
                  <Badge count={provenanceDecisions.length} showZero color="#8b5cf6" />
                </Space>
              ),
              children: (
                <div>
                  {decisionsError && (
                    <Alert type="error" showIcon message={decisionsError} style={{ marginBottom: 14 }} />
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
                    <Space wrap>
                      <Input
                        prefix={<SearchOutlined style={{ color: textSecondary }} />}
                        placeholder="搜索决策标题、ID、SHA-256 哈希、Outbox ID..."
                        value={ledgerSearch}
                        onChange={(e) => setLedgerSearch(e.target.value)}
                        allowClear
                        style={{ width: 320 }}
                      />
                      <Select
                        value={ledgerRoleFilter}
                        onChange={setLedgerRoleFilter}
                        style={{ width: 160 }}
                        options={[
                          { value: 'all', label: '全部决策角色' },
                          { value: 'cfo', label: 'CFO' },
                          { value: 'sales', label: 'Sales' },
                          { value: 'scm', label: 'SCM' },
                        ]}
                      />
                    </Space>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      已签发 {filteredProvenanceDecisions.length} 笔（共 {decisions.length} 笔决策）
                    </Text>
                  </div>

                  <Table
                    dataSource={filteredProvenanceDecisions}
                    columns={ledgerColumns}
                    rowKey="id"
                    loading={loading}
                    pagination={{ pageSize: 12, showSizeChanger: true }}
                    size="middle"
                    locale={{
                      emptyText: (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description="暂无已签发 RFC 8785 provenanceHash 的决策记录（前往「经营决策中心」签发审批后将自动写入不可篡改账本）"
                        />
                      ),
                    }}
                  />
                </div>
              ),
            },
          ]}
        />
      </Card>

      {/* MCP Audit Detail Drawer */}
      <Drawer
        title="MCP 与 5 级权限网关审计详情"
        open={!!inspectingMcp}
        onClose={() => setInspectingMcp(null)}
        width={620}
        styles={{ body: { background: isDark ? '#111113' : '#fbfbfb' } }}
      >
        {inspectingMcp && (
          <Space direction="vertical" size={14} style={{ width: '100%' }}>
            <Card size="small" style={{ background: cardBg, borderColor }}>
              <Descriptions column={2} size="small">
                <Descriptions.Item label="日志 ID"><code>{String(inspectingMcp.id)}</code></Descriptions.Item>
                <Descriptions.Item label="来源">{inspectingMcp.source || 'mcp'}</Descriptions.Item>
                <Descriptions.Item label="Method"><code>{inspectingMcp.method || inspectingMcp.action}</code></Descriptions.Item>
                <Descriptions.Item label="Tool">{inspectingMcp.toolName || '-'}</Descriptions.Item>
                <Descriptions.Item label="ABAC 视角">{inspectingMcp.persona || '-'}</Descriptions.Item>
                <Descriptions.Item label="网关决策">{inspectingMcp.decision || '-'}</Descriptions.Item>
                <Descriptions.Item label="状态">{inspectingMcp.status || '-'}</Descriptions.Item>
                <Descriptions.Item label="耗时">{inspectingMcp.durationMs ?? 0}ms</Descriptions.Item>
                {inspectingMcp.auditSignature && (
                  <Descriptions.Item label="审计签名" span={2}>
                    <code style={{ wordBreak: 'break-all' }}>{inspectingMcp.auditSignature}</code>
                  </Descriptions.Item>
                )}
                {inspectingMcp.errorMessage && (
                  <Descriptions.Item label="拦截 / 错误原因" span={2}>
                    <Text type="danger">{inspectingMcp.errorMessage}</Text>
                  </Descriptions.Item>
                )}
              </Descriptions>
            </Card>
            <Card size="small" title="请求载荷 (Request Payload)" style={{ background: cardBg, borderColor }}>
              <pre style={{ margin: 0, fontSize: 12, fontFamily: 'monospace', whiteSpace: 'pre-wrap', color: textPrimary }}>
                {JSON.stringify(inspectingMcp.requestPayload ?? {}, null, 2)}
              </pre>
            </Card>
            <Card size="small" title="响应载荷 (Response Payload)" style={{ background: cardBg, borderColor }}>
              <pre style={{ margin: 0, fontSize: 12, fontFamily: 'monospace', whiteSpace: 'pre-wrap', color: textPrimary }}>
                {JSON.stringify(inspectingMcp.responsePayload ?? {}, null, 2)}
              </pre>
            </Card>
          </Space>
        )}
      </Drawer>

      {/* Provenance Ledger Detail Drawer */}
      <Drawer
        title="RFC 8785 决策存证凭证详情"
        open={!!inspectingDecision}
        onClose={() => setInspectingDecision(null)}
        width={640}
        styles={{ body: { background: isDark ? '#111113' : '#fbfbfb' } }}
      >
        {inspectingDecision && (
          <Space direction="vertical" size={14} style={{ width: '100%' }}>
            <Card size="small" style={{ background: cardBg, borderColor }}>
              <Descriptions column={1} size="small">
                <Descriptions.Item label="决策标题">{inspectingDecision.title}</Descriptions.Item>
                <Descriptions.Item label="决策 ID"><code>{inspectingDecision.id}</code></Descriptions.Item>
                <Descriptions.Item label="RFC 8785 存证哈希">
                  <Space>
                    <code style={{ wordBreak: 'break-all', color: isDark ? '#34d399' : '#059669' }}>
                      {inspectingDecision.provenanceHash || inspectingDecision.approvalReceipt?.provenanceHash}
                    </code>
                    <Button
                      size="small"
                      icon={<CopyOutlined />}
                      onClick={() =>
                        handleCopyHash(
                          inspectingDecision.provenanceHash ||
                            inspectingDecision.approvalReceipt?.provenanceHash ||
                            '',
                        )
                      }
                    >
                      复制
                    </Button>
                  </Space>
                </Descriptions.Item>
                <Descriptions.Item label="Outbox ID">
                  <code>
                    {outboxByDecision[inspectingDecision.id]?.id ||
                      inspectingDecision.outboxId ||
                      inspectingDecision.approvalReceipt?.outboxId ||
                      '-'}
                  </code>
                </Descriptions.Item>
                <Descriptions.Item label="Outbox 投递状态">
                  <Tag color="processing">
                    {outboxByDecision[inspectingDecision.id]?.status ||
                      inspectingDecision.approvalReceipt?.outboxStatus ||
                      'pending'}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="选定方案">
                  <code>{inspectingDecision.selectedOptionId || '-'}</code>
                </Descriptions.Item>
                <Descriptions.Item label="签发时间">
                  {inspectingDecision.approvedAt
                    ? new Date(inspectingDecision.approvedAt).toLocaleString()
                    : '-'}
                </Descriptions.Item>
              </Descriptions>
            </Card>
            <Card size="small" title="规范化存证结构体 (provenanceRecord)" style={{ background: cardBg, borderColor }}>
              <pre style={{ margin: 0, fontSize: 12, fontFamily: 'monospace', whiteSpace: 'pre-wrap', color: textPrimary }}>
                {JSON.stringify(inspectingDecision.provenanceRecord ?? {}, null, 2)}
              </pre>
            </Card>
          </Space>
        )}
      </Drawer>
    </div>
  );
}
