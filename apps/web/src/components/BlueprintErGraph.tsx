import React, { useMemo, useEffect } from 'react';
import ReactFlow, {
  Background,
  Controls,
  Handle,
  Position,
  NodeProps,
  Node,
  Edge,
  MarkerType,
  useNodesState,
  useEdgesState,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { Tag, Typography, Empty } from 'antd';
import { DatabaseOutlined, KeyOutlined, LinkOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import type { MdlModel, MdlRelationship, BlueprintRule } from '../pages/BlueprintStudioPage';

const { Text } = Typography;

interface ErNodeData {
  model: MdlModel;
  isSelected: boolean;
  rulesCount: number;
  isDark: boolean;
  onSelect: (name: string) => void;
}

function ErEntityNode({ data }: NodeProps<ErNodeData>) {
  const { model, isSelected, rulesCount, isDark, onSelect } = data;
  const visibleCols = (model.columns || []).slice(0, 6);
  const extraCount = Math.max(0, (model.columns || []).length - visibleCols.length);

  const bg = isDark ? '#18181b' : '#ffffff';
  const headerBg = isSelected
    ? isDark
      ? 'rgba(59, 130, 246, 0.22)'
      : '#eff6ff'
    : isDark
      ? '#202024'
      : '#f8fafc';
  const borderColor = isSelected
    ? '#3b82f6'
    : isDark
      ? '#2e2e34'
      : '#e2e8f0';

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onSelect(model.name);
      }}
      style={{
        width: 230,
        background: bg,
        border: `1.5px solid ${borderColor}`,
        borderRadius: 8,
        boxShadow: isSelected
          ? '0 0 0 3px rgba(59, 130, 246, 0.18)'
          : isDark
            ? '0 4px 12px rgba(0,0,0,0.4)'
            : '0 2px 8px rgba(15,23,42,0.06)',
        overflow: 'hidden',
        cursor: 'pointer',
        fontSize: 11,
      }}
    >
      <Handle
        type="target"
        position={Position.Left}
        style={{ background: '#3b82f6', width: 7, height: 7, border: 'none' }}
      />
      <Handle
        type="source"
        position={Position.Right}
        style={{ background: '#6366f1', width: 7, height: 7, border: 'none' }}
      />

      {/* Entity Header */}
      <div
        style={{
          padding: '7px 10px',
          background: headerBg,
          borderBottom: `1px solid ${isDark ? '#27272a' : '#e2e8f0'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <DatabaseOutlined style={{ color: isSelected ? '#3b82f6' : '#64748b', fontSize: 12, flexShrink: 0 }} />
          <Text
            strong
            ellipsis
            style={{
              fontSize: 12,
              fontFamily: 'monospace',
              color: isDark ? '#f4f4f5' : '#0f172a',
            }}
          >
            {model.name}
          </Text>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          {rulesCount > 0 && (
            <Tag
              color="purple"
              style={{ margin: 0, fontSize: 10, lineHeight: '16px', padding: '0 4px' }}
            >
              <SafetyCertificateOutlined /> {rulesCount}
            </Tag>
          )}
          <span
            style={{
              fontSize: 10,
              color: isDark ? '#a1a1aa' : '#64748b',
              fontFamily: 'monospace',
            }}
          >
            {model.columns?.length || 0}c
          </span>
        </div>
      </div>

      {/* Compact Columns */}
      <div style={{ padding: '4px 0' }}>
        {visibleCols.map((col) => {
          const isPk = Boolean(col.primaryKey || col.isPk || col.name === 'id');
          const isFk = Boolean(col.isFk || col.target);
          return (
            <div
              key={col.name}
              style={{
                padding: '2px 10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                lineHeight: '18px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                {isPk ? (
                  <KeyOutlined style={{ fontSize: 10, color: '#f59e0b', flexShrink: 0 }} />
                ) : isFk ? (
                  <LinkOutlined style={{ fontSize: 10, color: '#3b82f6', flexShrink: 0 }} />
                ) : (
                  <span style={{ width: 10, display: 'inline-block', flexShrink: 0 }} />
                )}
                <Text
                  ellipsis
                  style={{
                    fontSize: 11,
                    fontFamily: 'monospace',
                    color: isDark ? '#e4e4e7' : '#334155',
                  }}
                >
                  {col.name}
                </Text>
              </div>
              <Text
                style={{
                  fontSize: 10,
                  fontFamily: 'monospace',
                  color: isDark ? '#71717a' : '#94a3b8',
                  flexShrink: 0,
                }}
              >
                {col.type}
              </Text>
            </div>
          );
        })}
        {extraCount > 0 && (
          <div
            style={{
              padding: '2px 10px 3px',
              fontSize: 10,
              color: isDark ? '#71717a' : '#94a3b8',
              textAlign: 'center',
            }}
          >
            + 其余 {extraCount} 个字段
          </div>
        )}
      </div>
    </div>
  );
}

const nodeTypes = {
  erEntity: ErEntityNode,
};

export interface BlueprintErGraphProps {
  models: MdlModel[];
  relationships: MdlRelationship[];
  rules: BlueprintRule[];
  selectedModelName: string;
  onSelectModel: (name: string) => void;
  isDark: boolean;
}

export const BlueprintErGraph: React.FC<BlueprintErGraphProps> = ({
  models,
  relationships,
  rules,
  selectedModelName,
  onSelectModel,
  isDark,
}) => {
  const initialNodes: Node<ErNodeData>[] = useMemo(() => {
    const colsPerRow = Math.max(2, Math.min(4, Math.ceil(Math.sqrt(models.length))));
    const xGap = 280;
    const yGap = 215;

    return models.map((model, idx) => {
      const col = idx % colsPerRow;
      const row = Math.floor(idx / colsPerRow);
      const rulesCount = rules.filter((r) =>
        r.relatedEntities?.includes(model.name),
      ).length;

      return {
        id: model.name,
        type: 'erEntity',
        position: { x: 24 + col * xGap, y: 24 + row * yGap },
        data: {
          model,
          isSelected: selectedModelName === model.name,
          rulesCount,
          isDark,
          onSelect: onSelectModel,
        },
      };
    });
  }, [models, rules, selectedModelName, isDark, onSelectModel]);

  const initialEdges: Edge[] = useMemo(() => {
    const modelSet = new Set(models.map((m) => m.name));
    const edges: Edge[] = [];
    relationships.forEach((rel, idx) => {
      if (!Array.isArray(rel.models) || rel.models.length < 2) return;
      const [source, target] = rel.models;
      if (!modelSet.has(source) || !modelSet.has(target) || source === target) return;
      const isHighlighted =
        selectedModelName === source || selectedModelName === target;

      edges.push({
        id: rel.name || `${source}-${target}-${idx}`,
        source,
        target,
        label: rel.joinType || 'FK',
        animated: isHighlighted,
        style: {
          stroke: isHighlighted ? '#3b82f6' : isDark ? '#52525b' : '#94a3b8',
          strokeWidth: isHighlighted ? 2 : 1.2,
        },
        labelStyle: {
          fontSize: 10,
          fill: isDark ? '#d4d4d8' : '#475569',
          fontFamily: 'monospace',
        },
        labelBgStyle: {
          fill: isDark ? '#18181b' : '#ffffff',
          fillOpacity: 0.9,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: isHighlighted ? '#3b82f6' : isDark ? '#52525b' : '#94a3b8',
          width: 14,
          height: 14,
        },
      });
    });
    return edges;
  }, [models, relationships, selectedModelName, isDark]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    setNodes(initialNodes);
  }, [initialNodes, setNodes]);

  useEffect(() => {
    setEdges(initialEdges);
  }, [initialEdges, setEdges]);

  if (models.length === 0) {
    return (
      <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Empty description="当前筛选下暂无实体模型，请尝试开启「显示系统表」或从数据库同步 MDL" />
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.18 }}
        minZoom={0.35}
        maxZoom={1.6}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          color={isDark ? '#27272a' : '#cbd5e1'}
          gap={18}
          size={1}
        />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
};
