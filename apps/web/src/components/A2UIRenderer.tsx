import React from 'react';
import { Row, Col, Typography, Tag, Button, Space, Slider } from 'antd';
import {
  CheckCircleOutlined, SafetyCertificateOutlined,
  ExperimentOutlined, ApiOutlined,
} from '@ant-design/icons';
import { A2UIComponentNode } from '@openarp/shared';
import { useTheme } from '@openarp/client';

const { Title, Text } = Typography;

export interface A2UIRendererProps {
  node: A2UIComponentNode;
  onElementClick?: (elementKey: string) => void;
  onSliderChange?: (val: number) => void;
  onApprove?: () => void;
  onAlternativeSelect?: (key: 'pathA' | 'pathB' | 'doNothing') => void;
  isApproving?: boolean;
}

/**
 * Enterprise Generative UI Runtime Renderer
 * Dynamically resolves and mounts Component Nodes based on Section 5.4 A2UI DSL
 * Fully adapted for Twenty Light & Dark themes using --openarp-* tokens
 */
export const A2UIRenderer: React.FC<A2UIRendererProps> = ({
  node,
  onElementClick,
  onSliderChange,
  onApprove,
  onAlternativeSelect,
  isApproving,
}) => {
  const { isDark } = useTheme();
  const { type, props = {}, children = [], semanticMeta } = node;

  switch (type) {
    case 'ActionCockpit': {
      // If this is a nested sub-container (e.g. alternatives list)
      if (props.layout === 'alternatives_list') {
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {children.map((child: A2UIComponentNode) => (
              <A2UIRenderer
                key={child.id}
                node={child}
                onElementClick={onElementClick}
                onAlternativeSelect={onAlternativeSelect}
              />
            ))}
          </div>
        );
      }

      // Root Action Cockpit Card
      return (
        <div
          style={{
            background: 'var(--openarp-surface)',
            border: '1px solid var(--openarp-border)',
            borderRadius: 12,
            padding: '24px 28px',
            boxShadow: isDark ? '0 12px 36px rgba(0, 0, 0, 0.45)' : '0 1px 3px rgba(0, 0, 0, 0.05)',
            position: 'relative',
            transition: 'background-color 0.2s ease, border-color 0.2s ease',
          }}
        >
          {/* Header Alert Area (Clickable Context) */}
          <div
            onClick={() => semanticMeta && onElementClick?.(semanticMeta.elementKey)}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              marginBottom: 18,
              cursor: 'pointer',
              padding: '8px 12px',
              borderRadius: 8,
              background: 'var(--openarp-surface-secondary)',
              border: '1px solid var(--openarp-border-subtle)',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'var(--openarp-primary)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--openarp-border-subtle)';
            }}
          >
            <div>
              <Space align="center">
                <Title level={4} style={{ color: 'var(--openarp-text-primary)', margin: 0, fontWeight: 700 }}>
                  {props.title}
                </Title>
                <Tag
                  style={{
                    fontSize: 10,
                    borderRadius: 6,
                    cursor: 'pointer',
                    border: isDark ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid #bfdbfe',
                    background: isDark ? 'rgba(6, 182, 212, 0.15)' : '#eff6ff',
                    color: isDark ? '#38bdf8' : '#2563eb',
                  }}
                >
                  ✨ Ask AI
                </Tag>
              </Space>
              <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12, marginTop: 4, display: 'block' }}>
                {props.description}
              </Text>
            </div>
            <Tag
              color={props.status === 'approved' ? 'green' : 'gold'}
              style={{ borderRadius: 6, padding: '3px 10px', fontSize: 11, fontWeight: 600 }}
            >
              {props.status === 'approved' ? '✓ Plan Approved & Executed' : '⏳ Awaiting Decision Maker Approval'}
            </Tag>
          </div>

          {/* Children Split Layout */}
          <Row gutter={[20, 20]}>
            {/* Left Column: Alternatives List */}
            <Col xs={24} md={12}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: 12, color: 'var(--openarp-text-secondary)', fontWeight: 600 }}>
                  Multi-Strategy Evaluation (A2UI Strategy Evaluation)
                </span>
                <span style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)' }}>Click card to switch / Ask AI for reasoning</span>
              </div>
              {children
                .filter((c: A2UIComponentNode) => c.id === 'alternatives_container')
                .map((c: A2UIComponentNode) => (
                  <A2UIRenderer
                    key={c.id}
                    node={c}
                    onElementClick={onElementClick}
                    onAlternativeSelect={onAlternativeSelect}
                  />
                ))}
            </Col>

            {/* Right Column: Simulation & Waterfall */}
            <Col xs={24} md={12}>
              {children
                .filter((c: A2UIComponentNode) => c.type === 'InteractiveSimulationSlider' || c.type === 'WaterfallVisualizer')
                .map((c: A2UIComponentNode) => (
                  <A2UIRenderer
                    key={c.id}
                    node={c}
                    onElementClick={onElementClick}
                    onSliderChange={onSliderChange}
                  />
                ))}
            </Col>
          </Row>

          {/* Action Approval Bar */}
          {children
            .filter((c: A2UIComponentNode) => c.type === 'ActionApprovalBar')
            .map((c: A2UIComponentNode) => (
              <A2UIRenderer
                key={c.id}
                node={c}
                onApprove={onApprove}
                isApproving={isApproving}
              />
            ))}
        </div>
      );
    }

    case 'AlternativeCard': {
      const isSelected = props.isSelected;
      const isDoNothing = props.pathKey === 'doNothing';
      const isRec = props.pathKey === 'pathA';

      const borderColor = isSelected
        ? isDoNothing
          ? '#ef4444'
          : '#10b981'
        : 'var(--openarp-border)';

      const bgColor = isSelected
        ? isDoNothing
          ? isDark ? 'rgba(239, 68, 68, 0.12)' : '#fef2f2'
          : isDark ? 'rgba(16, 185, 129, 0.12)' : '#f0fdf4'
        : 'var(--openarp-surface-secondary)';

      return (
        <div
          onClick={() => {
            onAlternativeSelect?.(props.pathKey);
            semanticMeta && onElementClick?.(semanticMeta.elementKey);
          }}
          style={{
            cursor: 'pointer',
            borderRadius: 8,
            padding: '14px 16px',
            border: `2px solid ${borderColor}`,
            background: bgColor,
            transition: 'all 0.15s ease',
            boxShadow: isSelected
              ? isDoNothing
                ? isDark ? '0 0 16px rgba(239, 68, 68, 0.25)' : '0 1px 4px rgba(239, 68, 68, 0.15)'
                : isDark ? '0 0 16px rgba(16, 185, 129, 0.25)' : '0 1px 4px rgba(16, 185, 129, 0.15)'
              : 'none',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--openarp-text-primary)' }}>{props.title}</span>
            <Space size={6}>
              <Tag color={isDoNothing ? 'red' : isRec ? 'green' : 'blue'} style={{ fontSize: 10, margin: 0, borderRadius: 6 }}>
                ✨ {isDoNothing ? 'Risk Inquiry' : 'Co-Insight'}
              </Tag>
              {isSelected && <CheckCircleOutlined style={{ color: isDoNothing ? '#ef4444' : '#10b981', fontSize: 16 }} />}
            </Space>
          </div>
          <div
            style={{
              fontSize: 14,
              fontWeight: 700,
              color: isDoNothing ? '#ef4444' : isRec ? '#10b981' : 'var(--openarp-primary)',
              margin: '4px 0 2px',
            }}
          >
            {isDoNothing
              ? `-$${Math.abs(props.expectedMarginPreserved).toLocaleString()} (Cost Impact)`
              : `+$${props.expectedMarginPreserved.toLocaleString()} Mitigation Est. (Confidence ${(props.confidence * 100).toFixed(0)}%)`}
          </div>
          <div style={{ fontSize: 11, color: 'var(--openarp-text-secondary)' }}>{props.summary}</div>
        </div>
      );
    }

    case 'InteractiveSimulationSlider': {
      return (
        <div
          style={{
            background: 'var(--openarp-surface-secondary)',
            border: '1px solid var(--openarp-border)',
            borderRadius: 8,
            padding: '12px 16px',
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
            <span
              onClick={() => semanticMeta && onElementClick?.(semanticMeta.elementKey)}
              style={{ fontSize: 12, fontWeight: 600, color: 'var(--openarp-text-primary)', cursor: 'pointer' }}
            >
              {props.paramName} <Tag color="purple" style={{ fontSize: 10, borderRadius: 6, margin: '0 0 0 4px' }}>✨ Ask AI</Tag>
            </span>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--openarp-primary)' }}>
              Surge: +{props.defaultValue}%
            </span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--openarp-text-secondary)', marginBottom: 4 }}>
            Simulate non-linear impacts of raw material fluctuations on gross margin (A2UI Reactive Bind)
          </div>
          <Slider
            min={props.min}
            max={props.max}
            step={props.step}
            value={props.defaultValue}
            onChange={(v) => onSliderChange?.(v)}
            marks={{ 0: '0%', 30: '30%', 50: '50%', 90: '90%', 100: '100%' }}
          />
        </div>
      );
    }

    case 'WaterfallVisualizer': {
      const items = props.items || [
        { label: 'Baseline', value: props.baseProfit || 800000, formattedValue: `$${Math.round((props.baseProfit || 800000) / 1000)}K`, type: 'base' },
        { label: 'Potential Exposure', value: props.riskExposure || -480000, formattedValue: `-$${Math.round(Math.abs(props.riskExposure || 480000) / 1000)}K`, type: 'negative' },
        { label: 'Hedging Recovery', value: props.hedgingRecovery || 340000, formattedValue: `+$${Math.round((props.hedgingRecovery || 340000) / 1000)}K`, type: 'positive' },
        { label: 'Execution Overhead', value: props.operationalTariff || -120000, formattedValue: `-$${Math.round(Math.abs(props.operationalTariff || 120000) / 1000)}K`, type: 'negative' },
        { label: 'Net Preserved', value: props.netPreserved || 340000, formattedValue: `+$${Math.round((props.netPreserved || 340000) / 1000)}K`, type: 'net' },
      ];

      const getGradient = (type: string) => {
        switch (type) {
          case 'negative':
            return 'linear-gradient(180deg, #ef4444, #dc2626)';
          case 'positive':
            return 'linear-gradient(180deg, #3b82f6, #2563eb)';
          case 'net':
            return 'linear-gradient(180deg, #10b981, #059669)';
          default:
            return 'linear-gradient(180deg, #10b981, #059669)';
        }
      };

      const getColor = (type: string) => {
        switch (type) {
          case 'negative':
            return '#ef4444';
          case 'positive':
            return 'var(--openarp-primary)';
          case 'net':
            return '#10b981';
          default:
            return '#10b981';
        }
      };

      const heights = [55, 80, 45, 60, 40];

      return (
        <div
          onClick={() => semanticMeta && onElementClick?.(semanticMeta.elementKey)}
          style={{
            background: 'var(--openarp-surface-secondary)',
            border: '1px solid var(--openarp-border)',
            borderRadius: 8,
            padding: '12px 16px',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'var(--openarp-primary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'var(--openarp-border)';
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--openarp-text-primary)' }}>
              Integrated P&L Waterfall Visualizer (A2UI Waterfall Visualizer)
            </span>
            <Tag color="cyan" style={{ fontSize: 10, margin: 0, borderRadius: 6 }}>
              ✨ Trace Details
            </Tag>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', height: 95, gap: 10, padding: '0 4px' }}>
            {items.map((item: any, idx: number) => (
              <div key={idx} style={{ flex: 1, textAlign: 'center' }}>
                <div
                  style={{
                    height: heights[idx % heights.length],
                    background: getGradient(item.type),
                    borderRadius: '3px 3px 0 0',
                  }}
                />
                <div style={{ fontSize: 10, color: 'var(--openarp-text-secondary)', marginTop: 4 }}>{item.label}</div>
                <div style={{ fontSize: 10, fontWeight: 700, color: getColor(item.type) }}>
                  {item.formattedValue}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'ActionApprovalBar': {
      const isApproved = props.approvalStatus === 'approved';
      return (
        <div style={{ marginTop: 22 }}>
          <Button
            type="primary"
            block
            loading={isApproving}
            disabled={isApproved}
            onClick={() => onApprove?.()}
            style={{
              height: 44,
              background: isApproved
                ? isDark ? 'rgba(16, 185, 129, 0.2)' : '#dcfce7'
                : 'var(--openarp-primary)',
              borderColor: isApproved ? '#10b981' : 'var(--openarp-primary)',
              borderRadius: 6,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: '0.01em',
              color: isApproved ? '#10b981' : '#ffffff',
              boxShadow: isApproved ? 'none' : '0 1px 3px rgba(0, 0, 0, 0.1)',
              transition: 'all 0.2s ease',
            }}
          >
            {props.primaryAction?.label}
          </Button>
        </div>
      );
    }

    case 'IntelligenceTraceCard': {
      return (
        <div
          onClick={() => semanticMeta && onElementClick?.(semanticMeta.elementKey)}
          style={{
            background: 'var(--openarp-surface)',
            border: '1px solid var(--openarp-border)',
            borderRadius: 12,
            padding: '22px 24px',
            boxShadow: isDark ? '0 12px 36px rgba(0, 0, 0, 0.45)' : '0 1px 3px rgba(0, 0, 0, 0.05)',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            cursor: 'pointer',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--openarp-text-primary)' }}>
              Supply Chain Situation Awareness & Traceability (A2UI Intelligence Trace)
            </div>
            <Tag color="cyan" style={{ fontSize: 10, margin: 0, borderRadius: 6 }}>✨ Ask AI</Tag>
          </div>

          <div
            style={{
              background: 'var(--openarp-surface-secondary)',
              borderRadius: 8,
              padding: '10px 14px',
              marginBottom: 16,
              border: '1px solid var(--openarp-border-subtle)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span style={{ fontSize: 12, color: 'var(--openarp-text-primary)', fontWeight: 600 }}>
              Real-Time Event Stream & Anomaly Detection
            </span>
            <Tag color="green" style={{ borderRadius: 6, fontSize: 10, margin: 0 }}>Active</Tag>
          </div>

          <div style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--openarp-text-primary)', marginBottom: 8 }}>
              Reasoning Trace
            </div>
            <div
              style={{
                background: 'var(--openarp-surface-secondary)',
                border: '1px solid var(--openarp-border-subtle)',
                borderRadius: 8,
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--openarp-primary)' }} />
              <span style={{ fontSize: 11, color: 'var(--openarp-text-secondary)' }}>
                Internal CDC capture ➔ Evaluate active orders ➔ Calculate margin exposure ➔ Synthesize A2UI hedging plan
              </span>
            </div>
          </div>

          <div
            style={{
              background: isDark ? 'rgba(16, 185, 129, 0.08)' : '#f0fdf4',
              border: isDark ? '1px solid rgba(16, 185, 129, 0.25)' : '1px solid #bbf7d0',
              borderRadius: 8,
              padding: '12px 14px',
              marginBottom: 18,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <SafetyCertificateOutlined style={{ color: '#10b981', fontSize: 20 }} />
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--openarp-text-primary)' }}>
                Risk Rules Verification (Dual-Track Safe)
              </div>
              <div style={{ fontSize: 10, color: '#10b981' }}>
                Approval permissions verified · Procurement budget quota cleared
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: 'auto',
              background: 'var(--openarp-surface-secondary)',
              border: '1px dashed var(--openarp-border)',
              borderRadius: 8,
              padding: '10px 12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--openarp-primary)' }}>
                📡 Perception Source Architecture (Out-of-the-Box Mode)
              </span>
              <Tag color="cyan" style={{ fontSize: 10, margin: 0, borderRadius: 6 }}>✨ Learn More</Tag>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ background: 'var(--openarp-surface)', border: '1px solid var(--openarp-border-subtle)', padding: '6px 10px', borderRadius: 6, fontSize: 11, color: 'var(--openarp-text-primary)', display: 'flex', justifyContent: 'space-between' }}>
                <span>• Internal CDC event stream monitoring</span>
                <Tag color="green" style={{ fontSize: 9, margin: 0, padding: '0 4px', lineHeight: '16px' }}>Active</Tag>
              </div>
              <div style={{ background: 'var(--openarp-surface)', border: '1px solid var(--openarp-border-subtle)', padding: '6px 10px', borderRadius: 6, fontSize: 11, color: 'var(--openarp-text-primary)', display: 'flex', justifyContent: 'space-between' }}>
                <span>• Public financial news & industry benchmark sandbox</span>
                <Tag color="green" style={{ fontSize: 9, margin: 0, padding: '0 4px', lineHeight: '16px' }}>Zero Config</Tag>
              </div>
              <div style={{ background: 'var(--openarp-surface)', border: '1px solid var(--openarp-border-subtle)', padding: '6px 10px', borderRadius: 6, fontSize: 11, color: 'var(--openarp-text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                <span>• External market feeds (LME / Customs API)</span>
                <Tag color="default" style={{ fontSize: 9, margin: 0, padding: '0 4px', lineHeight: '16px' }}>Optional</Tag>
              </div>
            </div>
          </div>
        </div>
      );
    }

    default:
      return null;
  }
};
