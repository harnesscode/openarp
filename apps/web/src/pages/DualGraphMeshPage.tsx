import React, { useState, useEffect, useMemo, useCallback } from 'react';
import ReactFlow, {
  Background,
  Controls,
  Handle,
  Position,
  NodeProps,
  Edge,
  Node,
  MarkerType,
} from 'reactflow';
import 'reactflow/dist/style.css';
import {
  Row,
  Col,
  Typography,
  Tag,
  Button,
  Space,
  Slider,
  Select,
  Alert,
  Spin,
  Empty,
  Divider,
  Tooltip,
  Badge,
  message,
} from 'antd';
import {
  ApiOutlined,
  DatabaseOutlined,
  FundProjectionScreenOutlined,
  ReloadOutlined,
  SettingOutlined,
  SlidersOutlined,
  ThunderboltOutlined,
  ArrowRightOutlined,
  NodeIndexOutlined,
  ExclamationCircleOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  DisconnectOutlined,
  CloseOutlined,
  SendOutlined,
  PartitionOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '@openarp/client';
import {
  fetchDualGraph,
  PERSONA_CHANGE_EVENT,
  getActivePersona,
} from '../services/fusionApi';

const { Title, Text, Paragraph } = Typography;

// ─── API Contract Types (compatible with services/fusionApi.ts) ──────────────

export interface DualGraphExternalNode {
  id: string;
  name?: string;
  label?: string;
  title?: string;
  type?: string;
  sourceType?: string;
  category?: string;
  provider?: string;
  status: 'online' | 'configured' | 'active' | 'unconfigured' | 'offline' | 'error' | string;
  signalValue?: string | number;
  delta?: string | number;
  unit?: string;
  severity?: 'low' | 'medium' | 'high' | 'critical' | string;
  updatedAt?: string;
  description?: string;
  metadata?: Record<string, any>;
}

export interface DualGraphInternalNode {
  id: string;
  name?: string;
  label?: string;
  title?: string;
  tableName?: string;
  collectionName?: string;
  domain?: string;
  recordCount?: number;
  fieldsCount?: number;
  rulesCount?: number;
  status?: string;
  description?: string;
  fields?: Array<{
    name: string;
    type: string;
    primaryKey?: boolean;
    isFk?: boolean;
    target?: string;
  }>;
  metadata?: Record<string, any>;
}

export interface DualGraphDecisionOption {
  id?: string;
  key?: string;
  label?: string;
  title?: string;
  description?: string;
  impact?: number;
  pnlDelta?: number;
  marginPreserved?: number;
  cost?: number;
  riskScore?: number;
  recommended?: boolean;
}

export interface DualGraphPnlNode {
  id: string;
  decisionId?: string;
  title?: string;
  label?: string;
  name?: string;
  status?: 'pending' | 'approved' | 'rejected' | 'executed' | string;
  severity?: 'low' | 'medium' | 'high' | 'critical' | string;
  pnlImpact?: number;
  estimatedLoss?: number;
  estimatedImpact?: number;
  amount?: number;
  currency?: string;
  confidence?: number;
  ruleCode?: string;
  summary?: string;
  createdAt?: string;
  options?: DualGraphDecisionOption[];
  metadata?: Record<string, any>;
}

export interface DualGraphEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  relationType?: string;
  weight?: number;
  severity?: string;
  animated?: boolean;
}

export interface DualGraphSummary {
  totalExternalSources?: number;
  configuredSources?: number;
  unconfiguredSources?: number;
  totalInternalModels?: number;
  totalDecisions?: number;
  pendingDecisions?: number;
  totalPnlExposure?: number;
  estimatedRiskExposure?: number;
  currency?: string;
  lastUpdated?: string;
  [key: string]: any;
}

export interface DualGraphResponse {
  externalNodes: DualGraphExternalNode[];
  internalNodes: DualGraphInternalNode[];
  pnlNodes: DualGraphPnlNode[];
  edges: DualGraphEdge[];
  summary: DualGraphSummary;
}

type LayerKind = 'external' | 'internal' | 'pnl';

interface CausalNodeData {
  id: string;
  layer: LayerKind;
  title: string;
  subtitle?: string;
  status: string;
  severity?: string;
  badgeText?: string;
  metrics: Array<{ label: string; value: string }>;
  description?: string;
  isSelected: boolean;
  isConnected: boolean;
  isDimmed: boolean;
  isDark: boolean;
  raw: DualGraphExternalNode | DualGraphInternalNode | DualGraphPnlNode;
}

// ─── Data Fetching via Unified fusionApi.ts ──────────────────────────────────

async function fetchDualGraphTopology(): Promise<DualGraphResponse> {
  const res = await fetchDualGraph();
  const payload: any = res?.data ?? res ?? {};

  let externalNodes: DualGraphExternalNode[] = Array.isArray(payload.externalNodes)
    ? payload.externalNodes
    : [];
  let internalNodes: DualGraphInternalNode[] = Array.isArray(payload.internalNodes)
    ? payload.internalNodes
    : [];
  let pnlNodes: DualGraphPnlNode[] = Array.isArray(payload.pnlNodes)
    ? payload.pnlNodes
    : [];

  // Support unified nodes[] topology shape if returned as a flat nodes list
  if (
    externalNodes.length === 0 &&
    internalNodes.length === 0 &&
    pnlNodes.length === 0 &&
    Array.isArray(payload.nodes)
  ) {
    for (const n of payload.nodes) {
      const layer = String(n?.layer || n?.column || n?.kind || n?.group || '').toLowerCase();
      if (layer === 'external' || layer === 'signal' || layer === 'world') {
        externalNodes.push(n);
      } else if (layer === 'pnl' || layer === 'decision' || layer === 'action') {
        pnlNodes.push(n);
      } else {
        internalNodes.push(n);
      }
    }
  }

  return {
    externalNodes,
    internalNodes,
    pnlNodes,
    edges: Array.isArray(payload.edges) ? payload.edges : [],
    summary:
      payload.summary && typeof payload.summary === 'object'
        ? payload.summary
        : payload.meta && typeof payload.meta === 'object'
        ? payload.meta
        : {},
  };
}

