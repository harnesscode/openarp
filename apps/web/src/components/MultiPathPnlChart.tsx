import React, { useMemo, useState } from 'react';
import { DecisionOption } from '../services/fusionApi';

export interface MultiPathPnlChartProps {
  options: DecisionOption[];
  selectedOptionId?: string;
  onSelectOption?: (optionId: string) => void;
  riskExposureCny?: number;
  sliderMultiplier?: number;
  height?: number;
  isDark?: boolean;
}

const HORIZONS = ['T0', '+24h', '+72h', '+7d', '+30d'] as const;

const SERIES_PALETTE = [
  '#3b82f6', // Blue
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#8b5cf6', // Violet
  '#ec4899', // Pink
  '#06b6d4', // Cyan
];

function getHorizonWeights(option: DecisionOption, finalDelta: number): number[] {
  const risk = (option.riskLevel || '').toLowerCase();
  if (finalDelta < 0) {
    if (risk === 'high') {
      return [0, 0.45, 0.75, 0.92, 1];
    }
    return [0, 0.3, 0.58, 0.85, 1];
  }
  if (risk === 'low' || option.recommended) {
    return [0, 0.28, 0.58, 0.86, 1];
  }
  if (risk === 'high') {
    return [0, 0.12, 0.35, 0.72, 1];
  }
  return [0, 0.2, 0.48, 0.8, 1];
}

function formatCnyCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  if (abs >= 100_000_000) {
    return `${sign}¥${(abs / 100_000_000).toFixed(2)}亿`;
  }
  if (abs >= 10_000) {
    return `${sign}¥${(abs / 10_000).toFixed(1)}万`;
  }
  return `${sign}¥${Math.round(abs).toLocaleString()}`;
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midX = (p0.x + p1.x) / 2;
    d += ` C ${midX.toFixed(2)} ${p0.y.toFixed(2)}, ${midX.toFixed(2)} ${p1.y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }
  return d;
}

function getRiskMeta(riskLevel?: string, isDark?: boolean) {
  const level = (riskLevel || '').toLowerCase();
  if (level === 'low') {
    return {
      label: '低风险',
      color: isDark ? '#34d399' : '#059669',
      bg: isDark ? 'rgba(16, 185, 129, 0.14)' : 'rgba(16, 185, 129, 0.1)',
    };
  }
  if (level === 'high') {
    return {
      label: '高风险',
      color: isDark ? '#f87171' : '#dc2626',
      bg: isDark ? 'rgba(239, 68, 68, 0.14)' : 'rgba(239, 68, 68, 0.1)',
    };
  }
  return {
    label: '中风险',
    color: isDark ? '#fbbf24' : '#d97706',
    bg: isDark ? 'rgba(245, 158, 11, 0.14)' : 'rgba(245, 158, 11, 0.1)',
  };
}

export const MultiPathPnlChart: React.FC<MultiPathPnlChartProps> = ({
  options,
  selectedOptionId,
  onSelectOption,
  riskExposureCny,
  sliderMultiplier = 1,
  height = 240,
  isDark = false,
}) => {
  const [hoveredOptionId, setHoveredOptionId] = useState<string | null>(null);

  const palette = useMemo(
    () => ({
      bg: isDark ? '#0f172a' : '#ffffff',
      surfaceSubtle: isDark ? 'rgba(30, 41, 59, 0.65)' : '#f8fafc',
      border: isDark ? 'rgba(148, 163, 184, 0.16)' : '#e2e8f0',
      grid: isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.06)',
      zeroLine: isDark ? 'rgba(148, 163, 184, 0.45)' : 'rgba(100, 116, 139, 0.45)',
      textPrimary: isDark ? '#f1f5f9' : '#0f172a',
      textSecondary: isDark ? '#94a3b8' : '#475569',
      textTertiary: isDark ? '#64748b' : '#94a3b8',
      rowHover: isDark ? 'rgba(59, 130, 246, 0.1)' : 'rgba(59, 130, 246, 0.05)',
      rowSelected: isDark ? 'rgba(59, 130, 246, 0.18)' : 'rgba(37, 99, 235, 0.08)',
      positive: isDark ? '#34d399' : '#059669',
      negative: isDark ? '#f87171' : '#dc2626',
    }),
    [isDark],
  );

  const activeId = hoveredOptionId || selectedOptionId || options[0]?.id;

  const seriesData = useMemo(() => {
    const mult = Number.isFinite(sliderMultiplier) ? sliderMultiplier : 1;
    return options.map((opt, idx) => {
      const finalDelta = (opt.netProfitDeltaCny ?? 0) * mult;
      const weights = getHorizonWeights(opt, finalDelta);
      const values = weights.map((w) => finalDelta * w);
      const color = SERIES_PALETTE[idx % SERIES_PALETTE.length];
      return {
        option: opt,
        finalDelta,
        values,
        color,
      };
    });
  }, [options, sliderMultiplier]);

  const svgWidth = 460;
  const svgHeight = Math.max(170, height - 38);
  const pad = { top: 16, right: 68, bottom: 26, left: 56 };
  const plotW = svgWidth - pad.left - pad.right;
  const plotH = svgHeight - pad.top - pad.bottom;

  const { yMin, yMax, yTicks } = useMemo(() => {
    const allVals = seriesData.flatMap((s) => s.values);
    let minV = Math.min(0, ...allVals);
    let maxV = Math.max(0, ...allVals);

    if (minV === 0 && maxV === 0) {
      minV = -10000;
      maxV = 10000;
    } else {
      const span = maxV - minV;
      minV -= span * 0.14;
      maxV += span * 0.14;
    }

    const ticks = [maxV, (maxV + minV) / 2, minV];
    return { yMin: minV, yMax: maxV, yTicks: ticks };
  }, [seriesData]);

  const toX = (index: number) =>
    pad.left + (index / (HORIZONS.length - 1)) * plotW;

  const toY = (val: number) => {
    const ratio = (val - yMin) / (yMax - yMin || 1);
    return pad.top + plotH - ratio * plotH;
  };

  if (!options || options.length === 0) {
    return (
      <div
        style={{
          height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 10,
          border: `1px dashed ${palette.border}`,
          background: palette.surfaceSubtle,
          color: palette.textTertiary,
          fontSize: 12.5,
        }}
      >
        暂无备选决策路径，等待推演数据注入
      </div>
    );
  }

  const zeroY = toY(0);
  const activeSeries =
    seriesData.find((s) => s.option.id === activeId) || seriesData[0];

  return (
    <div
      style={{
        display: 'flex',
        gap: 12,
        minHeight: height,
        alignItems: 'stretch',
        width: '100%',
      }}
    >
      {/* Left ~60%: SVG Multi-Path P&L Trajectory Chart */}
      <div
        style={{
          flex: '1 1 60%',
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 10,
          border: `1px solid ${palette.border}`,
          background: palette.bg,
          padding: '8px 10px 6px',
        }}
      >
        {/* Top compact status bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 4,
            fontSize: 11.5,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              minWidth: 0,
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: activeSeries.color,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontWeight: 600,
                color: palette.textPrimary,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {activeSeries.option.title}
            </span>
            <span
              style={{
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
                color:
                  activeSeries.finalDelta >= 0
                    ? palette.positive
                    : palette.negative,
                flexShrink: 0,
              }}
            >
              {formatCnyCompact(activeSeries.finalDelta)}
            </span>
          </div>

          {typeof riskExposureCny === 'number' && riskExposureCny > 0 && (
            <span
              style={{
                fontSize: 10.5,
                color: palette.textTertiary,
                fontVariantNumeric: 'tabular-nums',
                flexShrink: 0,
              }}
            >
              敞口基线 {formatCnyCompact(-riskExposureCny).replace('-', '')}
            </span>
          )}
        </div>

        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          style={{
            width: '100%',
            height: svgHeight,
            display: 'block',
            overflow: 'visible',
          }}
        >
          {/* Horizontal grid lines + Y labels */}
          {yTicks.map((tick, idx) => {
            const y = toY(tick);
            return (
              <g key={idx}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={svgWidth - pad.right}
                  y2={y}
                  stroke={palette.grid}
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize={10}
                  fill={palette.textTertiary}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatCnyCompact(tick)}
                </text>
              </g>
            );
          })}

          {/* Vertical horizon guides + X labels */}
          {HORIZONS.map((label, idx) => {
            const x = toX(idx);
            return (
              <g key={label}>
                <line
                  x1={x}
                  y1={pad.top}
                  x2={x}
                  y2={pad.top + plotH}
                  stroke={palette.grid}
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={svgHeight - 6}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={idx === HORIZONS.length - 1 ? 600 : 400}
                  fill={
                    idx === HORIZONS.length - 1
                      ? palette.textSecondary
                      : palette.textTertiary
                  }
                >
                  {label}
                </text>
              </g>
            );
          })}

          {/* Zero baseline */}
          <line
            x1={pad.left}
            y1={zeroY}
            x2={svgWidth - pad.right}
            y2={zeroY}
            stroke={palette.zeroLine}
            strokeWidth={1.2}
            strokeDasharray="4 4"
          />
          <text
            x={pad.left - 8}
            y={zeroY + 3.5}
            textAnchor="end"
            fontSize={9.5}
            fontWeight={600}
            fill={palette.textSecondary}
          >
            ¥0
          </text>

          {/* Non-active trajectories first, active trajectory on top */}
          {[...seriesData]
            .sort((a, b) =>
              a.option.id === activeId ? 1 : b.option.id === activeId ? -1 : 0,
            )
            .map((series) => {
              const isSelected = series.option.id === selectedOptionId;
              const isHighlighted = series.option.id === activeId;
              const pts = series.values.map((v, i) => ({
                x: toX(i),
                y: toY(v),
              }));
              const pathD = buildSmoothPath(pts);
              const lastPt = pts[pts.length - 1];

              return (
                <g
                  key={series.option.id}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoveredOptionId(series.option.id)}
                  onMouseLeave={() => setHoveredOptionId(null)}
                  onClick={() => onSelectOption?.(series.option.id)}
                >
                  {/* Invisible wider hit target */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={12}
                  />

                  {/* Subtle halo for highlighted path */}
                  {isHighlighted && (
                    <path
                      d={pathD}
                      fill="none"
                      stroke={series.color}
                      strokeOpacity={0.22}
                      strokeWidth={6}
                      strokeLinecap="round"
                    />
                  )}

                  {/* Main curve */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={series.color}
                    strokeWidth={isHighlighted ? 2.6 : isSelected ? 2.2 : 1.5}
                    strokeOpacity={isHighlighted ? 1 : 0.62}
                    strokeLinecap="round"
                  />

                  {/* Horizon nodes on highlighted path */}
                  {isHighlighted &&
                    pts.map((pt, i) => (
                      <circle
                        key={i}
                        cx={pt.x}
                        cy={pt.y}
                        r={i === pts.length - 1 ? 4.2 : 2.8}
                        fill={palette.bg}
                        stroke={series.color}
                        strokeWidth={2}
                      />
                    ))}

                  {/* Endpoint dot for non-highlighted paths */}
                  {!isHighlighted && (
                    <circle
                      cx={lastPt.x}
                      cy={lastPt.y}
                      r={3}
                      fill={series.color}
                      fillOpacity={0.8}
                    />
                  )}

                  {/* Endpoint value label */}
                  <text
                    x={lastPt.x + 8}
                    y={lastPt.y + 3.5}
                    fontSize={isHighlighted ? 10.5 : 9.5}
                    fontWeight={isHighlighted ? 700 : 500}
                    fill={isHighlighted ? series.color : palette.textSecondary}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatCnyCompact(series.finalDelta)}
                  </text>
                </g>
              );
            })}
        </svg>
      </div>

      {/* Right ~40%: Compact Coupled Comparison Table */}
      <div
        style={{
          flex: '1 1 40%',
          minWidth: 0,
          borderRadius: 10,
          border: `1px solid ${palette.border}`,
          background: palette.bg,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1.3fr 0.9fr 0.9fr',
            padding: '7px 10px',
            background: palette.surfaceSubtle,
            borderBottom: `1px solid ${palette.border}`,
            fontSize: 11,
            fontWeight: 600,
            color: palette.textSecondary,
          }}
        >
          <span>方案</span>
          <span style={{ textAlign: 'right' }}>P&amp;L 影响</span>
          <span style={{ textAlign: 'right' }}>风险/时效</span>
        </div>

        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {seriesData.map((series) => {
            const { option, finalDelta, color } = series;
            const isSelected = option.id === selectedOptionId;
            const isHovered = option.id === hoveredOptionId;
            const riskMeta = getRiskMeta(option.riskLevel, isDark);

            return (
              <div
                key={option.id}
                onMouseEnter={() => setHoveredOptionId(option.id)}
                onMouseLeave={() => setHoveredOptionId(null)}
                onClick={() => onSelectOption?.(option.id)}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1.3fr 0.9fr 0.9fr',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 10px',
                  borderBottom: `1px solid ${palette.border}`,
                  cursor: 'pointer',
                  background: isSelected
                    ? palette.rowSelected
                    : isHovered
                      ? palette.rowHover
                      : 'transparent',
                  borderLeft: `3px solid ${isSelected ? color : 'transparent'}`,
                  transition: 'background 0.15s ease',
                }}
              >
                {/* 方案 */}
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 5,
                      fontSize: 12,
                      fontWeight: isSelected ? 600 : 500,
                      color: palette.textPrimary,
                    }}
                  >
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: color,
                        flexShrink: 0,
                      }}
                    />
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {option.title}
                    </span>
                  </div>
                  {option.recommended && (
                    <span
                      style={{
                        display: 'inline-block',
                        marginTop: 2,
                        marginLeft: 12,
                        fontSize: 9.5,
                        fontWeight: 600,
                        padding: '0 5px',
                        borderRadius: 4,
                        background: isDark
                          ? 'rgba(59, 130, 246, 0.2)'
                          : 'rgba(37, 99, 235, 0.1)',
                        color: isDark ? '#60a5fa' : '#2563eb',
                      }}
                    >
                      推荐
                    </span>
                  )}
                </div>

                {/* P&L 影响 */}
                <div
                  style={{
                    textAlign: 'right',
                    fontSize: 12,
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                    color:
                      finalDelta > 0
                        ? palette.positive
                        : finalDelta < 0
                          ? palette.negative
                          : palette.textSecondary,
                  }}
                >
                  {formatCnyCompact(finalDelta)}
                </div>

                {/* 风险/时效 */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-end',
                    gap: 2,
                  }}
                >
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 600,
                      padding: '1px 6px',
                      borderRadius: 4,
                      color: riskMeta.color,
                      background: riskMeta.bg,
                    }}
                  >
                    {riskMeta.label}
                  </span>
                  {option.slaImpact && (
                    <span
                      style={{
                        fontSize: 10,
                        color: palette.textTertiary,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: '100%',
                      }}
                      title={option.slaImpact}
                    >
                      {option.slaImpact}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default MultiPathPnlChart;
