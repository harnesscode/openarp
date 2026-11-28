import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Row,
  Col,
  Typography,
  Tag,
  Button,
  Space,
  Slider,
  Tabs,
  Empty,
  Modal,
  Form,
  Input,
  Select,
  Alert,
  Spin,
  Tooltip,
  Badge,
  message,
} from 'antd';
import {
  ThunderboltOutlined,
  CheckCircleOutlined,
  SafetyCertificateOutlined,
  SlidersOutlined,
  ReloadOutlined,
  PlusOutlined,
  LockOutlined,
  EyeOutlined,
  SendOutlined,
  CopyOutlined,
  MessageOutlined,
  AuditOutlined,
  ExclamationCircleOutlined,
  RobotOutlined,
  CloudSyncOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  BranchesOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';
import {
  DecisionBrief,
  DecisionOption,
  PersonaRole,
  PERSONA_CHANGE_EVENT,
  getActivePersona,
  fetchDecisions,
  createDecision,
  approveDecision,
} from '../services/fusionApi';
import { MultiPathPnlChart } from '../components/MultiPathPnlChart';

const { Text, Paragraph } = Typography;
const { TextArea } = Input;

const EMPLOYEE_FILTERS: Array<{ key: string; label: string }> = [
  { key: 'all', label: '全部' },
  { key: '订单毛利风控官', label: '订单毛利风控官' },
  { key: 'PMC 参谋', label: 'PMC 参谋' },
  { key: 'MCP 网关管家', label: 'MCP 网关管家' },
];

const PERSONA_LABELS: Record<PersonaRole, { label: string; color: string }> = {
  cfo: { label: 'CFO (全量财务透视)', color: 'green' },
  sales: { label: '华东销售 (成本底线脱敏)', color: 'blue' },
  mcp: { label: 'WorkBuddy MCP (外部网关受限)', color: 'purple' },
};

function formatCurrencyCny(val?: number | null): string {
  if (typeof val !== 'number' || Number.isNaN(val)) return '--';
  const sign = val > 0 ? '+' : '';
  return `${sign}¥${val.toLocaleString()}`;
}

function getSeverityColor(severity?: string): string {
  const s = (severity || '').toUpperCase();
  if (s === 'CRITICAL') return 'red';
  if (s === 'HIGH') return 'volcano';
  if (s === 'MEDIUM') return 'orange';
  return 'blue';
}

function getGuardrailStatusBadge(status?: string): {
  color: string;
  text: string;
} {
  const s = (status || '').toLowerCase();
  if (s === 'pass' || s === 'passed' || s === 'ok') {
    return { color: 'success', text: '通过' };
  }
  if (s === 'warn' || s === 'warning') {
    return { color: 'warning', text: '预警' };
  }
  if (s === 'block' || s === 'blocked' || s === 'deny' || s === 'denied') {
    return { color: 'error', text: '拦截' };
  }
  if (s === 'masked' || s === 'redacted') {
    return { color: 'purple', text: 'ABAC 脱敏' };
  }
  return { color: 'default', text: status || '未知' };
}

export function ExecutiveCockpitPage() {
  const { isDark } = useTheme();

  const tokens = useMemo(
    () => ({
      bg: isDark ? '#111113' : '#fbfbfb',
      surface: isDark ? '#19191c' : '#ffffff',
      surfaceSecondary: isDark ? '#151518' : '#f7f7f8',
      border: isDark ? '#27272a' : '#e4e4e7',
      borderSubtle: isDark ? '#222225' : '#f1f1f4',
      primary: isDark ? '#3b82f6' : '#2563eb',
      textPrimary: isDark ? '#f4f4f5' : '#18181b',
      textSecondary: isDark ? '#9ca3af' : '#71717a',
      textTertiary: isDark ? '#71717a' : '#a1a1aa',
    }),
    [isDark],
  );

  // Active ABAC persona synced with top header
  const [activePersona, setActivePersonaState] = useState<PersonaRole>(() =>
    getActivePersona(),
  );

  // Left queue state
  const [queueCollapsed, setQueueCollapsed] = useState<boolean>(false);
  const [employeeFilter, setEmployeeFilter] = useState<string>('all');
  const [decisions, setDecisions] = useState<DecisionBrief[]>([]);
  const [totalSavedCny, setTotalSavedCny] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Right workbench selection & human-in-the-loop controls
  const [selectedDecisionId, setSelectedDecisionId] = useState<string | null>(
    null,
  );
  const [selectedOptionId, setSelectedOptionId] = useState<string>('');
  const [sliderValue, setSliderValue] = useState<number>(50);
  const [approving, setApproving] = useState<boolean>(false);
  const [imChannel, setImChannel] = useState<'feishu' | 'wecom'>('feishu');
  const [approvalChannel, setApprovalChannel] = useState<
    'web' | 'feishu' | 'wecom'
  >('web');

  // Create simulation modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm] = Form.useForm();

  const loadDecisions = useCallback(
    async (roleFilter: string, preferSelectId?: string) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetchDecisions(
          roleFilter === 'all' ? undefined : roleFilter,
        );
        const sorted = [...(res.data || [])].sort(
          (a, b) =>
            (Number(b.riskExposureCny) || 0) - (Number(a.riskExposureCny) || 0),
        );
        setDecisions(sorted);
        setTotalSavedCny(Number(res.meta?.totalSavedCny) || 0);

        setSelectedDecisionId((prevId) => {
          const targetId = preferSelectId || prevId;
          if (targetId && sorted.some((d) => d.id === targetId)) {
            return targetId;
          }
          return sorted[0]?.id || null;
        });
      } catch (err: any) {
        setLoadError(err?.message || '无法从后端获取决策简报流');
        setDecisions([]);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    loadDecisions(employeeFilter);
  }, [employeeFilter, loadDecisions]);

  // Listen for global ABAC persona switches from PlatformLayout
  useEffect(() => {
    const handlePersonaChange = (e: Event) => {
      const custom = e as CustomEvent<{ persona?: PersonaRole }>;
      setActivePersonaState(custom?.detail?.persona || getActivePersona());
      loadDecisions(employeeFilter);
    };
    window.addEventListener(PERSONA_CHANGE_EVENT, handlePersonaChange);
    return () =>
      window.removeEventListener(PERSONA_CHANGE_EVENT, handlePersonaChange);
  }, [employeeFilter, loadDecisions]);

  const selectedDecision = useMemo(() => {
    if (!selectedDecisionId) return decisions[0] || null;
    return decisions.find((d) => d.id === selectedDecisionId) || decisions[0] || null;
  }, [decisions, selectedDecisionId]);

  // Sync default option & slider when active decision changes
  useEffect(() => {
    if (!selectedDecision) {
      setSelectedOptionId('');
      return;
    }
    const preferredOption =
      selectedDecision.approvalReceipt?.selectedOptionId ||
      selectedDecision.selectedOptionId ||
      selectedDecision.options?.find((o) => o.recommended)?.id ||
      selectedDecision.options?.[0]?.id ||
      '';
    setSelectedOptionId(preferredOption);

    const defaultSlider =
      selectedDecision.approvalReceipt?.sliderValue ??
      selectedDecision.sliderConfig?.defaultValue ??
      50;
    setSliderValue(Number(defaultSlider));
  }, [selectedDecision]);

  const selectedOption = useMemo<DecisionOption | null>(() => {
    if (!selectedDecision?.options?.length) return null;
    return (
      selectedDecision.options.find((o) => o.id === selectedOptionId) ||
      selectedDecision.options[0]
    );
  }, [selectedDecision, selectedOptionId]);

  const handleCreateDecision = async (values: {
    employeeRole: string;
    scenarioPrompt: string;
  }) => {
    setCreating(true);
    try {
      const res = await createDecision({
        employeeRole: values.employeeRole,
        scenarioPrompt: values.scenarioPrompt.trim(),
      });
      const createdId = res?.data?.id;
      message.success('AI 决策推演已完成并写入简报流');
      setIsCreateModalOpen(false);
      createForm.resetFields();
      await loadDecisions(employeeFilter, createdId);
    } catch (err: any) {
      message.error(err?.message || '发起 AI 决策推演失败');
    } finally {
      setCreating(false);
    }
  };

  const handleApprove = async (channel: 'web' | 'feishu' | 'wecom') => {
    if (!selectedDecision || !selectedOption) {
      message.warning('请先选择一个执行方案');
      return;
    }
    setApproving(true);
    try {
      const res = await approveDecision(selectedDecision.id, {
        selectedOptionId: selectedOption.id,
        sliderValue,
        channel,
      });
      const receipt = res.data;

      setDecisions((prev) =>
        prev.map((item) => {
          if (item.id !== selectedDecision.id) return item;
          if (receipt.decision) return receipt.decision;
          return {
            ...item,
            status: receipt.status || 'approved',
            selectedOptionId: selectedOption.id,
            provenanceHash: receipt.provenanceHash,
            outboxId: receipt.outboxId,
            approvalReceipt: {
              provenanceHash: receipt.provenanceHash,
              outboxId: receipt.outboxId,
              outboxStatus: receipt.outboxStatus,
              approvedAt: receipt.approvedAt || new Date().toISOString(),
              channel: receipt.channel || channel,
              selectedOptionId: selectedOption.id,
              sliderValue,
            },
          };
        }),
      );

      message.success(
        `已签发执行凭证 (${channel.toUpperCase()}) · Hash: ${
          receipt.provenanceHash ? `${receipt.provenanceHash.slice(0, 14)}...` : '已生成'
        }`,
      );
      loadDecisions(employeeFilter, selectedDecision.id);
    } catch (err: any) {
      message.error(err?.message || '批准与凭证签发失败');
    } finally {
      setApproving(false);
    }
  };

  const handleCopyText = (text: string, label: string) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    message.success(`已复制 ${label}`);
  };

  // Extract real receipt & ABAC fields from selectedDecision
  const activeProvenanceHash =
    selectedDecision?.approvalReceipt?.provenanceHash ||
    selectedDecision?.provenanceHash ||
    '';
  const activeOutboxId =
    selectedDecision?.approvalReceipt?.outboxId ||
    selectedDecision?.outboxId ||
    '';
  const activeOutboxStatus =
    selectedDecision?.approvalReceipt?.outboxStatus ||
    (activeOutboxId ? 'DISPATCHED' : '');
  const isApproved =
    selectedDecision?.status === 'approved' || Boolean(activeProvenanceHash);

  const sliderMin = selectedDecision?.sliderConfig?.min ?? 0;
  const sliderMax = selectedDecision?.sliderConfig?.max ?? 100;
  const sliderStep = selectedDecision?.sliderConfig?.step ?? 1;
  const sliderUnit = selectedDecision?.sliderConfig?.unit ?? '%';
  const sliderLabel =
    selectedDecision?.sliderConfig?.label || '人机协同参数微调';
  const sliderDefault = selectedDecision?.sliderConfig?.defaultValue ?? 50;

  // Normalized multiplier around 1.0 when slider is at defaultValue
  const sliderMultiplier = useMemo(() => {
    const span = Math.max(1, sliderMax - sliderMin);
    return Number((1 + ((sliderValue - sliderDefault) / span) * 0.6).toFixed(3));
  }, [sliderValue, sliderDefault, sliderMin, sliderMax]);

  const baseOptionProfit =
    selectedOption?.netProfitDeltaCny ?? selectedOption?.expectedMarginPreserved;
  const projectedOptionProfit =
    typeof baseOptionProfit === 'number'
      ? Math.round(baseOptionProfit * sliderMultiplier)
      : undefined;

  // Guardrail summary for the horizontal escrow track
  const guardrailSummary = useMemo(() => {
    const tiers = selectedDecision?.guardrails?.tiers || [];
    if (!tiers.length) {
      return {
        label: '待服务端校验',
        color: 'default' as const,
        hasBlock: false,
      };
    }
    const hasBlock = tiers.some((t) => {
      const s = (t.status || '').toLowerCase();
      return s === 'block' || s === 'blocked' || s === 'deny' || s === 'denied';
    });
    const hasWarn = tiers.some((t) => {
      const s = (t.status || '').toLowerCase();
      return s === 'warn' || s === 'warning';
    });
    if (hasBlock) {
      return { label: '触发护栏拦截', color: 'error' as const, hasBlock: true };
    }
    if (hasWarn) {
      return {
        label: `${tiers.length} 级校验 · 含预警`,
        color: 'warning' as const,
        hasBlock: false,
      };
    }
    return {
      label: `${tiers.length} 级护栏全部通过`,
      color: 'success' as const,
      hasBlock: false,
    };
  }, [selectedDecision]);

  const personaBadge = PERSONA_LABELS[activePersona];

  return (
    <div
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        minHeight: 0,
      }}
    >
      {/* ─── 1. Compact 40px Context Bar ──────────────────────────────────── */}
      <div
        style={{
          height: 40,
          minHeight: 40,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 12px',
          borderRadius: 8,
          background: tokens.surface,
          border: `1px solid ${tokens.border}`,
          gap: 12,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            minWidth: 0,
          }}
        >
          <span
            style={{
              fontSize: 14,
              fontWeight: 700,
              color: tokens.textPrimary,
              letterSpacing: '-0.02em',
              whiteSpace: 'nowrap',
            }}
          >
            ⚡ 决策简报流
          </span>
          <Tag
            color={personaBadge.color}
            icon={<SafetyCertificateOutlined />}
            style={{ margin: 0, fontSize: 11, lineHeight: '20px' }}
          >
            当前 ABAC 视角: {personaBadge.label}
          </Tag>
          <span
            style={{
              fontSize: 11.5,
              color: '#10b981',
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
            }}
          >
            累计挽回 ¥{totalSavedCny.toLocaleString()}
          </span>
        </div>

        <Space size={8} style={{ flexShrink: 0 }}>
          <Button
            size="small"
            icon={<ReloadOutlined spin={loading} />}
            onClick={() => loadDecisions(employeeFilter)}
            disabled={loading}
          >
            刷新简报
          </Button>
          <Button
            size="small"
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setIsCreateModalOpen(true)}
          >
            发起 AI 决策推演
          </Button>
        </Space>
      </div>

      {loadError && (
        <Alert
          type="error"
          showIcon
          style={{ flexShrink: 0 }}
          message="决策简报流加载失败"
          description={loadError}
          action={
            <Button
              size="small"
              onClick={() => loadDecisions(employeeFilter)}
            >
              重试
            </Button>
          }
        />
      )}

      {/* ─── 2. Full-Viewport Split Workspace ─────────────────────────────── */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          gap: 12,
        }}
      >
        {/* Left Decision Queue (Collapsible, 280px expanded / 44px collapsed) */}
        {queueCollapsed ? (
          <div
            style={{
              width: 44,
              flexShrink: 0,
              background: tokens.surface,
              border: `1px solid ${tokens.border}`,
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '10px 0',
              gap: 12,
            }}
          >
            <Tooltip title="展开决策队列" placement="right">
              <Button
                type="text"
                size="small"
                icon={<MenuUnfoldOutlined />}
                onClick={() => setQueueCollapsed(false)}
              />
            </Tooltip>
            <Badge count={decisions.length} size="small" color={tokens.primary} />
            <div
              style={{
                writingMode: 'vertical-rl',
                fontSize: 11.5,
                fontWeight: 600,
                color: tokens.textSecondary,
                letterSpacing: '0.08em',
                userSelect: 'none',
              }}
            >
              决策简报队列
            </div>
          </div>
        ) : (
          <div
            style={{
              width: 280,
              flexShrink: 0,
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              background: tokens.surface,
              border: `1px solid ${tokens.border}`,
              borderRadius: 10,
              overflow: 'hidden',
            }}
          >
            {/* Queue Header + Collapse Toggle */}
            <div
              style={{
                padding: '10px 12px 8px',
                borderBottom: `1px solid ${tokens.borderSubtle}`,
                flexShrink: 0,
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
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: tokens.textPrimary,
                    }}
                  >
                    数字员工队列
                  </span>
                  <Tag style={{ margin: 0, fontSize: 10.5 }}>
                    {decisions.length} 条
                  </Tag>
                </Space>
                <Tooltip title="收起队列以最大化推演视口">
                  <Button
                    type="text"
                    size="small"
                    icon={<MenuFoldOutlined />}
                    onClick={() => setQueueCollapsed(true)}
                  />
                </Tooltip>
              </div>

              {/* Employee Filter Pills */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {EMPLOYEE_FILTERS.map((f) => {
                  const active = employeeFilter === f.key;
                  return (
                    <Tag
                      key={f.key}
                      onClick={() => setEmployeeFilter(f.key)}
                      style={{
                        margin: 0,
                        cursor: 'pointer',
                        padding: '2px 8px',
                        borderRadius: 999,
                        fontSize: 11,
                        fontWeight: active ? 600 : 500,
                        background: active
                          ? tokens.primary
                          : tokens.surfaceSecondary,
                        color: active ? '#ffffff' : tokens.textSecondary,
                        border: `1px solid ${
                          active ? tokens.primary : tokens.border
                        }`,
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {f.label}
                    </Tag>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Decision List */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                padding: '8px 10px',
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
              }}
            >
              {loading ? (
                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 32,
                  }}
                >
                  <Spin tip="拉取实时队列..." />
                </div>
              ) : decisions.length === 0 ? (
                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '24px 10px',
                    textAlign: 'center',
                  }}
                >
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={
                      <span style={{ color: tokens.textSecondary, fontSize: 12 }}>
                        暂无待处理决策简报
                      </span>
                    }
                  />
                  <Button
                    type="primary"
                    size="small"
                    icon={<ThunderboltOutlined />}
                    onClick={() => setIsCreateModalOpen(true)}
                    style={{ marginTop: 6 }}
                  >
                    发起 AI 决策推演
                  </Button>
                </div>
              ) : (
                decisions.map((item) => {
                  const isSelected = selectedDecision?.id === item.id;
                  const approved =
                    item.status === 'approved' ||
                    Boolean(
                      item.approvalReceipt?.provenanceHash ||
                        item.provenanceHash,
                    );
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedDecisionId(item.id)}
                      style={{
                        padding: '9px 10px',
                        borderRadius: 8,
                        cursor: 'pointer',
                        background: isSelected
                          ? isDark
                            ? 'rgba(59, 130, 246, 0.14)'
                            : '#eff6ff'
                          : tokens.surfaceSecondary,
                        border: `1px solid ${
                          isSelected ? tokens.primary : tokens.border
                        }`,
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 4,
                          marginBottom: 4,
                        }}
                      >
                        <Space size={4}>
                          <Tag
                            color={getSeverityColor(item.severity)}
                            style={{ margin: 0, fontSize: 10, lineHeight: '16px' }}
                          >
                            {item.severity || 'ALERT'}
                          </Tag>
                          <Tag
                            color={approved ? 'success' : 'processing'}
                            style={{ margin: 0, fontSize: 10, lineHeight: '16px' }}
                          >
                            {approved ? '已签发' : '待批准'}
                          </Tag>
                        </Space>
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: 700,
                            color: '#ef4444',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          ¥{(Number(item.riskExposureCny) || 0).toLocaleString()}
                        </Text>
                      </div>

                      <div
                        style={{
                          fontSize: 12.5,
                          fontWeight: 600,
                          color: tokens.textPrimary,
                          marginBottom: 4,
                          lineHeight: 1.35,
                        }}
                      >
                        {item.title}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: 10.5,
                          color: tokens.textSecondary,
                        }}
                      >
                        <span>
                          <RobotOutlined style={{ marginRight: 4 }} />
                          {item.employeeName || item.employeeRole || 'AI 参谋'}
                        </span>
                        {typeof item.confidence === 'number' && (
                          <span>
                            置信度{' '}
                            {item.confidence <= 1
                              ? `${(item.confidence * 100).toFixed(0)}%`
                              : `${item.confidence}%`}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Bottom Summary: meta.totalSavedCny */}
            <div
              style={{
                padding: '8px 12px',
                borderTop: `1px solid ${
                  isDark ? 'rgba(16, 185, 129, 0.25)' : '#bbf7d0'
                }`,
                background: isDark ? 'rgba(16, 185, 129, 0.08)' : '#f0fdf4',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  fontSize: 11.5,
                  fontWeight: 500,
                  color: tokens.textSecondary,
                }}
              >
                累计挽回损益
              </span>
              <span
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: '#10b981',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                ¥{totalSavedCny.toLocaleString()}
              </span>
            </div>
          </div>
        )}

        {/* Right Cause-and-Effect Cockpit */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {!selectedDecision ? (
            <div
              style={{
                flex: 1,
                background: tokens.surface,
                border: `1px solid ${tokens.border}`,
                borderRadius: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Empty
                description={
                  <div style={{ color: tokens.textSecondary }}>
                    <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
                      尚未选择决策简报
                    </div>
                    <div style={{ fontSize: 12.5 }}>
                      请从左侧队列选择一条实时简报，或点击下方按钮向后端引擎发起 AI 决策推演。
                    </div>
                  </div>
                }
              >
                <Button
                  type="primary"
                  icon={<ThunderboltOutlined />}
                  onClick={() => setIsCreateModalOpen(true)}
                >
                  发起 AI 决策推演
                </Button>
              </Empty>
            </div>
          ) : (
            <div
              style={{
                flex: 1,
                minHeight: 0,
                display: 'grid',
                gridTemplateColumns: 'minmax(330px, 43%) minmax(0, 1fr)',
                gap: 12,
              }}
            >
              {/* ─── Left Sub-column: Intervention, Parameters & Guardrails ─── */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  minHeight: 0,
                  overflowY: 'auto',
                  paddingRight: 2,
                }}
              >
                {/* Executive Summary Card */}
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: tokens.surface,
                    border: `1px solid ${tokens.border}`,
                    flexShrink: 0,
                  }}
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
                    <Space size={5} wrap>
                      <Tag
                        color={getSeverityColor(selectedDecision.severity)}
                        style={{ margin: 0, fontSize: 10.5 }}
                      >
                        {selectedDecision.severity || 'DECISION'}
                      </Tag>
                      <Tag
                        color="blue"
                        icon={<RobotOutlined />}
                        style={{ margin: 0, fontSize: 10.5 }}
                      >
                        {selectedDecision.employeeName ||
                          selectedDecision.employeeRole}
                      </Tag>
                      <Tag
                        color={isApproved ? 'success' : 'gold'}
                        style={{ margin: 0, fontSize: 10.5 }}
                      >
                        {isApproved ? '已批准执行' : '待拍板'}
                      </Tag>
                    </Space>

                    <div
                      style={{
                        textAlign: 'right',
                        flexShrink: 0,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 10,
                          color: tokens.textSecondary,
                          lineHeight: 1.1,
                        }}
                      >
                        风险敞口
                      </div>
                      <div
                        style={{
                          fontSize: 15,
                          fontWeight: 700,
                          color: '#ef4444',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        ¥
                        {(
                          Number(selectedDecision.riskExposureCny) || 0
                        ).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      fontSize: 14.5,
                      fontWeight: 700,
                      color: tokens.textPrimary,
                      lineHeight: 1.35,
                      marginBottom: selectedDecision.summary ? 6 : 0,
                    }}
                  >
                    {selectedDecision.title}
                  </div>

                  {selectedDecision.summary && (
                    <Paragraph
                      style={{
                        margin: 0,
                        fontSize: 12,
                        color: tokens.textSecondary,
                        lineHeight: 1.5,
                      }}
                    >
                      {selectedDecision.summary}
                    </Paragraph>
                  )}
                </div>

                {/* Interactive Slider & Live Impact Card */}
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: 10,
                    background: tokens.surface,
                    border: `1px solid ${tokens.border}`,
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 4,
                    }}
                  >
                    <Space size={6}>
                      <SlidersOutlined style={{ color: tokens.primary }} />
                      <span
                        style={{
                          fontSize: 12.5,
                          fontWeight: 600,
                          color: tokens.textPrimary,
                        }}
                      >
                        {sliderLabel}
                      </span>
                    </Space>
                    <Space size={6}>
                      <Tag
                        color="blue"
                        style={{ margin: 0, fontWeight: 600, fontSize: 11 }}
                      >
                        {sliderValue}
                        {sliderUnit}
                      </Tag>
                      <Tag style={{ margin: 0, fontSize: 11 }}>
                        系数 {sliderMultiplier.toFixed(2)}x
                      </Tag>
                    </Space>
                  </div>

                  <Slider
                    min={sliderMin}
                    max={sliderMax}
                    step={sliderStep}
                    value={sliderValue}
                    disabled={isApproved}
                    onChange={(val) => setSliderValue(Number(val))}
                    style={{ margin: '6px 0 8px' }}
                  />

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '6px 10px',
                      borderRadius: 6,
                      background: tokens.surfaceSecondary,
                      border: `1px solid ${tokens.borderSubtle}`,
                      fontSize: 11.5,
                    }}
                  >
                    <span style={{ color: tokens.textSecondary }}>
                      实时推演净损益 ({selectedOption?.title || '未选方案'})
                    </span>
                    <span
                      style={{
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                        color:
                          (projectedOptionProfit ?? 0) >= 0
                            ? '#10b981'
                            : '#ef4444',
                      }}
                    >
                      {formatCurrencyCny(projectedOptionProfit)}
                    </span>
                  </div>
                </div>

                {/* 5-Tier Guardrail & ABAC Inspection Card */}
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: tokens.surface,
                    border: `1px solid ${tokens.border}`,
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 8,
                    }}
                  >
                    <Space size={6}>
                      <SafetyCertificateOutlined
                        style={{ color: tokens.primary }}
                      />
                      <span
                        style={{
                          fontSize: 12.5,
                          fontWeight: 700,
                          color: tokens.textPrimary,
                        }}
                      >
                        5 级风控护栏与 ABAC 脱敏透视
                      </span>
                    </Space>
                    <Tag color={guardrailSummary.color} style={{ margin: 0, fontSize: 10.5 }}>
                      {guardrailSummary.label}
                    </Tag>
                  </div>

                  {/* ABAC Real-time Masking Banner */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 7,
                      background: tokens.surfaceSecondary,
                      border: `1px solid ${tokens.borderSubtle}`,
                      marginBottom: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {selectedDecision.guardrails?.costFloorMasked ? (
                        <LockOutlined
                          style={{ fontSize: 15, color: '#8b5cf6' }}
                        />
                      ) : (
                        <EyeOutlined
                          style={{ fontSize: 15, color: '#10b981' }}
                        />
                      )}
                      <div>
                        <div
                          style={{
                            fontSize: 11.5,
                            fontWeight: 600,
                            color: tokens.textPrimary,
                          }}
                        >
                          成本底线 (costFloor) · ABAC 校验
                        </div>
                        <div
                          style={{
                            fontSize: 10.5,
                            color: tokens.textSecondary,
                          }}
                        >
                          身份:{' '}
                          <strong>
                            {selectedDecision.guardrails?.persona ||
                              activePersona}
                          </strong>
                          {selectedDecision.guardrails?.abacPolicy
                            ? ` · ${selectedDecision.guardrails.abacPolicy}`
                            : ''}
                        </div>
                      </div>
                    </div>

                    <Tag
                      color={
                        selectedDecision.guardrails?.costFloorMasked
                          ? 'purple'
                          : 'green'
                      }
                      style={{
                        margin: 0,
                        fontSize: 11.5,
                        fontWeight: 700,
                        padding: '2px 8px',
                        fontFamily: 'monospace',
                      }}
                    >
                      {selectedDecision.guardrails?.costFloor !== undefined &&
                      selectedDecision.guardrails?.costFloor !== null
                        ? String(selectedDecision.guardrails.costFloor)
                        : '未返回 costFloor'}
                    </Tag>
                  </div>

                  {/* 5-Tier Guardrails List */}
                  {selectedDecision.guardrails?.tiers &&
                  selectedDecision.guardrails.tiers.length > 0 ? (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      {selectedDecision.guardrails.tiers.map((tier, idx) => {
                        const badge = getGuardrailStatusBadge(tier.status);
                        return (
                          <div
                            key={`${tier.tier}-${idx}`}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 8,
                              padding: '6px 10px',
                              borderRadius: 6,
                              background: tokens.surfaceSecondary,
                              border: `1px solid ${tokens.borderSubtle}`,
                            }}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 6,
                                  flexWrap: 'wrap',
                                }}
                              >
                                <Tag style={{ margin: 0, fontSize: 10 }}>
                                  L{tier.tier}
                                </Tag>
                                <span
                                  style={{
                                    fontSize: 12,
                                    fontWeight: 600,
                                    color: tokens.textPrimary,
                                  }}
                                >
                                  {tier.name}
                                </span>
                                {tier.ruleCode && (
                                  <Text code style={{ fontSize: 10 }}>
                                    {tier.ruleCode}
                                  </Text>
                                )}
                              </div>
                              <div
                                style={{
                                  fontSize: 11,
                                  color: tokens.textSecondary,
                                  marginTop: 2,
                                }}
                              >
                                {tier.detail}
                              </div>
                            </div>
                            <Tag
                              color={badge.color}
                              style={{ margin: 0, flexShrink: 0, fontSize: 10.5 }}
                            >
                              {badge.text}
                            </Tag>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description="服务端暂未返回 5 级护栏明细"
                    />
                  )}
                </div>

                {/* IM Channel Card Previews & Reasoning Trace Tabs */}
                <div
                  style={{
                    padding: '8px 14px 12px',
                    borderRadius: 10,
                    background: tokens.surface,
                    border: `1px solid ${tokens.border}`,
                    flexShrink: 0,
                  }}
                >
                  <Tabs
                    size="small"
                    defaultActiveKey="im-preview"
                    items={[
                      {
                        key: 'im-preview',
                        label: (
                          <span>
                            <MessageOutlined /> IM 卡片同步预览
                          </span>
                        ),
                        children: (
                          <div>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginBottom: 8,
                                flexWrap: 'wrap',
                                gap: 6,
                              }}
                            >
                              <Space size={6}>
                                <Button
                                  size="small"
                                  type={
                                    imChannel === 'feishu'
                                      ? 'primary'
                                      : 'default'
                                  }
                                  onClick={() => setImChannel('feishu')}
                                >
                                  飞书 (Feishu)
                                </Button>
                                <Button
                                  size="small"
                                  type={
                                    imChannel === 'wecom'
                                      ? 'primary'
                                      : 'default'
                                  }
                                  onClick={() => setImChannel('wecom')}
                                >
                                  企微 (WeCom)
                                </Button>
                              </Space>
                              <Text
                                style={{
                                  fontSize: 11,
                                  color: tokens.textSecondary,
                                }}
                              >
                                {activePersona.toUpperCase()} 脱敏视图
                              </Text>
                            </div>

                            {(() => {
                              const backendPreview =
                                imChannel === 'feishu'
                                  ? selectedDecision.channelPreviews?.feishu
                                  : selectedDecision.channelPreviews?.wecom;
                              const previewTitle =
                                backendPreview?.title ||
                                `[OpenARP 决策审批] ${selectedDecision.title}`;
                              const previewSummary =
                                backendPreview?.summary ||
                                selectedDecision.summary;
                              const previewFields = backendPreview?.fields || [
                                {
                                  label: '数字员工',
                                  value:
                                    selectedDecision.employeeName ||
                                    selectedDecision.employeeRole,
                                },
                                {
                                  label: '风险敞口',
                                  value: `¥${(
                                    Number(selectedDecision.riskExposureCny) || 0
                                  ).toLocaleString()}`,
                                },
                                {
                                  label: '拟执行方案',
                                  value: selectedOption?.title || '--',
                                },
                                {
                                  label: '微调参数',
                                  value: `${sliderValue}${sliderUnit}`,
                                },
                                {
                                  label: '成本底线 (ABAC)',
                                  value:
                                    selectedDecision.guardrails?.costFloor !==
                                      undefined &&
                                    selectedDecision.guardrails?.costFloor !==
                                      null
                                      ? String(
                                          selectedDecision.guardrails.costFloor,
                                        )
                                      : '--',
                                },
                              ];

                              return (
                                <div
                                  style={{
                                    borderRadius: 8,
                                    overflow: 'hidden',
                                    background: tokens.surfaceSecondary,
                                    border: `1px solid ${tokens.border}`,
                                  }}
                                >
                                  <div
                                    style={{
                                      padding: '8px 12px',
                                      background:
                                        imChannel === 'feishu'
                                          ? '#2563eb'
                                          : '#059669',
                                      color: '#ffffff',
                                      fontWeight: 600,
                                      fontSize: 12,
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                    }}
                                  >
                                    <span
                                      style={{
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                      }}
                                    >
                                      {previewTitle}
                                    </span>
                                    <Tag
                                      style={{
                                        margin: 0,
                                        background: 'rgba(255,255,255,0.2)',
                                        border: 'none',
                                        color: '#ffffff',
                                        fontSize: 10,
                                        flexShrink: 0,
                                      }}
                                    >
                                      {imChannel === 'feishu'
                                        ? 'Feishu Bot'
                                        : 'WeCom Bot'}
                                    </Tag>
                                  </div>

                                  <div style={{ padding: 10 }}>
                                    {previewSummary && (
                                      <div
                                        style={{
                                          fontSize: 11.5,
                                          color: tokens.textSecondary,
                                          marginBottom: 8,
                                          lineHeight: 1.45,
                                        }}
                                      >
                                        {previewSummary}
                                      </div>
                                    )}

                                    <Row
                                      gutter={[6, 6]}
                                      style={{ marginBottom: 8 }}
                                    >
                                      {previewFields.map((f, idx) => (
                                        <Col span={12} key={idx}>
                                          <div
                                            style={{
                                              padding: '5px 7px',
                                              borderRadius: 5,
                                              background: tokens.surface,
                                              border: `1px solid ${tokens.borderSubtle}`,
                                            }}
                                          >
                                            <div
                                              style={{
                                                fontSize: 10,
                                                color: tokens.textSecondary,
                                              }}
                                            >
                                              {f.label}
                                            </div>
                                            <div
                                              style={{
                                                fontSize: 11.5,
                                                fontWeight: 600,
                                                color: tokens.textPrimary,
                                              }}
                                            >
                                              {f.value}
                                            </div>
                                          </div>
                                        </Col>
                                      ))}
                                    </Row>

                                    <div
                                      style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        gap: 8,
                                        borderTop: `1px solid ${tokens.borderSubtle}`,
                                        paddingTop: 8,
                                      }}
                                    >
                                      <span
                                        style={{
                                          fontSize: 10.5,
                                          color: tokens.textSecondary,
                                        }}
                                      >
                                        {isApproved
                                          ? '已在端内完成回执同步'
                                          : '支持 IM 端直接回调批准'}
                                      </span>
                                      <Button
                                        type="primary"
                                        size="small"
                                        icon={<SendOutlined />}
                                        loading={approving}
                                        disabled={isApproved || !selectedOption}
                                        onClick={() => handleApprove(imChannel)}
                                      >
                                        {isApproved
                                          ? '已批准'
                                          : imChannel === 'feishu'
                                            ? '飞书端批准'
                                            : '企微端批准'}
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        ),
                      },
                      {
                        key: 'reasoning-trace',
                        label: (
                          <span>
                            <BranchesOutlined /> AI 推理链路 (
                            {selectedDecision.reasoningTrace?.length || 0})
                          </span>
                        ),
                        children:
                          selectedDecision.reasoningTrace &&
                          selectedDecision.reasoningTrace.length > 0 ? (
                            <div
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 6,
                              }}
                            >
                              {selectedDecision.reasoningTrace.map(
                                (step, idx) => (
                                  <div
                                    key={`${step.phaseName}-${idx}`}
                                    style={{
                                      padding: '7px 10px',
                                      borderRadius: 6,
                                      background: tokens.surfaceSecondary,
                                      border: `1px solid ${tokens.borderSubtle}`,
                                    }}
                                  >
                                    <div
                                      style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        marginBottom: 2,
                                      }}
                                    >
                                      <span
                                        style={{
                                          fontSize: 11.5,
                                          fontWeight: 600,
                                          color: tokens.textPrimary,
                                        }}
                                      >
                                        {idx + 1}. {step.phaseName}
                                      </span>
                                      {step.status && (
                                        <Tag
                                          color="blue"
                                          style={{ margin: 0, fontSize: 10 }}
                                        >
                                          {step.status}
                                        </Tag>
                                      )}
                                    </div>
                                    <div
                                      style={{
                                        fontSize: 11,
                                        color: tokens.textSecondary,
                                        lineHeight: 1.45,
                                      }}
                                    >
                                      {step.detail}
                                    </div>
                                  </div>
                                ),
                              )}
                            </div>
                          ) : (
                            <Empty
                              image={Empty.PRESENTED_IMAGE_SIMPLE}
                              description="服务端暂未返回推理链路明细"
                            />
                          ),
                      },
                    ]}
                  />
                </div>
              </div>

              {/* ─── Right Sub-column: Simulation & Horizontal Approval Track ─── */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  minHeight: 0,
                }}
              >
                {/* Top: Multi-Path P&L Simulation + 3-Option Selectable Cards */}
                <div
                  style={{
                    flex: 1,
                    minHeight: 0,
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    padding: 14,
                    borderRadius: 10,
                    background: tokens.surface,
                    border: `1px solid ${tokens.border}`,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        color: tokens.textPrimary,
                      }}
                    >
                      多路径损益仿真 (Multi-Path P&L Simulation)
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        color: tokens.textSecondary,
                      }}
                    >
                      点击曲线或下方卡片切换执行路径 · 联动参数系数{' '}
                      {sliderMultiplier.toFixed(2)}x
                    </span>
                  </div>

                  {/* MultiPathPnlChart */}
                  <div
                    style={{
                      borderRadius: 8,
                      padding: 10,
                      background: tokens.surfaceSecondary,
                      border: `1px solid ${tokens.borderSubtle}`,
                      flexShrink: 0,
                    }}
                  >
                    <MultiPathPnlChart
                      options={selectedDecision.options || []}
                      selectedOptionId={selectedOption?.id || ''}
                      onSelectOption={(optId: string) => {
                        if (!isApproved) setSelectedOptionId(optId);
                      }}
                      riskExposureCny={
                        Number(selectedDecision.riskExposureCny) || 0
                      }
                      sliderMultiplier={sliderMultiplier}
                    />
                  </div>

                  {/* 3-Option Selectable Cards */}
                  {!selectedDecision.options ||
                  selectedDecision.options.length === 0 ? (
                    <Alert
                      type="info"
                      showIcon
                      message="后端暂未返回候选执行方案"
                    />
                  ) : (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns:
                          'repeat(auto-fit, minmax(175px, 1fr))',
                        gap: 10,
                        flexShrink: 0,
                      }}
                    >
                      {selectedDecision.options.map((opt) => {
                        const active = selectedOption?.id === opt.id;
                        const baseDelta =
                          opt.netProfitDeltaCny ?? opt.expectedMarginPreserved;
                        const liveDelta =
                          typeof baseDelta === 'number'
                            ? Math.round(baseDelta * sliderMultiplier)
                            : undefined;

                        return (
                          <div
                            key={opt.id}
                            onClick={() =>
                              !isApproved && setSelectedOptionId(opt.id)
                            }
                            style={{
                              padding: 12,
                              borderRadius: 8,
                              cursor: isApproved ? 'default' : 'pointer',
                              background: active
                                ? isDark
                                  ? 'rgba(59, 130, 246, 0.14)'
                                  : '#eff6ff'
                                : tokens.surfaceSecondary,
                              border: `1.5px solid ${
                                active ? tokens.primary : tokens.border
                              }`,
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              transition: 'all 0.15s ease',
                            }}
                          >
                            <div>
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: 6,
                                  marginBottom: 4,
                                }}
                              >
                                <span
                                  style={{
                                    fontSize: 13,
                                    fontWeight: 700,
                                    color: tokens.textPrimary,
                                  }}
                                >
                                  {opt.title}
                                </span>
                                {opt.recommended && (
                                  <Tag
                                    color="blue"
                                    style={{ margin: 0, fontSize: 10 }}
                                  >
                                    AI 推荐
                                  </Tag>
                                )}
                              </div>

                              {(opt.subtitle || opt.description) && (
                                <div
                                  style={{
                                    fontSize: 11.5,
                                    color: tokens.textSecondary,
                                    marginBottom: 8,
                                    lineHeight: 1.4,
                                  }}
                                >
                                  {opt.subtitle || opt.description}
                                </div>
                              )}
                            </div>

                            <div
                              style={{
                                borderTop: `1px solid ${tokens.borderSubtle}`,
                                paddingTop: 7,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 3,
                                fontSize: 11,
                              }}
                            >
                              {typeof liveDelta === 'number' && (
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                  }}
                                >
                                  <span style={{ color: tokens.textSecondary }}>
                                    净损益影响
                                  </span>
                                  <span
                                    style={{
                                      fontWeight: 700,
                                      color:
                                        liveDelta >= 0 ? '#10b981' : '#ef4444',
                                      fontVariantNumeric: 'tabular-nums',
                                    }}
                                  >
                                    {formatCurrencyCny(liveDelta)}
                                  </span>
                                </div>
                              )}

                              {typeof opt.marginDeltaPct === 'number' && (
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                  }}
                                >
                                  <span style={{ color: tokens.textSecondary }}>
                                    毛利率变动
                                  </span>
                                  <span
                                    style={{
                                      fontWeight: 600,
                                      color:
                                        opt.marginDeltaPct >= 0
                                          ? '#10b981'
                                          : '#f59e0b',
                                    }}
                                  >
                                    {opt.marginDeltaPct > 0 ? '+' : ''}
                                    {opt.marginDeltaPct}%
                                  </span>
                                </div>
                              )}

                              {opt.slaImpact && (
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                  }}
                                >
                                  <span style={{ color: tokens.textSecondary }}>
                                    交付 SLA
                                  </span>
                                  <span style={{ color: tokens.textPrimary }}>
                                    {opt.slaImpact}
                                  </span>
                                </div>
                              )}

                              {opt.riskLevel && (
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                  }}
                                >
                                  <span style={{ color: tokens.textSecondary }}>
                                    风险等级
                                  </span>
                                  <Tag
                                    color={
                                      opt.riskLevel === 'low'
                                        ? 'green'
                                        : opt.riskLevel === 'high'
                                          ? 'red'
                                          : 'orange'
                                    }
                                    style={{ margin: 0, fontSize: 10 }}
                                  >
                                    {opt.riskLevel}
                                  </Tag>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Bottom: Horizontal Approval & Escrow Track */}
                <div
                  style={{
                    flexShrink: 0,
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: isApproved
                      ? isDark
                        ? 'rgba(16, 185, 129, 0.08)'
                        : '#f0fdf4'
                      : tokens.surface,
                    border: `1px solid ${
                      isApproved
                        ? isDark
                          ? 'rgba(16, 185, 129, 0.35)'
                          : '#86efac'
                        : tokens.border
                    }`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  {/* 4-Step Horizontal Progression */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                      gap: 8,
                    }}
                  >
                    {[
                      {
                        step: '01',
                        title: 'AI 感知推演',
                        desc:
                          selectedDecision.employeeName ||
                          selectedDecision.employeeRole,
                        done: true,
                      },
                      {
                        step: '02',
                        title: '5 级护栏与 ABAC',
                        desc: guardrailSummary.label,
                        done: !guardrailSummary.hasBlock,
                      },
                      {
                        step: '03',
                        title: '方案与参数锁定',
                        desc: `${selectedOption?.title || '未选'} · ${sliderValue}${sliderUnit}`,
                        done: Boolean(selectedOption),
                      },
                      {
                        step: '04',
                        title: 'RFC 8785 存证托管',
                        desc: isApproved ? '已签发凭证' : '等待拍板签发',
                        done: isApproved,
                      },
                    ].map((node) => (
                      <div
                        key={node.step}
                        style={{
                          padding: '6px 9px',
                          borderRadius: 7,
                          background: tokens.surfaceSecondary,
                          border: `1px solid ${
                            node.done
                              ? isDark
                                ? 'rgba(16, 185, 129, 0.35)'
                                : '#bbf7d0'
                              : tokens.borderSubtle
                          }`,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            fontSize: 10.5,
                            fontWeight: 700,
                            color: node.done
                              ? '#10b981'
                              : tokens.textSecondary,
                            marginBottom: 2,
                          }}
                        >
                          <span>
                            {node.step} · {node.title}
                          </span>
                          {node.done ? (
                            <CheckCircleOutlined />
                          ) : (
                            <ClockCircleOutlined />
                          )}
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            color: tokens.textPrimary,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {node.desc}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Receipt Badges (when approved) + Bottom-Right Primary CTA & Channel Selector */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: 8,
                        minWidth: 0,
                        flex: 1,
                      }}
                    >
                      {activeProvenanceHash ? (
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '3px 8px',
                            borderRadius: 6,
                            background: tokens.surfaceSecondary,
                            border: `1px solid ${tokens.border}`,
                            fontSize: 11,
                          }}
                        >
                          <SafetyCertificateOutlined
                            style={{ color: '#10b981' }}
                          />
                          <span style={{ color: tokens.textSecondary }}>
                            RFC 8785:
                          </span>
                          <Text
                            code
                            style={{
                              margin: 0,
                              fontSize: 10.5,
                              maxWidth: 180,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {activeProvenanceHash}
                          </Text>
                          <Tooltip title="复制 Provenance Hash">
                            <CopyOutlined
                              style={{
                                cursor: 'pointer',
                                color: tokens.primary,
                              }}
                              onClick={() =>
                                handleCopyText(
                                  activeProvenanceHash,
                                  'Provenance Hash',
                                )
                              }
                            />
                          </Tooltip>
                        </div>
                      ) : (
                        <div
                          style={{
                            fontSize: 11.5,
                            color: tokens.textSecondary,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <AuditOutlined style={{ color: tokens.primary }} />
                          <span>
                            批准后由后端生成 RFC 8785 Canonical SHA-256 存证并投递 Outbox
                          </span>
                        </div>
                      )}

                      {activeOutboxId && (
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '3px 8px',
                            borderRadius: 6,
                            background: tokens.surfaceSecondary,
                            border: `1px solid ${tokens.border}`,
                            fontSize: 11,
                          }}
                        >
                          <CloudSyncOutlined style={{ color: tokens.primary }} />
                          <span style={{ color: tokens.textSecondary }}>
                            Outbox:
                          </span>
                          <Text code style={{ margin: 0, fontSize: 10.5 }}>
                            {activeOutboxId}
                          </Text>
                          <Badge
                            status="success"
                            text={
                              <span
                                style={{
                                  fontSize: 10.5,
                                  color: '#10b981',
                                  fontWeight: 600,
                                }}
                              >
                                {activeOutboxStatus || 'READY'}
                              </span>
                            }
                          />
                        </div>
                      )}
                    </div>

                    {/* Channel Selector + Primary CTA */}
                    <Space size={8} style={{ flexShrink: 0 }}>
                      <Select
                        size="middle"
                        value={approvalChannel}
                        disabled={isApproved || approving}
                        onChange={(val) => setApprovalChannel(val)}
                        style={{ width: 132 }}
                        options={[
                          { value: 'web', label: 'Web 控制台' },
                          { value: 'feishu', label: '飞书回执通道' },
                          { value: 'wecom', label: '企微回执通道' },
                        ]}
                      />
                      <Button
                        type="primary"
                        size="middle"
                        icon={
                          isApproved ? (
                            <CheckCircleOutlined />
                          ) : (
                            <ThunderboltOutlined />
                          )
                        }
                        loading={approving}
                        disabled={isApproved || !selectedOption}
                        onClick={() => handleApprove(approvalChannel)}
                      >
                        {isApproved
                          ? '已签发执行凭证'
                          : '批准并签发执行凭证'}
                      </Button>
                    </Space>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ─── Create Real AI Decision Simulation Modal ──────────────────────── */}
      <Modal
        title={
          <Space>
            <ThunderboltOutlined style={{ color: tokens.primary }} />
            <span>发起 AI 决策推演 (POST /api/ai/decisions)</span>
          </Space>
        }
        open={isCreateModalOpen}
        onCancel={() => setIsCreateModalOpen(false)}
        onOk={() => createForm.submit()}
        confirmLoading={creating}
        okText="提交后端推演"
        cancelText="取消"
        width={560}
      >
        <Form
          form={createForm}
          layout="vertical"
          initialValues={{ employeeRole: '订单毛利风控官' }}
          onFinish={handleCreateDecision}
          style={{ marginTop: 12 }}
        >
          <Form.Item
            label="指派数字员工"
            name="employeeRole"
            rules={[{ required: true, message: '请选择数字员工角色' }]}
          >
            <Select
              options={[
                { value: '订单毛利风控官', label: '订单毛利风控官' },
                { value: 'PMC 参谋', label: 'PMC 参谋' },
                { value: 'MCP 网关管家', label: 'MCP 网关管家' },
              ]}
            />
          </Form.Item>

          <Form.Item
            label="业务异常 / 决策推演场景描述"
            name="scenarioPrompt"
            rules={[
              { required: true, message: '请输入需要 AI 推演的业务场景提示词' },
            ]}
          >
            <TextArea
              rows={4}
              placeholder="请描述当前运营异常或需要辅助决策的场景，后端 AI 引擎将实时计算 3-选-1 损益方案与 5 级护栏..."
            />
          </Form.Item>

          <Alert
            type="info"
            showIcon
            icon={<ExclamationCircleOutlined />}
            message="将真实调用后端 /api/ai/decisions 接口，并按当前 ABAC 身份头进行字段级脱敏。"
          />
        </Form>
      </Modal>
    </div>
  );
}
export default ExecutiveCockpitPage;