// ─── Graph Lineage Traversal ─────────────────────────────────────────────────

function computeConnectedLineage(startNodeId: string, edges: DualGraphEdge[]) {
  const connectedNodeIds = new Set<string>([startNodeId]);
  const connectedEdgeIds = new Set<string>();

  // Forward (downstream) BFS
  const forwardQueue = [startNodeId];
  const visitedForward = new Set<string>([startNodeId]);
  while (forwardQueue.length > 0) {
    const curr = forwardQueue.shift()!;
    for (const edge of edges) {
      if (edge.source === curr) {
        connectedEdgeIds.add(edge.id);
        connectedNodeIds.add(edge.target);
        if (!visitedForward.has(edge.target)) {
          visitedForward.add(edge.target);
          forwardQueue.push(edge.target);
        }
      }
    }
  }

  // Backward (upstream) BFS
  const backwardQueue = [startNodeId];
  const visitedBackward = new Set<string>([startNodeId]);
  while (backwardQueue.length > 0) {
    const curr = backwardQueue.shift()!;
    for (const edge of edges) {
      if (edge.target === curr) {
        connectedEdgeIds.add(edge.id);
        connectedNodeIds.add(edge.source);
        if (!visitedBackward.has(edge.source)) {
          visitedBackward.add(edge.source);
          backwardQueue.push(edge.source);
        }
      }
    }
  }

  return { connectedNodeIds, connectedEdgeIds };
}

// ─── Formatting Helpers ──────────────────────────────────────────────────────

