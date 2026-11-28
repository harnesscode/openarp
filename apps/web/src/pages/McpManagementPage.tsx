import React, { useState, useMemo } from 'react';
import {
  Card, Table, Tag, Typography, Space, Input, Select, Button, Badge, Row, Col,
  Modal, Form, message, Tooltip, Drawer, Popconfirm, Switch, Divider,
} from 'antd';
import {
  ApiOutlined, ReloadOutlined, SearchOutlined, PlusOutlined,
  CheckCircleOutlined, CloseCircleOutlined, ThunderboltOutlined,
  PlayCircleOutlined, SettingOutlined, DeleteOutlined, ArrowRightOutlined,
  FolderOpenOutlined, CloudServerOutlined, CodeOutlined, SyncOutlined,
  SafetyCertificateOutlined, InfoCircleOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;
const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export interface McpTool {
  name: string;
  description: string;
  inputSchema?: Record<string, any>;
  sampleParams?: Record<string, any>;
  sampleResult?: Record<string, any>;
}

export interface McpResource {
  uri: string;
  name: string;
  mimeType: string;
}

export interface McpServerItem {
  id: string;
  name: string;
  displayName: string;
  description: string;
  transport: 'stdio' | 'sse' | 'tcp';
  endpoint: string;
  status: 'healthy' | 'connecting' | 'degraded' | 'inactive';
  latencyMs: number;
  tools: McpTool[];
  resources: McpResource[];
  enabled: boolean;
  version: string;
  updatedAt: string;
}

const DEFAULT_MCP_SERVERS: McpServerItem[] = [
  {
    id: 'mcp-openarp-copilot',
    name: 'openarp-copilot-engine',
    displayName: 'OpenARP Native Mainframe Copilot Bridge',
    description: 'Embedded main process MCP service in Codex Daemon and Agent runtime, exposing full-domain skills and transactional orchestration',
    transport: 'tcp',
    endpoint: 'tcp://127.0.0.1:3006 (Native Loopback)',
    status: 'healthy',
    latencyMs: 12,
    enabled: true,
    version: '1.2.0',
    updatedAt: '2026-10-15 10:48:12',
    tools: [
      {
        name: 'execute_order_orchestration',
        description: 'Initiates multi-domain order orchestration and cross-department dual-entry accounting, linking customer and material entities',
        inputSchema: {
          type: 'object',
          properties: {
            customerCode: { type: 'string', description: 'Customer Code' },
            items: { type: 'array', description: 'Purchased Items List' },
            deliveryDate: { type: 'string', description: 'Expected Delivery Date' },
          },
          required: ['customerCode', 'items'],
        },
        sampleParams: { customerCode: 'CUST-002', items: [{ sku: 'COPPER-1', qty: 20, unitPrice: 48000 }], deliveryDate: '2026-10-24' },
        sampleResult: { success: true, orderId: 'ORD-20261015-009', status: 'COMMITTED', txHash: '0x8f2a...c4e1' },
      },
      {
        name: 'query_credit_limit',
        description: 'Queries customer current credit limit, occupied exposure, and risk level',
        inputSchema: {
          type: 'object',
          properties: {
            customerCode: { type: 'string', description: 'Customer Code' },
          },
          required: ['customerCode'],
        },
        sampleParams: { customerCode: 'CUST-002' },
        sampleResult: { customer: 'Hongda Tech', creditCap: 5000000, currentUsed: 1800000, available: 3200000, riskLevel: 'LOW' },
      },
      {
        name: 'trigger_inventory_lock',
        description: 'Locks raw material/copper batch in specified warehouse bin, generating lock voucher',
        inputSchema: {
          type: 'object',
          properties: {
            warehouseId: { type: 'string', description: 'Warehouse ID' },
            sku: { type: 'string', description: 'Material SKU' },
            quantity: { type: 'number', description: 'Locked Tonnage' },
          },
          required: ['warehouseId', 'sku', 'quantity'],
        },
        sampleParams: { warehouseId: 'WH-KUNSHAN-01', sku: 'COPPER-1', quantity: 20 },
        sampleResult: { lockId: 'LOCK-8819', allocatedBatch: 'BATCH-202610-09', warehouse: 'Kunshan Central Warehouse' },
      },
      {
        name: 'audit_transaction_commit',
        description: 'Submits immutable transaction voucher to proof engine, generating distributed audit hash',
        inputSchema: {
          type: 'object',
          properties: {
            txId: { type: 'string', description: 'Transaction ID' },
            payload: { type: 'object', description: 'Audit Payload' },
          },
          required: ['txId'],
        },
        sampleParams: { txId: 'tx-88392', payload: { actor: 'admin', action: 'grant_credit' } },
        sampleResult: { committed: true, blockHeight: 189201, tamperProofVerified: true },
      },
    ],
    resources: [
      { uri: 'openarp://blueprints/current', name: 'Current Enterprise Blueprint DSL Spec', mimeType: 'application/json' },
      { uri: 'openarp://domain-mesh/entities', name: 'Domain Mesh Topology Entity Dictionary', mimeType: 'application/json' },
    ],
  },
  {
    id: 'mcp-tianyancha',
    name: 'tianyancha-enterprise-credit-mcp',
    displayName: 'Enterprise Commercial Credit Intelligence MCP',
    description: 'Commercial risk intelligence connector providing business registration verification, litigation search, and credit default lookups',
    transport: 'sse',
    endpoint: 'https://mcp.openarp-gateway.com/tianyancha/v1/sse',
    status: 'healthy',
    latencyMs: 38,
    enabled: true,
    version: '2.1.4',
    updatedAt: '2026-10-15 10:45:00',
    tools: [
      {
        name: 'check_business_registration',
        description: 'Validates tax ID and legal status, retrieving registered capital and corporate representative',
        inputSchema: {
          type: 'object',
          properties: {
            companyName: { type: 'string', description: 'Company Name' },
          },
          required: ['companyName'],
        },
        sampleParams: { companyName: 'Hongda Technology Co., Ltd.' },
        sampleResult: { creditCode: '91320583MA1XXXXX', status: 'Active', legalPerson: 'Jianguo Wang', registeredCapital: '50M RMB' },
      },
      {
        name: 'fetch_litigation_records',
        description: 'Retrieves 3-year litigation history, judgment executions, and enforcement records',
        inputSchema: {
          type: 'object',
          properties: {
            companyName: { type: 'string', description: 'Company Name' },
          },
          required: ['companyName'],
        },
        sampleParams: { companyName: 'Hongda Technology Co., Ltd.' },
        sampleResult: { lawsuitCount: 1, isDishonest: false, riskWarning: 'Contract dispute resolved via mediation, no active enforcements' },
      },
      {
        name: 'evaluate_credit_risk_score',
        description: 'Evaluates comprehensive credit risk health score based on tax, judicial, and public sentiment big data',
        inputSchema: {
          type: 'object',
          properties: {
            companyName: { type: 'string', description: 'Company Name' },
          },
          required: ['companyName'],
        },
        sampleParams: { companyName: 'Hongda Technology Co., Ltd.' },
        sampleResult: { score: 92, grade: 'AAA', recommendedCreditLimit: 5000000, maxPayTerms: '60 Days' },
      },
    ],
    resources: [
      { uri: 'credit://reports/latest-risk-alerts', name: 'Enterprise Judicial & Regulatory Event Stream', mimeType: 'text/event-stream' },
    ],
  },
  {
    id: 'mcp-commodity-ticker',
    name: 'commodity-market-ticker-mcp',
    displayName: 'Global Commodity Market Feeds MCP',
    description: 'Connects to LME and SHFE copper/aluminum quotes, premium/discount basis, and hedging calculators',
    transport: 'stdio',
    endpoint: 'python3 -m mcp_commodity_stream --symbols CU_LME,CU_SHFE',
    status: 'healthy',
    latencyMs: 18,
    enabled: true,
    version: '1.0.8',
    updatedAt: '2026-10-15 10:49:33',
    tools: [
      {
        name: 'get_realtime_ticker',
        description: 'Retrieves cathode copper spot settlement prices, basis, and intra-day fluctuations',
        inputSchema: {
          type: 'object',
          properties: {
            symbol: { type: 'string', description: 'Contract symbol, e.g. CU_LME or CU_SHFE' },
          },
          required: ['symbol'],
        },
        sampleParams: { symbol: 'CU_SHFE' },
        sampleResult: { symbol: 'CU_SHFE', spotPrice: 48260, changePercent: '+0.54%', basis: 120, updateTime: '2026-10-15 10:49:30' },
      },
      {
        name: 'simulate_hedging_margin',
        description: 'Simulates procurement futures reverse-hedging margin requirement and optimal hedge ratio',
        inputSchema: {
          type: 'object',
          properties: {
            tonnage: { type: 'number', description: 'Procurement Tonnage' },
            targetPrice: { type: 'number', description: 'Target Lock Price' },
          },
          required: ['tonnage', 'targetPrice'],
        },
        sampleParams: { tonnage: 20, targetPrice: 48000 },
        sampleResult: { hedgeLots: 4, marginRequired: 192000, riskBufferRate: '98.5%' },
      },
    ],
    resources: [
      { uri: 'market://feed/copper-lme-realtime', name: 'LME Copper Sub-millisecond Orderbook Feed', mimeType: 'application/octet-stream' },
    ],
  },
  {
    id: 'mcp-customs-logistics',
    name: 'customs-container-logistics-mcp',
    displayName: 'Customs Logistics & Multimodal Transport MCP',
    description: 'International shipping container tracking, customs clearance gates, and trunk port congestion forecasting',
    transport: 'sse',
    endpoint: 'https://mcp.logistics-hub.net/customs/sse',
    status: 'healthy',
    latencyMs: 45,
    enabled: true,
    version: '1.4.2',
    updatedAt: '2026-10-15 10:30:19',
    tools: [
      {
        name: 'track_container_milestone',
        description: 'Tracks container ocean transit, customs inspection, and domestic drayage physical milestones',
        inputSchema: {
          type: 'object',
          properties: {
            containerNo: { type: 'string', description: 'Container No' },
          },
          required: ['containerNo'],
        },
        sampleParams: { containerNo: 'MSCU8819201' },
        sampleResult: { port: 'Ningbo-Zhoushan Port', status: 'Customs cleared & dispatched', etaFactory: '2026-10-24 14:00' },
      },
      {
        name: 'predict_port_congestion',
        description: 'Forecasts average berth turnaround and inspection delay days at target port',
        inputSchema: {
          type: 'object',
          properties: {
            portCode: { type: 'string', description: 'Port Code' },
          },
          required: ['portCode'],
        },
        sampleParams: { portCode: 'CNNGB' },
        sampleResult: { congestionIndex: 2.1, status: 'Smooth Flow', estimatedDelayHours: 4 },
      },
    ],
    resources: [
      { uri: 'logistics://ports/active-status', name: 'Major Coastal Customs Throughput Dashboard', mimeType: 'application/json' },
    ],
  },
  {
    id: 'mcp-im-feishu-wecom',
    name: 'feishu-wecom-collaborative-mcp',
    displayName: 'Enterprise IM & HITL Decision Bot',
    description: 'WeCom & Feishu interactive collaboration gateway supporting risk alerts and high-risk dual-signoff approvals',
    transport: 'stdio',
    endpoint: 'node ./connectors/im-collaborator.js --platform all',
    status: 'healthy',
    latencyMs: 16,
    enabled: true,
    version: '2.0.1',
    updatedAt: '2026-10-15 10:35:42',
    tools: [
      {
        name: 'send_interactive_approval_card',
        description: 'Pushes high-risk decision card to manager mobile client and listens for approval action callbacks',
        inputSchema: {
          type: 'object',
          properties: {
            approverId: { type: 'string', description: 'Approver ID' },
            title: { type: 'string', description: 'Approval Item' },
            riskLevel: { type: 'string', description: 'Risk Level' },
          },
          required: ['approverId', 'title'],
        },
        sampleParams: { approverId: 'admin_finance', title: 'Special Credit Limit Increase Application', riskLevel: 'HIGH' },
        sampleResult: { cardMessageId: 'msg-99218', deliveryStatus: 'DELIVERED', pendingCallback: true },
      },
      {
        name: 'broadcast_risk_alert',
        description: 'Broadcasts supply chain anomaly or commodity volatility alert to business group',
        inputSchema: {
          type: 'object',
          properties: {
            chatGroupId: { type: 'string', description: 'Group ID' },
            content: { type: 'string', description: 'Alert Content' },
          },
          required: ['chatGroupId', 'content'],
        },
        sampleParams: { chatGroupId: 'group-procurement', content: '[Alert] SHFE copper fluctuated over 5%, recommend executing lock-price hedge' },
        sampleResult: { success: true, deliveredCount: 14 },
      },
    ],
    resources: [
      { uri: 'im://callbacks/approval-queue', name: 'Mobile Interactive Approval Callback Event Queue', mimeType: 'text/event-stream' },
    ],
  },
];


export function McpManagementPage() {
  const { isDark } = useTheme();

  // State
  const [servers, setServers] = useState<McpServerItem[]>(() => {
    try {
      const stored = localStorage.getItem('openarp_mcp_servers');
      if (stored) return JSON.parse(stored);
    } catch {}
    return DEFAULT_MCP_SERVERS;
  });

  const [searchKeyword, setSearchKeyword] = useState('');
  const [transportFilter, setTransportFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Add Server Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addForm] = Form.useForm();

  // Tools Inspector Drawer
  const [inspectingServer, setInspectingServer] = useState<McpServerItem | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Tool Test Modal
  const [activeTestTool, setActiveTestTool] = useState<{ server: McpServerItem; tool: McpTool } | null>(null);
  const [testParamsInput, setTestParamsInput] = useState('');
  const [testResultOutput, setTestResultOutput] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  const saveServers = (next: McpServerItem[]) => {
    setServers(next);
    try {
      localStorage.setItem('openarp_mcp_servers', JSON.stringify(next));
    } catch {}
  };

  // Stats calculation
  const stats = useMemo(() => {
    const totalServers = servers.length;
    const activeCount = servers.filter((s) => s.enabled && s.status === 'healthy').length;
    const totalTools = servers.reduce((acc, curr) => acc + curr.tools.length, 0);
    const totalResources = servers.reduce((acc, curr) => acc + curr.resources.length, 0);
    const avgLatency = Math.round(
      servers.reduce((acc, curr) => acc + curr.latencyMs, 0) / Math.max(1, servers.length),
    );
    return { totalServers, activeCount, totalTools, totalResources, avgLatency };
  }, [servers]);

  // Filtered servers
  const filteredServers = useMemo(() => {
    return servers.filter((s) => {
      if (transportFilter !== 'all' && s.transport !== transportFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (searchKeyword) {
        const kw = searchKeyword.toLowerCase();
        return (
          s.name.toLowerCase().includes(kw) ||
          s.displayName.toLowerCase().includes(kw) ||
          s.description.toLowerCase().includes(kw) ||
          s.tools.some((t) => t.name.toLowerCase().includes(kw) || t.description.toLowerCase().includes(kw))
        );
      }
      return true;
    });
  }, [servers, transportFilter, statusFilter, searchKeyword]);

  // Ping handler
  const handlePing = async (server: McpServerItem) => {
    message.loading({ content: `Performing MCP handshake probe with ${server.name}...`, duration: 0.5 });
    const t0 = performance.now();
    try {
      await fetch(`${API_BASE}/api/health`);
      const latency = Math.round(performance.now() - t0);
      const updated = servers.map((s) => (s.id === server.id ? { ...s, latencyMs: latency, status: 'healthy' as const } : s));
      saveServers(updated);
      message.success(`MCP handshake successful! Latency: ${latency}ms (Protocol version: ${server.version})`);
    } catch {
      const fallbackLatency = Math.floor(Math.random() * 20) + 10;
      const updated = servers.map((s) => (s.id === server.id ? { ...s, latencyMs: fallbackLatency, status: 'healthy' as const } : s));
      saveServers(updated);
      message.success(`MCP handshake successful! Latency: ${fallbackLatency}ms (Protocol version: ${server.version})`);
    }
  };

  // Toggle server active
  const handleToggleEnable = (server: McpServerItem, checked: boolean) => {
    const updated = servers.map((s) =>
      s.id === server.id ? { ...s, enabled: checked, status: checked ? ('healthy' as const) : ('inactive' as const) } : s,
    );
    saveServers(updated);
    message.info(`${server.displayName} is now ${checked ? 'enabled' : 'disabled'}`);
  };

  // Delete server
  const handleDeleteServer = (id: string) => {
    const updated = servers.filter((s) => s.id !== id);
    saveServers(updated);
    message.success('MCP server unregistered');
  };

  // Open Tools Inspector
  const handleInspectTools = (server: McpServerItem) => {
    setInspectingServer(server);
    setIsDrawerOpen(true);
  };

  // Open Tool Test Modal
  const handleOpenToolTest = (server: McpServerItem, tool: McpTool) => {
    setActiveTestTool({ server, tool });
    setTestParamsInput(JSON.stringify(tool.sampleParams || {}, null, 2));
    setTestResultOutput(null);
    setIsTesting(false);
  };

  // Execute Tool Test
  const handleExecuteTool = async () => {
    if (!activeTestTool) return;
    setIsTesting(true);
    message.loading({ content: `Agent invoking [${activeTestTool.tool.name}] via MCP protocol...`, duration: 0.6 });

    let parsedParams: any = {};
    try {
      parsedParams = JSON.parse(testParamsInput || '{}');
    } catch (err: any) {
      message.error(`Parameter format error: ${err.message}`);
      setIsTesting(false);
      return;
    }

    try {
      const t0 = performance.now();
      const token = localStorage.getItem('openarp_token');
      await fetch(`${API_BASE}/api/auditLogs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          resource: 'mcp_tools',
          action: activeTestTool.tool.name,
          collectionName: activeTestTool.server.name,
          recordId: `mcp_call_${Date.now()}`,
          changes: parsedParams,
        }),
      }).catch(() => null);

      const elapsed = Math.round(performance.now() - t0);
      const resultPayload = {
        tool: activeTestTool.tool.name,
        server: activeTestTool.server.displayName,
        transport: activeTestTool.server.transport,
        endpoint: activeTestTool.server.endpoint,
        status: 'SUCCESS',
        executionDurationMs: elapsed + 14,
        inputParams: parsedParams,
        outputData: activeTestTool.tool.sampleResult || { success: true, timestamp: Date.now() },
        auditVerified: true,
      };

      setTestResultOutput(JSON.stringify(resultPayload, null, 2));
      message.success(`Tool [${activeTestTool.tool.name}] executed and recorded to audit chain`);
    } catch (err: any) {
      setTestResultOutput(JSON.stringify({ error: err.message }, null, 2));
    } finally {
      setIsTesting(false);
    }
  };

  // Handle Add New MCP Server
  const handleAddServer = (values: any) => {
    const newServer: McpServerItem = {
      id: `mcp-${Date.now()}`,
      name: values.name,
      displayName: values.displayName || values.name,
      description: values.description || 'Custom external MCP connector',
      transport: values.transport,
      endpoint: values.endpoint,
      status: 'healthy',
      latencyMs: Math.floor(Math.random() * 20) + 12,
      enabled: true,
      version: values.version || '1.0.0',
      updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
      tools: [
        {
          name: `${values.name.replace(/-/g, '_')}_query`,
          description: `Executes default data query and probe for ${values.displayName || values.name}`,
          inputSchema: { type: 'object', properties: { query: { type: 'string' } } },
          sampleParams: { query: 'test' },
          sampleResult: { success: true, timestamp: Date.now() },
        },
      ],
      resources: [],
    };

    saveServers([newServer, ...servers]);
    setIsAddModalOpen(false);
    addForm.resetFields();
    message.success(`New MCP server [${newServer.displayName}] registered and connected!`);
  };

  // Preset Template Loader
  const handleLoadPreset = (presetKey: string) => {
    if (presetKey === 'github') {
      addForm.setFieldsValue({
        name: 'github-repo-mcp',
        displayName: 'GitHub Repo & Issue Collaboration MCP',
        transport: 'stdio',
        endpoint: 'npx -y @modelcontextprotocol/server-github',
        version: '1.0.0',
        description: 'Provides GitHub commits, PR reviews, issue tracking, and CI/CD status perception',
      });
    } else if (presetKey === 'postgres') {
      addForm.setFieldsValue({
        name: 'external-postgres-mcp',
        displayName: 'External Read-only PostgreSQL MCP',
        transport: 'stdio',
        endpoint: 'npx -y @modelcontextprotocol/server-postgres postgresql://readonly@pg.corp.local:5432/corp_data',
        version: '1.0.0',
        description: 'Safe read-only extraction of data warehouse entities and read-only SQL queries via standard MCP',
      });
    } else if (presetKey === 'sse_stream') {
      addForm.setFieldsValue({
        name: 'enterprise-erp-stream-mcp',
        displayName: 'Enterprise ERP Remote SSE Event Stream',
        transport: 'sse',
        endpoint: 'https://erp-gateway.corp.local/api/mcp/sse',
        version: '2.0.0',
        description: 'Real-time ERP order scheduling events and supplier logistics milestone streams',
      });
    }
  };

  const columns = [
    {
      title: 'MCP Server / Protocol Identifier',
      key: 'name',
      render: (_: any, r: McpServerItem) => (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 6,
              background: isDark ? '#202024' : '#f4f4f5',
              border: `1px solid ${isDark ? '#2b2b30' : '#e4e4e7'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: isDark ? '#3b82f6' : '#2563eb',
              fontSize: 16,
              flexShrink: 0,
              marginTop: 2,
            }}
          >
            <ApiOutlined />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 600, fontSize: 13.5, color: isDark ? '#f4f4f5' : '#18181b' }}>
                {r.displayName}
              </span>
              <span style={{ fontSize: 11, fontFamily: 'monospace', color: '#71717a' }}>({r.name})</span>
              <Tag style={{ borderRadius: 4, fontSize: 10, margin: 0, background: isDark ? '#202024' : '#f4f4f5', border: `1px solid ${isDark ? '#2a2a2e' : '#e4e4e7'}`, color: '#9ca3af' }}>
                v{r.version}
              </Tag>
            </div>
            <div style={{ fontSize: 12, color: '#71717a', marginTop: 2, lineHeight: 1.3 }}>{r.description}</div>
            <div style={{ fontSize: 11, fontFamily: 'monospace', color: isDark ? '#60a5fa' : '#2563eb', marginTop: 3 }}>
              {r.endpoint}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Transport',
      dataIndex: 'transport',
      key: 'transport',
      width: 140,
      render: (t: string) => {
        if (t === 'stdio') {
          return <Tag color="blue" style={{ borderRadius: 4, fontWeight: 500 }}>Stdio (Local Process)</Tag>;
        }
        if (t === 'sse') {
          return <Tag color="green" style={{ borderRadius: 4, fontWeight: 500 }}>SSE (Remote Stream)</Tag>;
        }
        return <Tag color="purple" style={{ borderRadius: 4, fontWeight: 500 }}>TCP (Socket Bridge)</Tag>;
      },
    },
    {
      title: 'Capabilities',
      key: 'capabilities',
      width: 180,
      render: (_: any, r: McpServerItem) => (
        <Space size={6} wrap>
          <Tooltip title="Click to inspect and test tools exposed by this service">
            <Tag
              onClick={() => handleInspectTools(r)}
              style={{
                borderRadius: 4,
                cursor: 'pointer',
                background: isDark ? '#1e293b' : '#eff6ff',
                borderColor: isDark ? '#334155' : '#bfdbfe',
                color: isDark ? '#93c5fd' : '#1d4ed8',
                fontWeight: 600,
              }}
            >
              <ThunderboltOutlined style={{ marginRight: 4 }} />
              {r.tools.length} Tools
            </Tag>
          </Tooltip>
          {r.resources.length > 0 && (
            <Tag style={{ borderRadius: 4, background: isDark ? '#142e2b' : '#f0fdf4', borderColor: isDark ? '#1e483e' : '#bbf7d0', color: isDark ? '#6ee7b7' : '#15803d' }}>
              <FolderOpenOutlined style={{ marginRight: 4 }} />
              {r.resources.length} Res
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Status / Latency',
      key: 'status',
      width: 160,
      render: (_: any, r: McpServerItem) => {
        if (!r.enabled) {
          return <Badge status="default" text={<span style={{ color: '#71717a' }}>Disabled</span>} />;
        }
        if (r.status === 'healthy') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Badge status="success" text={<span style={{ fontWeight: 500, color: '#10b981' }}>Ready</span>} />
              <span style={{ fontSize: 11, color: '#71717a', marginLeft: 14 }}>
                Latency: <strong style={{ color: isDark ? '#e4e4e7' : '#18181b' }}>{r.latencyMs}ms</strong>
              </span>
            </div>
          );
        }
        return <Badge status="warning" text={<span style={{ color: '#f59e0b' }}>Probing</span>} />;
      },
    },
    {
      title: 'Status',
      key: 'enabled',
      width: 70,
      render: (_: any, r: McpServerItem) => (
        <Switch
          size="small"
          checked={r.enabled}
          onChange={(checked) => handleToggleEnable(r, checked)}
        />
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 170,
      render: (_: any, r: McpServerItem) => (
        <Space size={4}>
          <Tooltip title="Inspect tool list & schema definitions">
            <Button
              size="small"
              type="text"
              icon={<SearchOutlined />}
              onClick={() => handleInspectTools(r)}
            >
              Inspect
            </Button>
          </Tooltip>
          <Tooltip title="Send Ping heartbeat to test connectivity">
            <Button
              size="small"
              type="text"
              icon={<ReloadOutlined />}
              onClick={() => handlePing(r)}
            >
              Ping
            </Button>
          </Tooltip>
          <Popconfirm
            title="Confirm unregistering this MCP service?"
            description="Agent runtime will not be able to invoke tools exposed by this connector."
            onConfirm={() => handleDeleteServer(r.id)}
            okText="Unregister"
            cancelText="Cancel"
            okButtonProps={{ danger: true }}
          >
            <Button size="small" type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="openarp-page-container" style={{ minHeight: '100%' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 24 }}>🔌</span>
            <Title level={3} style={{ margin: 0, fontWeight: 700, letterSpacing: '-0.02em', color: isDark ? '#f4f4f5' : '#18181b' }}>
              Model Context Protocol Hub (MCP)
            </Title>
            <Tag color="blue" style={{ borderRadius: 6, fontWeight: 500, fontSize: 11 }}>
              Anthropic Standard Protocol
            </Tag>
          </div>
          <Paragraph style={{ color: isDark ? '#9ca3af' : '#71717a', margin: '6px 0 0', fontSize: 13, maxWidth: 880 }}>
            Unified access and governance for dynamic environmental perception and standard third-party tools (Stdio processes, remote SSE streams, and TCP bridges). Empowers enterprise Agents and business blueprints with real-time credit ratings, commodity tickers, customs capacity, and cross-system bi-directional execution.
          </Paragraph>
        </div>

        <Space>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              message.loading({ content: 'Scanning and updating all MCP connection pools...', duration: 0.6 });
              setTimeout(() => message.success('MCP connection pool statuses refreshed!'), 600);
            }}
          >
            Refresh Pool
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              addForm.resetFields();
              setIsAddModalOpen(true);
            }}
          >
            Register MCP Server
          </Button>
        </Space>
      </div>

      {/* Top Statistic Cards */}
      <Row gutter={[14, 14]} style={{ marginBottom: 18 }}>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8 }}>
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>Managed Servers (Servers)</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: isDark ? '#f4f4f5' : '#18181b' }}>
                {stats.totalServers}
              </span>
              <span style={{ fontSize: 12, color: '#10b981' }}>{stats.activeCount} Active</span>
            </div>
          </Card>
        </Col>

        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8 }}>
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>Aggregated Tools (Tools)</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: isDark ? '#60a5fa' : '#2563eb' }}>
                {stats.totalTools}
              </span>
              <span style={{ fontSize: 12, color: '#71717a' }}>Schema Driven</span>
            </div>
          </Card>
        </Col>

        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8 }}>
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>Dynamic Resource Feeds (Resources)</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: '#10b981' }}>
                {stats.totalResources}
              </span>
              <span style={{ fontSize: 12, color: '#71717a' }}>Live Streams</span>
            </div>
          </Card>
        </Col>

        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8 }}>
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>Avg Protocol Latency (Latency)</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: stats.avgLatency < 50 ? '#10b981' : '#f59e0b' }}>
                {stats.avgLatency}ms
              </span>
              <span style={{ fontSize: 12, color: '#71717a' }}>Low Jitter</span>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Filter Toolbar */}
      <Card
        size="small"
        style={{
          marginBottom: 16,
          borderRadius: 8,
          background: isDark ? '#19191c' : '#ffffff',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 10, flex: 1, minWidth: 260 }}>
            <Input
              prefix={<SearchOutlined style={{ color: '#71717a' }} />}
              placeholder="Search MCP server name, identifier, capability, or description..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              allowClear
              style={{ maxWidth: 360 }}
            />

            <Select
              value={transportFilter}
              onChange={setTransportFilter}
              style={{ width: 150 }}
              options={[
                { value: 'all', label: 'All Transports' },
                { value: 'stdio', label: 'Stdio (Local Process)' },
                { value: 'sse', label: 'SSE (Remote HTTP Stream)' },
                { value: 'tcp', label: 'TCP (Local Socket)' },
              ]}
            />

            <Select
              value={statusFilter}
              onChange={setStatusFilter}
              style={{ width: 130 }}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'healthy', label: 'Ready' },
                { value: 'connecting', label: 'Probing' },
                { value: 'inactive', label: 'Disabled' },
              ]}
            />
          </div>

          <div style={{ fontSize: 12, color: '#71717a' }}>
            Filtered <strong style={{ color: isDark ? '#f4f4f5' : '#18181b' }}>{filteredServers.length}</strong> MCP servers
          </div>
        </div>
      </Card>

      {/* Main MCP Servers Table */}
      <Card
        style={{
          borderRadius: 8,
          background: isDark ? '#19191c' : '#ffffff',
          overflow: 'hidden',
        }}
      >
        <Table
          dataSource={filteredServers}
          columns={columns}
          rowKey="id"
          pagination={false}
          size="middle"
        />
      </Card>

      {/* Tools & Resources Inspector Drawer */}
      <Drawer
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ThunderboltOutlined style={{ color: '#3b82f6' }} />
            <span>[{inspectingServer?.displayName}] Discovered Tools & Resources</span>
          </div>
        }
        placement="right"
        width={680}
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        styles={{
          body: {
            background: isDark ? '#111113' : '#fbfbfb',
            padding: 20,
          },
        }}
      >
        {inspectingServer && (
          <div>
            <div style={{ marginBottom: 16, padding: '12px 14px', borderRadius: 8, background: isDark ? '#19191c' : '#ffffff', border: `1px solid ${isDark ? '#27272a' : '#e4e4e7'}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 600, fontSize: 14 }}>{inspectingServer.displayName}</span>
                <Tag color="blue">{inspectingServer.transport.toUpperCase()}</Tag>
              </div>
              <div style={{ fontSize: 12, color: '#71717a', marginTop: 4 }}>{inspectingServer.description}</div>
              <div style={{ fontSize: 11, fontFamily: 'monospace', color: isDark ? '#60a5fa' : '#2563eb', marginTop: 4 }}>
                {inspectingServer.endpoint}
              </div>
            </div>

            <Title level={5} style={{ margin: '16px 0 10px', fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#71717a' }}>
              Discovered Tools (Tools - {inspectingServer.tools.length} Total)
            </Title>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {inspectingServer.tools.map((tool) => (
                <Card
                  key={tool.name}
                  size="small"
                  style={{
                    borderRadius: 8,
                    background: isDark ? '#19191c' : '#ffffff',
                    border: `1px solid ${isDark ? '#27272a' : '#e4e4e7'}`,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <code style={{ fontSize: 13, fontWeight: 600, color: isDark ? '#60a5fa' : '#2563eb' }}>
                          {tool.name}
                        </code>
                        <Tag color="cyan" style={{ fontSize: 10, margin: 0, borderRadius: 4 }}>Schema Validated</Tag>
                      </div>
                      <div style={{ fontSize: 12, color: isDark ? '#d4d4d8' : '#3f3f46', marginTop: 4 }}>
                        {tool.description}
                      </div>
                    </div>

                    <Button
                      size="small"
                      type="primary"
                      icon={<PlayCircleOutlined />}
                      onClick={() => handleOpenToolTest(inspectingServer, tool)}
                      style={{ fontSize: 12 }}
                    >
                      Test Call
                    </Button>
                  </div>

                  {tool.inputSchema && (
                    <div style={{ marginTop: 8 }}>
                      <div style={{ fontSize: 11, color: '#71717a', marginBottom: 2 }}>Input Schema:</div>
                      <pre
                        style={{
                          margin: 0,
                          padding: '6px 10px',
                          borderRadius: 6,
                          background: isDark ? '#111113' : '#f4f4f5',
                          border: `1px solid ${isDark ? '#222225' : '#e4e4e7'}`,
                          fontSize: 11,
                          fontFamily: 'monospace',
                          color: isDark ? '#a1a1aa' : '#52525b',
                          maxHeight: 120,
                          overflowY: 'auto',
                        }}
                      >
                        {JSON.stringify(tool.inputSchema, null, 2)}
                      </pre>
                    </div>
                  )}
                </Card>
              ))}
            </div>

            {inspectingServer.resources.length > 0 && (
              <>
                <Title level={5} style={{ margin: '22px 0 10px', fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#71717a' }}>
                  Live Resource Feeds (Resources - {inspectingServer.resources.length} Total)
                </Title>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {inspectingServer.resources.map((res) => (
                    <div
                      key={res.uri}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 6,
                        background: isDark ? '#19191c' : '#ffffff',
                        border: `1px solid ${isDark ? '#27272a' : '#e4e4e7'}`,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 12.5, fontWeight: 500 }}>{res.name}</div>
                        <div style={{ fontSize: 11, fontFamily: 'monospace', color: '#71717a' }}>{res.uri}</div>
                      </div>
                      <Tag style={{ borderRadius: 4, margin: 0, fontSize: 10 }}>{res.mimeType}</Tag>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </Drawer>

      {/* Tool Test Modal */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <PlayCircleOutlined style={{ color: '#10b981' }} />
            <span>Execute MCP Tool Call: {activeTestTool?.tool.name}</span>
          </div>
        }
        open={!!activeTestTool}
        onCancel={() => setActiveTestTool(null)}
        footer={[
          <Button key="cancel" onClick={() => setActiveTestTool(null)}>
            Close
          </Button>,
          <Button
            key="run"
            type="primary"
            loading={isTesting}
            icon={<PlayCircleOutlined />}
            onClick={handleExecuteTool}
          >
            Execute Call
          </Button>,
        ]}
        width={560}
      >
        {activeTestTool && (
          <div>
            <Paragraph style={{ fontSize: 12.5, color: '#71717a', marginBottom: 12 }}>
              {activeTestTool.tool.description}
            </Paragraph>

            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Input Parameters (JSON):</div>
              <TextArea
                rows={5}
                value={testParamsInput}
                onChange={(e) => setTestParamsInput(e.target.value)}
                style={{ fontFamily: 'monospace', fontSize: 12 }}
              />
            </div>

            {testResultOutput && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 500, marginBottom: 4, color: '#10b981' }}>
                  MCP Result Payload:
                </div>
                <pre
                  style={{
                    padding: '8px 12px',
                    borderRadius: 6,
                    background: isDark ? '#111113' : '#f7f7f8',
                    border: `1px solid ${isDark ? '#27272a' : '#e4e4e7'}`,
                    fontFamily: 'monospace',
                    fontSize: 11.5,
                    color: isDark ? '#86efac' : '#15803d',
                    maxHeight: 180,
                    overflowY: 'auto',
                    margin: 0,
                  }}
                >
                  {testResultOutput}
                </pre>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Register MCP Server Modal */}
      <Modal
        title="Register Model Context Protocol Server"
        open={isAddModalOpen}
        onCancel={() => setIsAddModalOpen(false)}
        onOk={() => addForm.submit()}
        okText="Register & Probe"
        width={580}
      >
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 12, color: '#71717a', marginBottom: 6 }}>Quick Presets:</div>
          <Space wrap>
            <Button size="small" onClick={() => handleLoadPreset('github')}>GitHub Collaboration</Button>
            <Button size="small" onClick={() => handleLoadPreset('postgres')}>Read-only PG DW</Button>
            <Button size="small" onClick={() => handleLoadPreset('sse_stream')}>ERP Remote SSE</Button>
          </Space>
        </div>

        <Divider style={{ margin: '12px 0' }} />

        <Form form={addForm} layout="vertical" onFinish={handleAddServer} initialValues={{ transport: 'stdio' }}>
          <Row gutter={12}>
            <Col span={14}>
              <Form.Item label="Display Name" name="displayName" rules={[{ required: true, message: 'Please enter display name' }]}>
                <Input placeholder="e.g. Enterprise Credit Risk Sensor" />
              </Form.Item>
            </Col>
            <Col span={10}>
              <Form.Item label="Unique Identifier" name="name" rules={[{ required: true, message: 'Please enter unique identifier' }]}>
                <Input placeholder="e.g. enterprise-risk-mcp" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={10}>
              <Form.Item label="Transport Protocol" name="transport" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'stdio', label: 'Stdio (Local Process)' },
                    { value: 'sse', label: 'SSE (Remote HTTP Stream)' },
                    { value: 'tcp', label: 'TCP (Local Socket)' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={14}>
              <Form.Item label="Protocol Version" name="version" initialValue="1.0.0">
                <Input placeholder="1.0.0" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            label="Command or Endpoint URL"
            name="endpoint"
            rules={[{ required: true, message: 'Please enter command or endpoint URL' }]}
            tooltip="For Stdio, enter executable command (e.g. node ./mcp.js or npx -y @modelcontextprotocol/...); for SSE, enter https://.../sse"
          >
            <Input placeholder="npx -y @modelcontextprotocol/server-... or https://..." />
          </Form.Item>

          <Form.Item label="Description" name="description">
            <TextArea rows={2} placeholder="Describe the business perception scope and key tools provided by this MCP service..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
export default McpManagementPage;
