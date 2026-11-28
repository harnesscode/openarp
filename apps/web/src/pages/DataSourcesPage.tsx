import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Card, Table, Tag, Typography, Space, Input, Select, Button, Badge, Row, Col,
  Alert, Drawer, Empty, Tooltip, Descriptions,
} from 'antd';
import {
  ReloadOutlined, SearchOutlined, DatabaseOutlined, CloudServerOutlined,
  CheckCircleOutlined, ExclamationCircleOutlined, ApartmentOutlined,
  TableOutlined, InfoCircleOutlined, ApiOutlined, KeyOutlined, LinkOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';
import {
  fetchDualGraph,
  fusionFetch,
  PERSONA_CHANGE_EVENT,
} from '../services/fusionApi';

const { Title, Text, Paragraph } = Typography;

export interface ExternalConnectorNode {
  id: string;
  sourceId?: string;
  name: string;
  type: string;
  status: 'configured' | 'unconfigured' | string;
  endpoint: string | null;
}

export interface CollectionFieldItem {
  name: string;
  type: string;
  interface?: string;
  primaryKey?: boolean;
  unique?: boolean;
  allowNull?: boolean;
  target?: string;
  foreignKey?: string;
  uiSchema?: {
    title?: string;
    [key: string]: any;
  };
  title?: string;
}

export interface InternalCollectionItem {
  id: string;
  name: string;
  tableName: string;
  title: string;
  fieldCount: number;
  source: 'database' | 'mdl' | 'database+mdl';
  fields: CollectionFieldItem[];
}

export interface DualGraphEdgeItem {
  id: string;
  source: string;
  target: string;
  label?: string;
  kind?: string;
}

const CONNECTOR_ENV_HINTS: Record<string, string> = {
  fx: 'OPENARP_FX_ENDPOINT',
  sap: 'OPENARP_SAP_ENDPOINT',
  yonyou: 'OPENARP_YONYOU_ENDPOINT',
  kingdee: 'OPENARP_KINGDEE_ENDPOINT',
  feishu: 'OPENARP_FEISHU_WEBHOOK / OPENARP_FEISHU_APP_ID',
  wecom: 'OPENARP_WECOM_WEBHOOK / OPENARP_WECOM_CORP_ID',
};

function resolveEnvHint(node: ExternalConnectorNode): string {
  const key = `${node.sourceId || ''} ${node.type || ''} ${node.name || ''}`.toLowerCase();
  for (const [pattern, hint] of Object.entries(CONNECTOR_ENV_HINTS)) {
    if (key.includes(pattern)) return hint;
  }
  const normalized = (node.sourceId || node.type || 'CONNECTOR')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .toUpperCase();
  return `OPENARP_${normalized}_ENDPOINT`;
}

export function DataSourcesPage() {
  const { isDark } = useTheme();

  const [loading, setLoading] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [dualGraphError, setDualGraphError] = useState<string | null>(null);
  const [collectionsError, setCollectionsError] = useState<string | null>(null);

  const [externalNodes, setExternalNodes] = useState<ExternalConnectorNode[]>([]);
  const [internalCollections, setInternalCollections] = useState<InternalCollectionItem[]>([]);
  const [edges, setEdges] = useState<DualGraphEdgeItem[]>([]);

  // Filters
  const [extSearch, setExtSearch] = useState('');
  const [extStatusFilter, setExtStatusFilter] = useState<string>('all');
  const [colSearch, setColSearch] = useState('');
  const [colSourceFilter, setColSourceFilter] = useState<string>('all');

  // Inspecting Drawer for a collection
  const [inspectingCollection, setInspectingCollection] = useState<InternalCollectionItem | null>(null);

  const loadDataSources = useCallback(async () => {
    setLoading(true);
    setDualGraphError(null);
    setCollectionsError(null);

    try {
      const [graphRes, colsRes] = await Promise.allSettled([
        fetchDualGraph(),
        fusionFetch<any>('/api/collections?pageSize=200', { method: 'GET' }),
      ]);

      let graphInternalNodes: any[] = [];
      if (graphRes.status === 'fulfilled') {
        const payload: any = graphRes.value?.data ?? graphRes.value ?? {};
        const rawExt = Array.isArray(payload.externalNodes) ? payload.externalNodes : [];
        setExternalNodes(
          rawExt.map((n: any) => ({
            id: String(n.id || n.sourceId || n.name),
            sourceId: n.sourceId,
            name: n.name || n.sourceId || n.id,
            type: n.type || 'connector',
            status: n.status === 'configured' && n.endpoint ? 'configured' : (n.status || 'unconfigured'),
            endpoint: n.endpoint || null,
          })),
        );
        graphInternalNodes = Array.isArray(payload.internalNodes) ? payload.internalNodes : [];
        setEdges(Array.isArray(payload.edges) ? payload.edges : []);
      } else {
        setExternalNodes([]);
        setEdges([]);
        setDualGraphError(graphRes.reason?.message || '无法加载 /api/ai/dual-graph');
      }

      let rawCollections: any[] = [];
      if (colsRes.status === 'fulfilled') {
        const list = colsRes.value?.data ?? colsRes.value ?? [];
        rawCollections = Array.isArray(list) ? list : [];
      } else {
        setCollectionsError(colsRes.reason?.message || '无法加载 /api/collections');
      }

      // Merge internalNodes from dual-graph with /api/collections field definitions
      const mergedMap = new Map<string, InternalCollectionItem>();

      for (const c of rawCollections) {
        if (!c?.name) continue;
        const fields: CollectionFieldItem[] = Array.isArray(c.fields) ? c.fields : [];
        mergedMap.set(c.name, {
          id: `col:${c.name}`,
          name: c.name,
          tableName: c.tableName || c.options?.tableName || c.name,
          title: c.title || c.options?.title || c.description || c.name,
          fieldCount: fields.length,
          source: 'database',
          fields,
        });
      }

      for (const node of graphInternalNodes) {
        if (!node?.name) continue;
        const existing = mergedMap.get(node.name);
        if (existing) {
          mergedMap.set(node.name, {
            ...existing,
            title: existing.title === existing.name && node.title ? node.title : existing.title,
            fieldCount: existing.fields.length > 0 ? existing.fields.length : Number(node.fieldsCount || 0),
            source: node.source === 'mdl' ? 'database+mdl' : existing.source,
          });
        } else {
          mergedMap.set(node.name, {
            id: String(node.id || `int:${node.name}`),
            name: node.name,
            tableName: node.name,
            title: node.title || node.name,
            fieldCount: Number(node.fieldsCount || 0),
            source: node.source === 'mdl' ? 'mdl' : 'database',
            fields: [],
          });
        }
      }

      setInternalCollections(Array.from(mergedMap.values()));
      setLastSyncedAt(new Date().toLocaleTimeString());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDataSources();
  }, [loadDataSources]);

  useEffect(() => {
    const onPersonaChange = () => {
      loadDataSources();
    };
    window.addEventListener(PERSONA_CHANGE_EVENT, onPersonaChange);
    return () => window.removeEventListener(PERSONA_CHANGE_EVENT, onPersonaChange);
  }, [loadDataSources]);

  const stats = useMemo(() => {
    const configuredCount = externalNodes.filter((n) => n.status === 'configured').length;
    const unconfiguredCount = externalNodes.length - configuredCount;
    const totalFields = internalCollections.reduce((sum, c) => sum + c.fieldCount, 0);
    return {
      externalTotal: externalNodes.length,
      configuredCount,
      unconfiguredCount,
      internalTotal: internalCollections.length,
      totalFields,
      edgeCount: edges.length,
    };
  }, [externalNodes, internalCollections, edges]);

  const filteredExternalNodes = useMemo(() => {
    return externalNodes.filter((n) => {
      if (extStatusFilter !== 'all' && n.status !== extStatusFilter) return false;
      if (extSearch) {
        const kw = extSearch.toLowerCase();
        return (
          n.name.toLowerCase().includes(kw) ||
          n.id.toLowerCase().includes(kw) ||
          (n.sourceId || '').toLowerCase().includes(kw) ||
          n.type.toLowerCase().includes(kw) ||
          (n.endpoint || '').toLowerCase().includes(kw)
        );
      }
      return true;
    });
  }, [externalNodes, extStatusFilter, extSearch]);

  const filteredCollections = useMemo(() => {
    return internalCollections.filter((c) => {
      if (colSourceFilter !== 'all' && !c.source.includes(colSourceFilter)) return false;
      if (colSearch) {
        const kw = colSearch.toLowerCase();
        return (
          c.name.toLowerCase().includes(kw) ||
          c.tableName.toLowerCase().includes(kw) ||
          c.title.toLowerCase().includes(kw) ||
          c.fields.some((f) => f.name.toLowerCase().includes(kw))
        );
      }
      return true;
    });
  }, [internalCollections, colSourceFilter, colSearch]);

  const cardBg = isDark ? '#19191c' : '#ffffff';
  const borderColor = isDark ? '#27272a' : '#e4e4e7';
  const textPrimary = isDark ? '#f4f4f5' : '#18181b';
  const textSecondary = isDark ? '#a1a1aa' : '#71717a';

  const externalColumns = [
    {
      title: '外部连接器 / ID',
      key: 'name',
      render: (_: any, r: ExternalConnectorNode) => (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 6,
              background: isDark ? '#202024' : '#f4f4f5',
              border: `1px solid ${borderColor}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: r.status === 'configured' ? '#10b981' : '#f59e0b',
              fontSize: 16,
              flexShrink: 0,
            }}
          >
            <CloudServerOutlined />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 600, fontSize: 13.5, color: textPrimary }}>{r.name}</span>
              <code style={{ fontSize: 11, color: textSecondary }}>{r.sourceId || r.id}</code>
            </div>
            <div style={{ fontSize: 11.5, color: textSecondary, marginTop: 3 }}>
              建议环境变量：<code style={{ color: isDark ? '#93c5fd' : '#2563eb' }}>{resolveEnvHint(r)}</code>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: '连接器类型',
      dataIndex: 'type',
      key: 'type',
      width: 140,
      render: (t: string) => (
        <Tag color="blue" style={{ borderRadius: 4, fontWeight: 600 }}>
          {String(t || 'connector').toUpperCase()}
        </Tag>
      ),
    },
    {
      title: '连接状态',
      dataIndex: 'status',
      key: 'status',
      width: 190,
      render: (status: string) =>
        status === 'configured' ? (
          <Tag icon={<CheckCircleOutlined />} color="success" style={{ borderRadius: 4, fontWeight: 500 }}>
            configured (已配置)
          </Tag>
        ) : (
          <Tag icon={<ExclamationCircleOutlined />} color="warning" style={{ borderRadius: 4, fontWeight: 500 }}>
            unconfigured (未配置)
          </Tag>
        ),
    },
    {
      title: '服务端点 (Endpoint)',
      dataIndex: 'endpoint',
      key: 'endpoint',
      render: (ep: string | null) =>
        ep ? (
          <code style={{ fontSize: 12, color: isDark ? '#34d399' : '#059669' }}>{ep}</code>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>
            未设置（待通过环境变量注入）
          </Text>
        ),
    },
    {
      title: '双图拓扑边',
      key: 'edges',
      width: 120,
      render: (_: any, r: ExternalConnectorNode) => {
        const count = edges.filter(
          (e) => e.source === r.id || e.target === r.id || e.target === `ext:${r.sourceId}`,
        ).length;
        return (
          <Tag style={{ borderRadius: 4 }}>
            <LinkOutlined style={{ marginRight: 4 }} />
            {count} 条连线
          </Tag>
        );
      },
    },
  ];

  const internalColumns = [
    {
      title: '集合 / 物理表名',
      key: 'name',
      render: (_: any, r: InternalCollectionItem) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 6,
              background: isDark ? '#1e293b' : '#eff6ff',
              border: `1px solid ${isDark ? '#334155' : '#bfdbfe'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: isDark ? '#60a5fa' : '#2563eb',
              fontSize: 14,
              flexShrink: 0,
            }}
          >
            <TableOutlined />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 13.5, color: textPrimary }}>
              <code>{r.name}</code>
            </div>
            {r.tableName && r.tableName !== r.name && (
              <div style={{ fontSize: 11, color: textSecondary }}>table: {r.tableName}</div>
            )}
          </div>
        </div>
      ),
    },
    {
      title: '业务实体说明',
      dataIndex: 'title',
      key: 'title',
      render: (title: string) => <span style={{ fontSize: 13, color: textPrimary }}>{title}</span>,
    },
    {
      title: '字段数',
      dataIndex: 'fieldCount',
      key: 'fieldCount',
      width: 110,
      render: (cnt: number) => (
        <Tag color="cyan" style={{ borderRadius: 4, fontWeight: 600 }}>
          {cnt} 字段
        </Tag>
      ),
    },
    {
      title: '镜像来源',
      dataIndex: 'source',
      key: 'source',
      width: 180,
      render: (src: InternalCollectionItem['source']) => {
        if (src === 'database+mdl') {
          return <Tag color="purple">PGlite / PG + MDL</Tag>;
        }
        if (src === 'mdl') {
          return <Tag color="geekblue">MDL 语义层</Tag>;
        }
        return <Tag color="green">PGlite / PostgreSQL</Tag>;
      },
    },
    {
      title: '字段结构',
      key: 'action',
      width: 130,
      render: (_: any, r: InternalCollectionItem) => (
        <Button
          size="small"
          type="link"
          icon={<ApartmentOutlined />}
          onClick={() => setInspectingCollection(r)}
        >
          查看字段 ({r.fields.length})
        </Button>
      ),
    },
  ];

  const fieldColumns = [
    {
      title: '字段名',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, f: CollectionFieldItem) => (
        <Space size={6}>
          <code style={{ fontWeight: 600, color: textPrimary }}>{name}</code>
          {f.primaryKey && (
            <Tag color="gold" style={{ fontSize: 10, margin: 0 }}>
              <KeyOutlined /> PK
            </Tag>
          )}
          {f.unique && !f.primaryKey && (
            <Tag color="blue" style={{ fontSize: 10, margin: 0 }}>
              UNIQUE
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: '数据类型',
      dataIndex: 'type',
      key: 'type',
      width: 130,
      render: (t: string) => <Tag style={{ fontFamily: 'monospace', margin: 0 }}>{t || 'string'}</Tag>,
    },
    {
      title: '标题 / 标签',
      key: 'label',
      render: (_: any, f: CollectionFieldItem) => (
        <span style={{ color: textSecondary, fontSize: 12 }}>
          {f.uiSchema?.title || f.title || '-'}
        </span>
      ),
    },
    {
      title: '约束 / 关联目标',
      key: 'constraints',
      render: (_: any, f: CollectionFieldItem) => (
        <Space size={4} wrap>
          {f.allowNull === false && <Tag color="red" style={{ fontSize: 10, margin: 0 }}>NOT NULL</Tag>}
          {f.target && (
            <Tag color="purple" style={{ fontSize: 10, margin: 0 }}>
              → {f.target}
            </Tag>
          )}
          {!f.target && f.allowNull !== false && <Text type="secondary">-</Text>}
        </Space>
      ),
    },
  ];

  return (
    <div className="openarp-page-container" style={{ minHeight: '100%' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 24 }}>🗄️</span>
            <Title level={3} style={{ margin: 0, fontWeight: 700, letterSpacing: '-0.02em', color: textPrimary }}>
              数据源与双图连接器治理 (Data Hub)
            </Title>
            <Tag color="cyan" style={{ borderRadius: 6, fontWeight: 500, fontSize: 11 }}>
              Dual-Graph &amp; PGlite / PostgreSQL
            </Tag>
          </div>
          <Paragraph style={{ color: textSecondary, margin: '6px 0 0', fontSize: 13, maxWidth: 900 }}>
            实时拉取后端 <code>@openarp-ee/connectors</code> 注册状态与内部 PGlite / PostgreSQL 物理镜像表结构，
            所有状态均以服务端真实响应为准，未注入生产凭据的连接器将如实标记为 <code>unconfigured</code>。
          </Paragraph>
        </div>

        <Space>
          {lastSyncedAt && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              最近同步：{lastSyncedAt}
            </Text>
          )}
          <Button icon={<ReloadOutlined />} loading={loading} onClick={loadDataSources}>
            刷新真实状态
          </Button>
        </Space>
      </div>

      {/* Configuration Tip Banner */}
      <Alert
        type="info"
        showIcon
        icon={<InfoCircleOutlined />}
        style={{
          marginBottom: 18,
          borderRadius: 8,
          background: isDark ? 'rgba(37, 99, 235, 0.1)' : '#eff6ff',
          borderColor: isDark ? 'rgba(59, 130, 246, 0.35)' : '#bfdbfe',
        }}
        message={
          <span style={{ fontWeight: 600, color: textPrimary }}>
            外部生产连接器接入配置提示
          </span>
        }
        description={
          <span style={{ fontSize: 12.5, color: textSecondary }}>
            如需接入真实企业 ERP / 外部行情源，请在服务端环境变量中配置对应端点与凭据（如{' '}
            <code>OPENARP_FX_ENDPOINT</code>、<code>OPENARP_SAP_ENDPOINT</code>、
            <code>OPENARP_YONYOU_ENDPOINT</code> 等）并重启服务；未配置环境变量时系统绝不伪造连接成功状态。
          </span>
        }
      />

      {(dualGraphError || collectionsError) && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16, borderRadius: 8 }}
          message="部分后端数据源接口拉取失败"
          description={
            <Space direction="vertical" size={2}>
              {dualGraphError && <span>• /api/ai/dual-graph: {dualGraphError}</span>}
              {collectionsError && <span>• /api/collections: {collectionsError}</span>}
            </Space>
          }
        />
      )}

      {/* KPI Cards */}
      <Row gutter={[14, 14]} style={{ marginBottom: 18 }}>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>外部连接器 (Data Hub)</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: textPrimary }}>{stats.externalTotal}</span>
              <span style={{ fontSize: 12, color: stats.configuredCount > 0 ? '#10b981' : '#f59e0b' }}>
                {stats.configuredCount} 已配置 / {stats.unconfiguredCount} 待配置
              </span>
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>内部镜像实体集合</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: isDark ? '#60a5fa' : '#2563eb' }}>
                {stats.internalTotal}
              </span>
              <span style={{ fontSize: 12, color: textSecondary }}>PGlite / PostgreSQL</span>
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>已纳管物理字段总数</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: '#10b981' }}>{stats.totalFields}</span>
              <span style={{ fontSize: 12, color: textSecondary }}>Schema Columns</span>
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>双图因果连线</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: '#8b5cf6' }}>{stats.edgeCount}</span>
              <span style={{ fontSize: 12, color: textSecondary }}>MDL / Outbox Edges</span>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Section 1: External Connectors */}
      <Card
        style={{
          marginBottom: 20,
          borderRadius: 8,
          background: cardBg,
          borderColor,
        }}
        title={
          <Space>
            <ApiOutlined style={{ color: isDark ? '#34d399' : '#059669' }} />
            <span style={{ color: textPrimary }}>外部连接器列表（Data Hub · @openarp-ee/connectors）</span>
            <Badge count={filteredExternalNodes.length} showZero color={isDark ? '#334155' : '#2563eb'} />
          </Space>
        }
        extra={
          <Space wrap>
            <Input
              prefix={<SearchOutlined style={{ color: textSecondary }} />}
              placeholder="搜索连接器名称 / ID / 端点..."
              value={extSearch}
              onChange={(e) => setExtSearch(e.target.value)}
              allowClear
              size="small"
              style={{ width: 220 }}
            />
            <Select
              size="small"
              value={extStatusFilter}
              onChange={setExtStatusFilter}
              style={{ width: 150 }}
              options={[
                { value: 'all', label: '全部状态' },
                { value: 'configured', label: '仅已配置 (configured)' },
                { value: 'unconfigured', label: '未配置 (unconfigured)' },
              ]}
            />
          </Space>
        }
      >
        <Table
          dataSource={filteredExternalNodes}
          columns={externalColumns}
          rowKey="id"
          loading={loading}
          pagination={false}
          size="middle"
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="后端未注册外部连接器（当前为 CE 基础模式或尚未启用 @openarp-ee/connectors）"
              />
            ),
          }}
        />
      </Card>

      {/* Section 2: Internal Collections */}
      <Card
        style={{
          borderRadius: 8,
          background: cardBg,
          borderColor,
        }}
        title={
          <Space>
            <DatabaseOutlined style={{ color: isDark ? '#60a5fa' : '#2563eb' }} />
            <span style={{ color: textPrimary }}>内部 PGlite / PostgreSQL 镜像实体集合</span>
            <Badge count={filteredCollections.length} showZero color="#10b981" />
          </Space>
        }
        extra={
          <Space wrap>
            <Input
              prefix={<SearchOutlined style={{ color: textSecondary }} />}
              placeholder="搜索表名 / 业务名称 / 字段名..."
              value={colSearch}
              onChange={(e) => setColSearch(e.target.value)}
              allowClear
              size="small"
              style={{ width: 230 }}
            />
            <Select
              size="small"
              value={colSourceFilter}
              onChange={setColSourceFilter}
              style={{ width: 160 }}
              options={[
                { value: 'all', label: '全部来源' },
                { value: 'database', label: 'PGlite / PostgreSQL' },
                { value: 'mdl', label: '包含 MDL 语义层' },
              ]}
            />
          </Space>
        }
      >
        <Table
          dataSource={filteredCollections}
          columns={internalColumns}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 15, showSizeChanger: true }}
          size="middle"
          expandable={{
            rowExpandable: (record) => record.fields.length > 0,
            expandedRowRender: (record) => (
              <div
                style={{
                  padding: '8px 12px',
                  background: isDark ? '#111114' : '#f8fafc',
                  borderRadius: 6,
                  border: `1px solid ${borderColor}`,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 600, color: textSecondary, marginBottom: 8 }}>
                  集合 <code>{record.name}</code> 字段明细（共 {record.fields.length} 个字段）
                </div>
                <Table
                  dataSource={record.fields}
                  columns={fieldColumns}
                  rowKey="name"
                  pagination={false}
                  size="small"
                />
              </div>
            ),
          }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="暂无内部镜像实体集合"
              />
            ),
          }}
        />
      </Card>

      {/* Collection Fields Drawer */}
      <Drawer
        title={
          <Space>
            <TableOutlined style={{ color: '#2563eb' }} />
            <span>集合字段结构：{inspectingCollection?.name}</span>
          </Space>
        }
        placement="right"
        width={680}
        open={!!inspectingCollection}
        onClose={() => setInspectingCollection(null)}
        styles={{
          body: {
            background: isDark ? '#111113' : '#fbfbfb',
            padding: 20,
          },
        }}
      >
        {inspectingCollection && (
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <Card size="small" style={{ background: cardBg, borderColor, borderRadius: 8 }}>
              <Descriptions column={2} size="small">
                <Descriptions.Item label="集合名称">
                  <code>{inspectingCollection.name}</code>
                </Descriptions.Item>
                <Descriptions.Item label="物理表名">
                  <code>{inspectingCollection.tableName}</code>
                </Descriptions.Item>
                <Descriptions.Item label="业务描述">{inspectingCollection.title}</Descriptions.Item>
                <Descriptions.Item label="字段数量">{inspectingCollection.fieldCount}</Descriptions.Item>
              </Descriptions>
            </Card>

            {inspectingCollection.fields.length > 0 ? (
              <Card size="small" style={{ background: cardBg, borderColor, borderRadius: 8 }}>
                <Table
                  dataSource={inspectingCollection.fields}
                  columns={fieldColumns}
                  rowKey="name"
                  pagination={false}
                  size="small"
                />
              </Card>
            ) : (
              <Empty description="该集合仅在 MDL 语义层中声明，暂无物理字段明细" />
            )}
          </Space>
        )}
      </Drawer>
    </div>
  );
}