function formatCurrency(val: number | undefined, currency = '¥'): string {
  if (typeof val !== 'number' || Number.isNaN(val)) return '—';
  const sign = val < 0 ? '-' : '';
  return `${sign}${currency}${Math.abs(val).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

function getPnlAmount(node: DualGraphPnlNode): number | undefined {
  if (typeof node.pnlImpact === 'number') return node.pnlImpact;
  if (typeof node.estimatedLoss === 'number') return node.estimatedLoss;
  if (typeof node.estimatedImpact === 'number') return node.estimatedImpact;
  if (typeof node.amount === 'number') return node.amount;
  return undefined;
}

function getLayerAccent(layer: LayerKind, status: string, severity?: string): string {
  if (status === 'unconfigured' || status === 'offline') return '#71717a';
  if (severity === 'critical' || severity === 'high') return '#ef4444';
  if (layer === 'external') return '#0ea5e9';
  if (layer === 'internal') return '#6366f1';
  return '#f59e0b';
}

// ─── Custom Causal ReactFlow Node ────────────────────────────────────────────

function CausalTopologyNode({ data }: NodeProps<CausalNodeData>) {
  const accent = getLayerAccent(data.layer, data.status, data.severity);
  const isUnconfigured = data.status === 'unconfigured';

  const layerTag =
    data.layer === 'external'
      ? '外部世界信号'
      : data.layer === 'internal'
      ? '企业内部本体'
      : 'P&L 待裁决';

  const statusTagColor =
    data.status === 'online' || data.status === 'active' || data.status === 'configured' || data.status === 'approved'
      ? 'success'
      : data.status === 'pending'
      ? 'warning'
      : data.status === 'error' || data.status === 'rejected'
      ? 'error'
      : 'default';

  return (
    <div
      style={{
        width: 268,
        background: data.isSelected
          ? data.isDark
            ? '#222229'
            : '#f8fafc'
          : 'var(--openarp-surface)',
        border: data.isSelected
          ? `2px solid ${accent}`
          : data.isConnected
          ? `1.5px solid ${accent}`
          : isUnconfigured
          ? '1px dashed var(--openarp-border)'
          : '1px solid var(--openarp-border)',
        borderRadius: 10,
        overflow: 'hidden',
        opacity: data.isDimmed ? 0.32 : 1,
        boxShadow: data.isSelected
          ? `0 0 18px ${accent}38`
          : data.isDark
          ? '0 2px 8px rgba(0,0,0,0.35)'
          : '0 1px 4px rgba(0,0,0,0.06)',
        cursor: 'pointer',
        transition: 'all 0.16s ease',
      }}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="target-left"
        style={{
          width: 8,
          height: 8,
          background: accent,
          border: '2px solid var(--openarp-surface)',
          left: -4,
        }}
      />
      <Handle
        type="source"
        position={Position.Right}
        id="source-right"
        style={{
          width: 8,
          height: 8,
          background: accent,
          border: '2px solid var(--openarp-surface)',
          right: -4,
        }}
      />

      {/* Node Header */}
      <div
        style={{
          background: 'var(--openarp-surface-secondary)',
          borderBottom: '1px solid var(--openarp-border-subtle)',
          padding: '8px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: accent,
              flexShrink: 0,
            }}
          />
          <Text
            ellipsis
            style={{
              fontSize: 10,
              fontWeight: 600,
              color: accent,
              textTransform: 'uppercase',
              letterSpacing: '0.03em',
            }}
          >
            {layerTag}
          </Text>
        </div>
        <Tag
          color={statusTagColor}
          style={{ margin: 0, fontSize: 10, lineHeight: '16px', padding: '0 6px', borderRadius: 4 }}
        >
          {data.badgeText || data.status}
        </Tag>
      </div>

      {/* Node Body */}
      <div style={{ padding: '10px 12px' }}>
        <div
          style={{
            fontWeight: 700,
            fontSize: 13,
            color: 'var(--openarp-text-primary)',
            marginBottom: 2,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {data.title}
        </div>
        {data.subtitle && (
          <div
            style={{
              fontSize: 11,
              fontFamily: 'monospace',
              color: 'var(--openarp-text-tertiary)',
              marginBottom: 8,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {data.subtitle}
          </div>
        )}

        {data.description && (
          <div
            style={{
              fontSize: 11,
              color: 'var(--openarp-text-secondary)',
              marginBottom: 8,
              lineHeight: 1.4,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {data.description}
          </div>
        )}

        {data.metrics.length > 0 && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: data.metrics.length > 1 ? '1fr 1fr' : '1fr',
              gap: 6,
              paddingTop: 6,
              borderTop: '1px solid var(--openarp-border-subtle)',
            }}
          >
            {data.metrics.slice(0, 2).map((m, idx) => (
              <div key={idx}>
                <div style={{ fontSize: 10, color: 'var(--openarp-text-tertiary)' }}>{m.label}</div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'var(--openarp-text-primary)',
                    fontFamily: 'monospace',
                  }}
                >
                  {m.value}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Page Component ─────────────────────────────────────────────────────

export function DualGraphMeshPage() {
  const navigate = useNavigate();
  const { isDark } = useTheme();

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [graphData, setGraphData] = useState<DualGraphResponse>({
    externalNodes: [],
    internalNodes: [],
    pnlNodes: [],
    edges: [],
    summary: {},
  });

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [whatIfOpen, setWhatIfOpen] = useState<boolean>(true);
  const [selectedDecisionId, setSelectedDecisionId] = useState<string | undefined>(undefined);
  const [sensitivityPct, setSensitivityPct] = useState<number>(20);
  const [selectedOptionKey, setSelectedOptionKey] = useState<string | undefined>(undefined);

  const loadGraph = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDualGraphTopology();
      setGraphData(data);
      if (data.pnlNodes.length > 0) {
        setSelectedDecisionId((prev) =>
          prev && data.pnlNodes.some((p) => p.id === prev) ? prev : data.pnlNodes[0].id,
        );
      } else {
        setSelectedDecisionId(undefined);
      }
    } catch (err: any) {
      setError(err?.message || '无法加载双图谱因果拓扑数据');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGraph();
  }, [loadGraph]);

  // Reload topology when ABAC Persona switches
  useEffect(() => {
    const onPersonaChange = () => {
      loadGraph();
    };
    window.addEventListener(PERSONA_CHANGE_EVENT, onPersonaChange);
    return () => window.removeEventListener(PERSONA_CHANGE_EVENT, onPersonaChange);
  }, [loadGraph]);

  const activePersona = getActivePersona();

  const { externalNodes, internalNodes, pnlNodes, edges, summary } = graphData;

  // Derived connectivity / configuration flags
  const allExternalUnconfigured = useMemo(() => {
    return externalNodes.length === 0 || externalNodes.every((n) => n.status === 'unconfigured');
  }, [externalNodes]);

  const hasAnyNodes = externalNodes.length > 0 || internalNodes.length > 0 || pnlNodes.length > 0;
  const hasDecisions = pnlNodes.length > 0;

  // Connected lineage when a node is selected
  const lineage = useMemo(() => {
    if (!selectedNodeId) return null;
    return computeConnectedLineage(selectedNodeId, edges);
  }, [selectedNodeId, edges]);

  // Auto-sync What-If selected decision when user clicks a P&L node or upstream node connected to one
  useEffect(() => {
    if (!selectedNodeId) return;
    const directPnl = pnlNodes.find((p) => p.id === selectedNodeId);
    if (directPnl) {
      setSelectedDecisionId(directPnl.id);
      return;
    }
    if (lineage) {
      const downstreamPnl = pnlNodes.find((p) => lineage.connectedNodeIds.has(p.id));
      if (downstreamPnl) {
        setSelectedDecisionId(downstreamPnl.id);
      }
    }
  }, [selectedNodeId, lineage, pnlNodes]);

  const activeDecision = useMemo(() => {
    if (!selectedDecisionId) return pnlNodes[0] || null;
    return pnlNodes.find((p) => p.id === selectedDecisionId) || pnlNodes[0] || null;
  }, [pnlNodes, selectedDecisionId]);

  useEffect(() => {
    if (activeDecision?.options && activeDecision.options.length > 0) {
      const rec = activeDecision.options.find((o) => o.recommended) || activeDecision.options[0];
      setSelectedOptionKey(rec.key || rec.id || rec.label || rec.title);
    } else {
      setSelectedOptionKey(undefined);
    }
  }, [activeDecision]);

  // Build ReactFlow Nodes in 3 causal columns
  const nodeTypes = useMemo(() => ({ causalNode: CausalTopologyNode }), []);

  const flowNodes: Node<CausalNodeData>[] = useMemo(() => {
    const colX = { external: 40, internal: 410, pnl: 780 };
    const startY = 48;
    const rowGap = 176;
    const result: Node<CausalNodeData>[] = [];

    externalNodes.forEach((ext, idx) => {
      const title = ext.name || ext.label || ext.title || ext.id;
      const isSelected = selectedNodeId === ext.id;
      const isConnected = lineage ? lineage.connectedNodeIds.has(ext.id) : false;
      const isDimmed = Boolean(lineage && !isConnected);
      const metrics: Array<{ label: string; value: string }> = [];
      if (ext.signalValue !== undefined && ext.signalValue !== null) {
        metrics.push({ label: '实时信号', value: `${ext.signalValue}${ext.unit ? ` ${ext.unit}` : ''}` });
      }
      if (ext.delta !== undefined && ext.delta !== null) {
        metrics.push({ label: '波动幅度', value: String(ext.delta) });
      }
      if (metrics.length === 0) {
        metrics.push({
          label: '连接状态',
          value: ext.status === 'unconfigured' ? '待接入' : ext.status,
        });
      }

      result.push({
        id: ext.id,
        type: 'causalNode',
        position: { x: colX.external, y: startY + idx * rowGap },
        data: {
          id: ext.id,
          layer: 'external',
          title,
          subtitle: ext.provider || ext.sourceType || ext.type || ext.category,
          status: ext.status || 'unconfigured',
          severity: ext.severity,
          badgeText: ext.status === 'unconfigured' ? '未配置' : ext.status,
          metrics,
          description: ext.description,
          isSelected,
          isConnected,
          isDimmed,
          isDark,
          raw: ext,
        },
      });
    });

    internalNodes.forEach((intNode, idx) => {
      const title = intNode.label || intNode.name || intNode.title || intNode.id;
      const isSelected = selectedNodeId === intNode.id;
      const isConnected = lineage ? lineage.connectedNodeIds.has(intNode.id) : false;
      const isDimmed = Boolean(lineage && !isConnected);
      const metrics: Array<{ label: string; value: string }> = [];
      if (typeof intNode.fieldsCount === 'number') {
        metrics.push({ label: 'MDL 字段', value: `${intNode.fieldsCount}` });
      } else if (Array.isArray(intNode.fields)) {
        metrics.push({ label: 'MDL 字段', value: `${intNode.fields.length}` });
      }
      if (typeof intNode.recordCount === 'number') {
        metrics.push({ label: '存量记录', value: intNode.recordCount.toLocaleString() });
      } else if (typeof intNode.rulesCount === 'number') {
        metrics.push({ label: '约束规则', value: `${intNode.rulesCount}` });
      }

      result.push({
        id: intNode.id,
        type: 'causalNode',
        position: { x: colX.internal, y: startY + idx * rowGap },
        data: {
          id: intNode.id,
          layer: 'internal',
          title,
          subtitle: intNode.tableName || intNode.collectionName || intNode.domain,
          status: intNode.status || 'active',
          badgeText: intNode.domain || 'MDL',
          metrics,
          description: intNode.description,
          isSelected,
          isConnected,
          isDimmed,
          isDark,
          raw: intNode,
        },
      });
    });

    pnlNodes.forEach((pnl, idx) => {
      const title = pnl.title || pnl.label || pnl.name || pnl.id;
      const isSelected = selectedNodeId === pnl.id;
      const isConnected = lineage ? lineage.connectedNodeIds.has(pnl.id) : false;
      const isDimmed = Boolean(lineage && !isConnected);
      const amount = getPnlAmount(pnl);
      const currency = pnl.currency || summary.currency || '¥';
      const metrics: Array<{ label: string; value: string }> = [];
      if (typeof amount === 'number') {
        metrics.push({ label: 'P&L 敞口', value: formatCurrency(amount, currency) });
      }
      if (Array.isArray(pnl.options)) {
        metrics.push({ label: '候选方案', value: `${pnl.options.length} 项` });
      } else if (typeof pnl.confidence === 'number') {
        metrics.push({ label: '置信度', value: `${(pnl.confidence * 100).toFixed(0)}%` });
      }

      result.push({
        id: pnl.id,
        type: 'causalNode',
        position: { x: colX.pnl, y: startY + idx * rowGap },
        data: {
          id: pnl.id,
          layer: 'pnl',
          title,
          subtitle: pnl.ruleCode || pnl.decisionId || pnl.id,
          status: pnl.status || 'pending',
          severity: pnl.severity,
          badgeText: pnl.status || 'pending',
          metrics,
          description: pnl.summary,
          isSelected,
          isConnected,
          isDimmed,
          isDark,
          raw: pnl,
        },
      });
    });

    return result;
  }, [externalNodes, internalNodes, pnlNodes, selectedNodeId, lineage, isDark, summary.currency]);

  // Build ReactFlow Edges with highlight support
  const edgeBgFill = isDark ? '#19191c' : '#ffffff';

  const flowEdges: Edge[] = useMemo(() => {
    return edges.map((e) => {
      const isHighlighted = lineage ? lineage.connectedEdgeIds.has(e.id) : false;
      const isDimmed = Boolean(lineage && !isHighlighted);
      const strokeColor =
        e.severity === 'critical' || e.severity === 'high'
          ? '#ef4444'
          : isHighlighted
          ? '#3b82f6'
          : isDark
          ? '#52525b'
          : '#94a3b8';

      return {
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: 'source-right',
        targetHandle: 'target-left',
        animated: Boolean(isHighlighted || e.animated),
        label: e.label || e.relationType,
        labelStyle: {
          fill: isHighlighted ? '#3b82f6' : 'var(--openarp-text-secondary)',
          fontSize: 10,
          fontWeight: isHighlighted ? 700 : 500,
          opacity: isDimmed ? 0.2 : 1,
        },
        labelBgStyle: {
          fill: edgeBgFill,
          fillOpacity: isDimmed ? 0.25 : 0.92,
        },
        style: {
          stroke: strokeColor,
          strokeWidth: isHighlighted ? 2.6 : 1.5,
          opacity: isDimmed ? 0.18 : 1,
          transition: 'all 0.15s ease',
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: strokeColor,
        },
      };
    });
  }, [edges, lineage, isDark, edgeBgFill]);

  // Selected Node Details
  const selectedFlowNode = useMemo(
    () => flowNodes.find((n) => n.id === selectedNodeId) || null,
    [flowNodes, selectedNodeId],
  );

  // What-If Marginal Impact Calculation (strictly derived from real summary + decision options)
  const whatIfAnalysis = useMemo(() => {
    const currency = activeDecision?.currency || summary.currency || '¥';
    const baseDecisionExposure = activeDecision ? getPnlAmount(activeDecision) : undefined;
    const baseSummaryExposure =
      typeof summary.totalPnlExposure === 'number'
        ? summary.totalPnlExposure
        : typeof summary.estimatedRiskExposure === 'number'
        ? summary.estimatedRiskExposure
        : undefined;

    const baseExposure = baseDecisionExposure ?? baseSummaryExposure;
    const factor = 1 + sensitivityPct / 100;
    const stressedExposure = typeof baseExposure === 'number' ? baseExposure * factor : undefined;
    const marginalDelta =
      typeof baseExposure === 'number' && typeof stressedExposure === 'number'
        ? stressedExposure - baseExposure
        : undefined;

    const options = (activeDecision?.options || []).map((opt, idx) => {
      const optKey = opt.key || opt.id || opt.label || opt.title || `opt-${idx}`;
      const rawImpact =
        typeof opt.pnlDelta === 'number'
          ? opt.pnlDelta
          : typeof opt.impact === 'number'
          ? opt.impact
          : typeof opt.marginPreserved === 'number'
          ? opt.marginPreserved
          : undefined;
      const adjustedImpact = typeof rawImpact === 'number' ? rawImpact * factor : undefined;
      const netExposureAfterOption =
        typeof stressedExposure === 'number' && typeof adjustedImpact === 'number'
          ? stressedExposure - Math.abs(adjustedImpact)
          : undefined;

      return {
        key: optKey,
        title: opt.title || opt.label || optKey,
        description: opt.description,
        recommended: Boolean(opt.recommended),
        rawImpact,
        adjustedImpact,
        cost: opt.cost,
        riskScore: opt.riskScore,
        netExposureAfterOption,
      };
    });

    const canSimulate = hasDecisions && (typeof baseExposure === 'number' || options.length > 0);

    return {
      currency,
      baseExposure,
      stressedExposure,
      marginalDelta,
      options,
      canSimulate,
    };
  }, [activeDecision, summary, sensitivityPct, hasDecisions]);

  const handleJumpToCockpit = (pushSimulation = false) => {
    if (!activeDecision) {
      navigate('/admin/dashboard');
      return;
    }
    if (pushSimulation) {
      message.success(`已携带敏感度推演 (${sensitivityPct >= 0 ? '+' : ''}${sensitivityPct}%) 跳转至决策简报流`);
    }
    navigate(`/admin/dashboard?decisionId=${encodeURIComponent(activeDecision.decisionId || activeDecision.id)}`, {
      state: {
        decisionId: activeDecision.decisionId || activeDecision.id,
        sensitivityPct,
        selectedOptionKey,
      },
    });
  };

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
      {/* ─── Header Bar ──────────────────────────────────────────────────── */}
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
              双图谱因果空间画布 (Dual-Graph Causal Mesh)
            </Title>
            <Tag color="blue" style={{ margin: 0, borderRadius: 4 }}>
              外部信号 × 内部本体 × P&L 裁决
            </Tag>
            <Tag color="purple" style={{ margin: 0, borderRadius: 4, textTransform: 'uppercase' }}>
              Persona: {activePersona}
            </Tag>
            {summary.lastUpdated && (
              <Text style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)' }}>
                更新于: {summary.lastUpdated}
              </Text>
            )}
          </div>
          <Text style={{ fontSize: 12, color: 'var(--openarp-text-secondary)' }}>
            实时映射外部世界动态信号、企业内部 MDL 实体图谱与待裁决财务敞口的因果传导链
          </Text>
        </div>

        <Space wrap>
          <Button
            icon={<SettingOutlined />}
            onClick={() => navigate('/admin/data-sources')}
            style={{ borderRadius: 6 }}
          >
            数据源连接器
          </Button>
          <Button
            icon={<SlidersOutlined />}
            type={whatIfOpen ? 'primary' : 'default'}
            ghost={whatIfOpen}
            onClick={() => setWhatIfOpen((v) => !v)}
            style={{ borderRadius: 6 }}
          >
            What-If 压力测试
          </Button>
          <Button
            icon={<ReloadOutlined />}
            loading={loading}
            onClick={loadGraph}
            style={{ borderRadius: 6 }}
          >
            刷新图谱
          </Button>
        </Space>
      </div>

      {/* ─── Real System Connection Status Strip ─────────────────────────── */}
      <Row gutter={[12, 12]}>
        <Col xs={12} sm={6}>
          <div
            style={{
              background: 'var(--openarp-surface)',
              border: '1px solid var(--openarp-border)',
              borderRadius: 8,
              padding: '10px 14px',
            }}
          >
            <Text style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)' }}>外部动态信号源</Text>
            <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>
              {summary.configuredSources ?? externalNodes.filter((n) => n.status !== 'unconfigured').length}
              <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--openarp-text-tertiary)', marginLeft: 4 }}>
                / {summary.totalExternalSources ?? externalNodes.length} 已接入
              </span>
            </div>
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <div
            style={{
              background: 'var(--openarp-surface)',
              border: '1px solid var(--openarp-border)',
              borderRadius: 8,
              padding: '10px 14px',
            }}
          >
            <Text style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)' }}>内部 ERP 本体节点</Text>
            <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2, color: '#6366f1' }}>
              {summary.totalInternalModels ?? internalNodes.length}
              <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--openarp-text-tertiary)', marginLeft: 4 }}>
                MDL 实体
              </span>
            </div>
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <div
            style={{
              background: 'var(--openarp-surface)',
              border: '1px solid var(--openarp-border)',
              borderRadius: 8,
              padding: '10px 14px',
            }}
          >
            <Text style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)' }}>待裁决 P&L 动作</Text>
            <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2, color: '#f59e0b' }}>
              {summary.pendingDecisions ?? pnlNodes.filter((p) => p.status === 'pending').length}
              <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--openarp-text-tertiary)', marginLeft: 4 }}>
                / {summary.totalDecisions ?? pnlNodes.length} 决策
              </span>
            </div>
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <div
            style={{
              background: 'var(--openarp-surface)',
              border: '1px solid var(--openarp-border)',
              borderRadius: 8,
              padding: '10px 14px',
            }}
          >
            <Text style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)' }}>总 P&L 风险敞口</Text>
            <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2, color: '#ef4444' }}>
              {formatCurrency(
                summary.totalPnlExposure ?? summary.estimatedRiskExposure,
                summary.currency || '¥',
              )}
            </div>
          </div>
        </Col>
      </Row>

      {/* ─── Unconfigured / Missing Data Guidance Banners ────────────────── */}
      {error && (
        <Alert
          type="error"
          showIcon
          message="双图谱接口请求失败"
          description={error}
          action={
            <Button size="small" onClick={loadGraph}>
              重试
            </Button>
          }
        />
      )}

      {!loading && !error && allExternalUnconfigured && (
        <Alert
          type="warning"
          showIcon
          icon={<DisconnectOutlined />}
          message="外部动态世界信号连接器尚未配置"
          description={
            externalNodes.length === 0
              ? '当前系统尚未接入外部数据源（如大宗商品行情、物流跟踪、汇率/宏调 Webhook）。接入后将自动在左列映射外部信号到企业内部本体与 P&L 敞口。'
              : `检测到 ${externalNodes.length} 个外部连接器处于 unconfigured 待接入状态，请先完成连接器凭据与订阅配置。`
          }
          action={
            <Button
              type="primary"
              size="small"
              icon={<ApiOutlined />}
              onClick={() => navigate('/admin/data-sources')}
            >
              前往配置连接器
            </Button>
          }
        />
      )}

      {/* ─── Main Canvas + Right What-If Stress Test Drawer ─────────────── */}
      <Row gutter={[14, 14]} style={{ flex: 1, minHeight: 560 }}>
        <Col xs={24} lg={whatIfOpen ? 16 : 24} xl={whatIfOpen ? 17 : 24}>
          <div
            style={{
              height: '100%',
              minHeight: 560,
              background: 'var(--openarp-surface)',
              border: '1px solid var(--openarp-border)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              position: 'relative',
            }}
          >
            {/* Three-Column Causal Axis Header */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr',
                gap: 8,
                padding: '10px 16px',
                background: 'var(--openarp-surface-secondary)',
                borderBottom: '1px solid var(--openarp-border)',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#0ea5e9' }}>
                <ApiOutlined />
                <span>① 外部动态世界信号 ({externalNodes.length})</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#6366f1' }}>
                <DatabaseOutlined />
                <span>② 企业内部 ERP 本体 ({internalNodes.length})</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#f59e0b' }}>
                <FundProjectionScreenOutlined />
                <span>③ P&L 风险与待裁决 ({pnlNodes.length})</span>
              </div>
            </div>

            {/* Canvas Body */}
            <div style={{ flex: 1, minHeight: 470, position: 'relative' }}>
              {loading ? (
                <div
                  style={{
                    height: '100%',
                    minHeight: 470,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 12,
                  }}
                >
                  <Spin size="large" />
                  <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>
                    正在从后端实时加载双图谱因果拓扑...
                  </Text>
                </div>
              ) : !hasAnyNodes ? (
                <div
                  style={{
                    height: '100%',
                    minHeight: 470,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 32,
                  }}
                >
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={
                      <div style={{ maxWidth: 420 }}>
                        <Text strong style={{ display: 'block', marginBottom: 6, color: 'var(--openarp-text-primary)' }}>
                          未接入外部数据源 / 暂无决策节点
                        </Text>
                        <Text style={{ fontSize: 12, color: 'var(--openarp-text-secondary)' }}>
                          当前数据库中暂无可映射的外部信号源、MDL 领域模型或待裁决决策记录。请先配置外部连接器或在蓝图编译器中同步数据库 Schema。
                        </Text>
                      </div>
                    }
                  >
                    <Space wrap>
                      <Button
                        type="primary"
                        icon={<ApiOutlined />}
                        onClick={() => navigate('/admin/data-sources')}
                      >
                        前往配置连接器
                      </Button>
                      <Button
                        icon={<PartitionOutlined />}
                        onClick={() => navigate('/admin/blueprints')}
                      >
                        前往同步 MDL 蓝图
                      </Button>
                      <Button
                        icon={<ThunderboltOutlined />}
                        onClick={() => navigate('/admin/dashboard')}
                      >
                        前往决策简报流
                      </Button>
                    </Space>
                  </Empty>
                </div>
              ) : (
                <ReactFlow
                  nodes={flowNodes}
                  edges={flowEdges}
                  nodeTypes={nodeTypes}
                  fitView
                  fitViewOptions={{ padding: 0.18 }}
                  onNodeClick={(_, node) => {
                    setSelectedNodeId((prev) => (prev === node.id ? null : node.id));
                  }}
                  onPaneClick={() => setSelectedNodeId(null)}
                  proOptions={{ hideAttribution: true }}
                >
                  <Background
                    color={isDark ? '#27272a' : '#e4e4e7'}
                    gap={18}
                    size={1}
                  />
                  <Controls
                    style={{
                      background: 'var(--openarp-surface)',
                      border: '1px solid var(--openarp-border)',
                      borderRadius: 6,
                    }}
                  />
                </ReactFlow>
              )}
            </div>

            {/* Selected Node Causal Inspector Footer */}
            {selectedFlowNode && (
              <div
                style={{
                  padding: '10px 16px',
                  background: 'var(--openarp-surface-secondary)',
                  borderTop: '1px solid var(--openarp-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <NodeIndexOutlined style={{ color: '#3b82f6' }} />
                  <Text strong style={{ fontSize: 12, color: 'var(--openarp-text-primary)' }}>
                    已选中节点: {selectedFlowNode.data.title}
                  </Text>
                  <Tag style={{ margin: 0, fontSize: 11 }}>
                    关联节点 {lineage ? lineage.connectedNodeIds.size - 1 : 0} 个 · 因果边{' '}
                    {lineage ? lineage.connectedEdgeIds.size : 0} 条
                  </Tag>
                  {selectedFlowNode.data.status === 'unconfigured' && (
                    <Button
                      size="small"
                      type="link"
                      onClick={() => navigate('/admin/data-sources')}
                      style={{ padding: 0, fontSize: 12 }}
                    >
                      去配置此连接器 →
                    </Button>
                  )}
                </div>

                <Space>
                  <Button size="small" onClick={() => setSelectedNodeId(null)}>
                    清除高亮
                  </Button>
                  <Button
                    size="small"
                    type="primary"
                    icon={<ArrowRightOutlined />}
                    onClick={() => handleJumpToCockpit(false)}
                  >
                    前往决策简报流处理
                  </Button>
                </Space>
              </div>
            )}
          </div>
        </Col>

        {/* ─── Right What-If Stress Test Drawer ──────────────────────────── */}
        {whatIfOpen && (
          <Col xs={24} lg={8} xl={7}>
            <div
              style={{
                height: '100%',
                minHeight: 560,
                background: 'var(--openarp-surface)',
                border: '1px solid var(--openarp-border)',
                borderRadius: 10,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
              }}
            >
              {/* Drawer Header */}
              <div
                style={{
                  padding: '12px 16px',
                  background: 'var(--openarp-surface-secondary)',
                  borderBottom: '1px solid var(--openarp-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Space size={8}>
                  <SlidersOutlined style={{ color: '#f59e0b' }} />
                  <Text strong style={{ fontSize: 13, color: 'var(--openarp-text-primary)' }}>
                    What-If 压力测试抽屉
                  </Text>
                </Space>
                <Tooltip title="收起抽屉">
                  <Button
                    type="text"
                    size="small"
                    icon={<CloseOutlined />}
                    onClick={() => setWhatIfOpen(false)}
                  />
                </Tooltip>
              </div>

              {/* Drawer Content */}
              <div style={{ flex: 1, padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
                {!hasDecisions ? (
                  <div
                    style={{
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      gap: 14,
                    }}
                  >
                    <Alert
                      type="info"
                      showIcon
                      icon={<ExclamationCircleOutlined />}
                      message="暂无决策推演数据"
                      description="当前系统尚未生成 arp_decisions 待裁决节点。What-If 敏感度滑块已禁用，请先前往决策简报流创建决策推演。"
                    />
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        border: '1px dashed var(--openarp-border)',
                        opacity: 0.55,
                      }}
                    >
                      <Text style={{ fontSize: 12, color: 'var(--openarp-text-secondary)' }}>
                        外部冲击敏感度滑块 (已禁用)
                      </Text>
                      <Slider disabled value={0} min={-50} max={100} />
                    </div>
                    <Button
                      type="primary"
                      icon={<ThunderboltOutlined />}
                      block
                      onClick={() => navigate('/admin/dashboard')}
                    >
                      前往决策简报流创建决策推演
                    </Button>
                  </div>
                ) : (
                  <>
                    {/* Target Decision Selector */}
                    <div>
                      <Text style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)', display: 'block', marginBottom: 6 }}>
                        目标裁决节点 (来自 arp_decisions)
                      </Text>
                      <Select
                        style={{ width: '100%' }}
                        value={activeDecision?.id}
                        onChange={(val) => {
                          setSelectedDecisionId(val);
                          setSelectedNodeId(val);
                        }}
                        options={pnlNodes.map((p) => ({
                          value: p.id,
                          label: `${p.title || p.label || p.name || p.id} (${p.status || 'pending'})`,
                        }))}
                      />
                    </div>

                    {/* Baseline & Stressed Exposure Summary */}
                    <div
                      style={{
                        background: 'var(--openarp-surface-secondary)',
                        border: '1px solid var(--openarp-border-subtle)',
                        borderRadius: 8,
                        padding: 12,
                      }}
                    >
                      <Row gutter={[8, 8]}>
                        <Col span={12}>
                          <Text style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)' }}>基准 P&L 敞口</Text>
                          <div style={{ fontSize: 15, fontWeight: 700, fontFamily: 'monospace' }}>
                            {formatCurrency(whatIfAnalysis.baseExposure, whatIfAnalysis.currency)}
                          </div>
                        </Col>
                        <Col span={12}>
                          <Text style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)' }}>压力测试后敞口</Text>
                          <div
                            style={{
                              fontSize: 15,
                              fontWeight: 700,
                              fontFamily: 'monospace',
                              color:
                                (whatIfAnalysis.marginalDelta ?? 0) > 0
                                  ? '#ef4444'
                                  : (whatIfAnalysis.marginalDelta ?? 0) < 0
                                  ? '#10b981'
                                  : 'var(--openarp-text-primary)',
                            }}
                          >
                            {formatCurrency(whatIfAnalysis.stressedExposure, whatIfAnalysis.currency)}
                          </div>
                        </Col>
                      </Row>
                      {typeof whatIfAnalysis.marginalDelta === 'number' && (
                        <div
                          style={{
                            marginTop: 8,
                            paddingTop: 8,
                            borderTop: '1px solid var(--openarp-border-subtle)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 12,
                          }}
                        >
                          <Text style={{ color: 'var(--openarp-text-secondary)' }}>边际增量影响</Text>
                          <Text
                            strong
                            style={{
                              fontFamily: 'monospace',
                              color: whatIfAnalysis.marginalDelta >= 0 ? '#ef4444' : '#10b981',
                            }}
                          >
                            {whatIfAnalysis.marginalDelta >= 0 ? '+' : ''}
                            {formatCurrency(whatIfAnalysis.marginalDelta, whatIfAnalysis.currency)}
                          </Text>
                        </div>
                      )}
                    </div>

                    {/* Sensitivity Slider */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <Text strong style={{ fontSize: 12 }}>
                          外部波动敏感度冲击
                        </Text>
                        <Tag color={sensitivityPct > 0 ? 'volcano' : sensitivityPct < 0 ? 'green' : 'default'} style={{ margin: 0 }}>
                          {sensitivityPct >= 0 ? `+${sensitivityPct}%` : `${sensitivityPct}%`}
                        </Tag>
                      </div>
                      <Slider
                        min={-50}
                        max={100}
                        step={5}
                        disabled={!whatIfAnalysis.canSimulate}
                        value={sensitivityPct}
                        onChange={(v) => setSensitivityPct(v)}
                        marks={{
                          [-50]: '-50%',
                          0: '0%',
                          50: '+50%',
                          100: '+100%',
                        }}
                      />
                    </div>

                    <Divider style={{ margin: '4px 0' }} />

                    {/* Decision Options Marginal Impact */}
                    <div style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)', display: 'block', marginBottom: 8 }}>
                        候选决策方案边际对冲效果 ({whatIfAnalysis.options.length})
                      </Text>

                      {whatIfAnalysis.options.length === 0 ? (
                        <Alert
                          type="warning"
                          showIcon
                          message="该决策暂无预设对冲选项"
                          description="可直接前往决策简报流由 AI Agent 生成备选执行方案。"
                        />
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {whatIfAnalysis.options.map((opt) => {
                            const isPicked = selectedOptionKey === opt.key;
                            return (
                              <div
                                key={opt.key}
                                onClick={() => setSelectedOptionKey(opt.key)}
                                style={{
                                  padding: '10px 12px',
                                  borderRadius: 8,
                                  cursor: 'pointer',
                                  background: isPicked
                                    ? isDark
                                      ? 'rgba(59,130,246,0.12)'
                                      : 'rgba(37,99,235,0.06)'
                                    : 'var(--openarp-surface-secondary)',
                                  border: isPicked
                                    ? '1.5px solid var(--openarp-primary)'
                                    : '1px solid var(--openarp-border-subtle)',
                                  transition: 'all 0.15s ease',
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                                  <Text strong style={{ fontSize: 12, color: 'var(--openarp-text-primary)' }}>
                                    {opt.title}
                                  </Text>
                                  {opt.recommended && (
                                    <Tag color="green" style={{ margin: 0, fontSize: 10 }}>
                                      推荐
                                    </Tag>
                                  )}
                                </div>
                                {opt.description && (
                                  <Paragraph
                                    ellipsis={{ rows: 2 }}
                                    style={{ fontSize: 11, color: 'var(--openarp-text-secondary)', margin: '4px 0 6px' }}
                                  >
                                    {opt.description}
                                  </Paragraph>
                                )}
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontFamily: 'monospace' }}>
                                  <span style={{ color: 'var(--openarp-text-tertiary)' }}>
                                    压力后方案收益/缓释:
                                  </span>
                                  <span style={{ fontWeight: 600, color: '#10b981' }}>
                                    {typeof opt.adjustedImpact === 'number'
                                      ? formatCurrency(opt.adjustedImpact, whatIfAnalysis.currency)
                                      : '待评估'}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Drawer Footer Actions */}
              {hasDecisions && (
                <div
                  style={{
                    padding: '12px 16px',
                    borderTop: '1px solid var(--openarp-border)',
                    background: 'var(--openarp-surface-secondary)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <Button
                    type="primary"
                    icon={<SendOutlined />}
                    block
                    onClick={() => handleJumpToCockpit(true)}
                  >
                    一键推送推演并前往审批
                  </Button>
                  <Button
                    icon={<ThunderboltOutlined />}
                    block
                    onClick={() => handleJumpToCockpit(false)}
                  >
                    前往决策简报流查看详情
                  </Button>
                </div>
              )}
            </div>
          </Col>
        )}
      </Row>
    </div>
  );
}
