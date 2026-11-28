import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Row,
  Col,
  Typography,
  Tag,
  Button,
  Space,
  Card,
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
  Divider,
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

const { Title, Text, Paragraph } = Typography;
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
      // Reload to sync server totalSavedCny and latest state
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

  const personaBadge = PERSONA_LABELS[activePersona];

  return (
    <div style={{ minHeight: '100%' }}>
      {/* ─── Top Action Stream Header ────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <Space align="center" size={10} wrap>
            <Title
              level={4}
              style={{
                margin: 0,
                fontWeight: 700,
                color: tokens.textPrimary,
                letterSpacing: '-0.02em',
              }}
            >
              ⚡ 决策简报流 (Fusion Action Stream)
            </Title>
            <Tag
              color={personaBadge.color}
              icon={<SafetyCertificateOutlined />}
              style={{ margin: 0, fontSize: 11 }}
            >
              当前 ABAC 视角: {personaBadge.label}
            </Tag>
          </Space>
          <Text
            style={{
              display: 'block',
              fontSize: 12.5,
              color: tokens.textSecondary,
              marginTop: 4,
            }}
          >
            由数字员工实时感知异常并生成 3-选-1 损益方案，经过 5 级护栏与 ABAC 脱敏校验后签发 RFC 8785 不可篡改执行凭证。
          </Text>
        </div>

        <Space size={8} wrap>
          <Button
            icon={<ReloadOutlined spin={loading} />}
            onClick={() => loadDecisions(employeeFilter)}
            disabled={loading}
          >
            刷新简报
          </Button>
          <Button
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
          style={{ marginBottom: 16 }}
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

      {/* ─── Main Split Workspace: Left Queue + Right Immersive Workbench ─── */}
      <Row gutter={[16, 16]} align="stretch">
        {/* Left Queue */}
        <Col xs={24} lg={8} xl={7}>
          <Card
            styles={{
              body: {
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                minHeight: 620,
              },
            }}
            style={{
              background: tokens.surface,
              border: `1px solid ${tokens.border}`,
              borderRadius: 10,
              height: '100%',
            }}
          >
            {/* Digital Employee Filter Pills */}
            <div style={{ marginBottom: 12 }}>
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: tokens.textSecondary,
                  marginBottom: 8,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span>数字员工筛选</span>
                <span>{decisions.length} 条简报</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {EMPLOYEE_FILTERS.map((f) => {
                  const active = employeeFilter === f.key;
                  return (
                    <Tag
                      key={f.key}
                      onClick={() => setEmployeeFilter(f.key)}
                      style={{
                        margin: 0,
                        cursor: 'pointer',
                        padding: '3px 9px',
                        borderRadius: 999,
                        fontSize: 11.5,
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

            <Divider
              style={{ margin: '8px 0 12px', borderColor: tokens.borderSubtle }}
            />

            {/* Queue List */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                paddingRight: 2,
              }}
            >
              {loading ? (
                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 40,
                  }}
                >
                  <Spin tip="正在拉取实时决策队列..." />
                </div>
              ) : decisions.length === 0 ? (
                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '32px 12px',
                    textAlign: 'center',
                  }}
                >
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={
                      <span style={{ color: tokens.textSecondary, fontSize: 12.5 }}>
                        暂无待处理的决策简报
                      </span>
                    }
                  />
                  <Button
                    type="primary"
                    icon={<ThunderboltOutlined />}
                    onClick={() => setIsCreateModalOpen(true)}
                    style={{ marginTop: 8 }}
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
                        padding: '11px 12px',
                        borderRadius: 8,
                        cursor: 'pointer',
                        background: isSelected
                          ? isDark
                            ? 'rgba(59, 130, 246, 0.12)'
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
                          gap: 6,
                          marginBottom: 6,
                        }}
                      >
                        <Space size={4} wrap>
                          <Tag
                            color={getSeverityColor(item.severity)}
                            style={{ margin: 0, fontSize: 10 }}
                          >
                            {item.severity || 'ALERT'}
                          </Tag>
                          <Tag
                            color={approved ? 'success' : 'processing'}
                            style={{ margin: 0, fontSize: 10 }}
                          >
                            {approved ? '已签发凭证' : '待批准'}
                          </Tag>
                        </Space>
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            color: '#ef4444',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          敞口 ¥
                          {(Number(item.riskExposureCny) || 0).toLocaleString()}
                        </Text>
                      </div>

                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: tokens.textPrimary,
                          marginBottom: 4,
                          lineHeight: 1.4,
                        }}
                      >
                        {item.title}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: 11,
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
                marginTop: 12,
                padding: '10px 12px',
                borderRadius: 8,
                background: isDark ? 'rgba(16, 185, 129, 0.08)' : '#f0fdf4',
                border: `1px solid ${
                  isDark ? 'rgba(16, 185, 129, 0.25)' : '#bbf7d0'
                }`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 500,
                  color: tokens.textSecondary,
                }}
              >
                累计风控挽回损益 (Total Saved)
              </span>
              <span
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  color: '#10b981',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                ¥{totalSavedCny.toLocaleString()}
              </span>
            </div>
          </Card>
        </Col>

        {/* Right Immersive Decision Workbench */}
        <Col xs={24} lg={16} xl={17}>
          {!selectedDecision ? (
            <Card
              style={{
                background: tokens.surface,
                border: `1px solid ${tokens.border}`,
                borderRadius: 10,
                minHeight: 620,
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
            </Card>
          ) : (
            <Card
              styles={{ body: { padding: 20 } }}
              style={{
                background: tokens.surface,
                border: `1px solid ${tokens.border}`,
                borderRadius: 10,
              }}
            >
              {/* Decision Brief Header */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  flexWrap: 'wrap',
                  gap: 12,
                  marginBottom: 16,
                }}
              >
                <div style={{ flex: 1, minWidth: 260 }}>
                  <Space size={6} wrap style={{ marginBottom: 6 }}>
                    <Tag color={getSeverityColor(selectedDecision.severity)}>
                      {selectedDecision.severity || 'DECISION'}
                    </Tag>
                    <Tag color="blue" icon={<RobotOutlined />}>
                      {selectedDecision.employeeName ||
                        selectedDecision.employeeRole}
                    </Tag>
                    <Tag color={isApproved ? 'success' : 'gold'}>
                      {isApproved ? '已批准执行' : '等待人类拍板'}
                    </Tag>
                  </Space>
                  <Title
                    level={4}
                    style={{
                      margin: '0 0 6px',
                      color: tokens.textPrimary,
                      fontWeight: 700,
                    }}
                  >
                    {selectedDecision.title}
                  </Title>
                  {selectedDecision.summary && (
                    <Paragraph
                      style={{
                        margin: 0,
                        fontSize: 13,
                        color: tokens.textSecondary,
                      }}
                    >
                      {selectedDecision.summary}
                    </Paragraph>
                  )}
                </div>

                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: 8,
                    background: tokens.surfaceSecondary,
                    border: `1px solid ${tokens.border}`,
                    textAlign: 'right',
                    minWidth: 160,
                  }}
                >
                  <div style={{ fontSize: 11, color: tokens.textSecondary }}>
                    当前风险敞口
                  </div>
                  <div
                    style={{
                      fontSize: 20,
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

              {/* 3-Way P&L Option Comparison Cards */}
              <div style={{ marginBottom: 16 }}>
                <div
                  style={{
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: tokens.textPrimary,
                    marginBottom: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span>3 选 1 损益方案对比 (Option Matrix)</span>
                  <span style={{ fontSize: 11.5, color: tokens.textSecondary }}>
                    点击卡片切换执行路径
                  </span>
                </div>

                {(!selectedDecision.options ||
                  selectedDecision.options.length === 0) ? (
                  <Alert
                    type="info"
                    showIcon
                    message="后端暂未返回候选执行方案"
                  />
                ) : (
                  <Row gutter={[12, 12]}>
                    {selectedDecision.options.map((opt) => {
                      const active = selectedOption?.id === opt.id;
                      const profitDelta =
                        opt.netProfitDeltaCny ?? opt.expectedMarginPreserved;
                      return (
                        <Col xs={24} md={8} key={opt.id}>
                          <div
                            onClick={() => !isApproved && setSelectedOptionId(opt.id)}
                            style={{
                              height: '100%',
                              padding: 14,
                              borderRadius: 8,
                              cursor: isApproved ? 'default' : 'pointer',
                              background: active
                                ? isDark
                                  ? 'rgba(59, 130, 246, 0.12)'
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
                                  marginBottom: 6,
                                }}
                              >
                                <span
                                  style={{
                                    fontSize: 13.5,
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
                                    fontSize: 12,
                                    color: tokens.textSecondary,
                                    marginBottom: 10,
                                    lineHeight: 1.45,
                                  }}
                                >
                                  {opt.subtitle || opt.description}
                                </div>
                              )}
                            </div>

                            <div
                              style={{
                                borderTop: `1px solid ${tokens.borderSubtle}`,
                                paddingTop: 8,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 4,
                                fontSize: 11.5,
                              }}
                            >
                              {typeof profitDelta === 'number' && (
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
                                        profitDelta >= 0 ? '#10b981' : '#ef4444',
                                      fontVariantNumeric: 'tabular-nums',
                                    }}
                                  >
                                    {formatCurrencyCny(profitDelta)}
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
                        </Col>
                      );
                    })}
                  </Row>
                )}
              </div>

              {/* Human-in-the-Loop Parameter Slider */}
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: 8,
                  background: tokens.surfaceSecondary,
                  border: `1px solid ${tokens.border}`,
                  marginBottom: 16,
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
                  <Tag color="blue" style={{ margin: 0, fontWeight: 600 }}>
                    当前设定: {sliderValue}
                    {sliderUnit}
                  </Tag>
                </div>
                <Slider
                  min={sliderMin}
                  max={sliderMax}
                  step={sliderStep}
                  value={sliderValue}
                  disabled={isApproved}
                  onChange={(val) => setSliderValue(Number(val))}
                />
              </div>

              {/* Embedded Dual-Tab Perspective Panel */}
              <Tabs
                defaultActiveKey="guardrails"
                style={{ marginBottom: 16 }}
                items={[
                  {
                    key: 'guardrails',
                    label: (
                      <span>
                        <SafetyCertificateOutlined /> 5 级风控护栏与 ABAC 实时脱敏透视
                      </span>
                    ),
                    children: (
                      <div
                        style={{
                          padding: 14,
                          borderRadius: 8,
                          background: tokens.surfaceSecondary,
                          border: `1px solid ${tokens.border}`,
                        }}
                      >
                        {/* ABAC Real-time Masking Inspection Banner */}
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 10,
                            padding: '10px 14px',
                            borderRadius: 7,
                            background: tokens.surface,
                            border: `1px solid ${tokens.border}`,
                            marginBottom: 12,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            {selectedDecision.guardrails?.costFloorMasked ? (
                              <LockOutlined
                                style={{ fontSize: 18, color: '#8b5cf6' }}
                              />
                            ) : (
                              <EyeOutlined
                                style={{ fontSize: 18, color: '#10b981' }}
                              />
                            )}
                            <div>
                              <div
                                style={{
                                  fontSize: 12,
                                  fontWeight: 600,
                                  color: tokens.textPrimary,
                                }}
                              >
                                成本底线字段 (costFloor) · 实时 ABAC 脱敏结果
                              </div>
                              <div
                                style={{
                                  fontSize: 11,
                                  color: tokens.textSecondary,
                                }}
                              >
                                服务端判定身份:{' '}
                                <strong>
                                  {selectedDecision.guardrails?.persona ||
                                    activePersona}
                                </strong>
                                {selectedDecision.guardrails?.abacPolicy
                                  ? ` · 策略: ${selectedDecision.guardrails.abacPolicy}`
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
                              fontSize: 12.5,
                              fontWeight: 700,
                              padding: '3px 10px',
                              fontFamily: 'monospace',
                            }}
                          >
                            {selectedDecision.guardrails?.costFloor !==
                              undefined &&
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
                              gap: 8,
                            }}
                          >
                            {selectedDecision.guardrails.tiers.map(
                              (tier, idx) => {
                                const badge = getGuardrailStatusBadge(
                                  tier.status,
                                );
                                return (
                                  <div
                                    key={`${tier.tier}-${idx}`}
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      gap: 12,
                                      padding: '8px 12px',
                                      borderRadius: 6,
                                      background: tokens.surface,
                                      border: `1px solid ${tokens.borderSubtle}`,
                                    }}
                                  >
                                    <div style={{ minWidth: 0, flex: 1 }}>
                                      <div
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: 8,
                                        }}
                                      >
                                        <Tag
                                          style={{ margin: 0, fontSize: 10 }}
                                        >
                                          L{tier.tier}
                                        </Tag>
                                        <span
                                          style={{
                                            fontSize: 12.5,
                                            fontWeight: 600,
                                            color: tokens.textPrimary,
                                          }}
                                        >
                                          {tier.name}
                                        </span>
                                        {tier.ruleCode && (
                                          <Text
                                            code
                                            style={{ fontSize: 10.5 }}
                                          >
                                            {tier.ruleCode}
                                          </Text>
                                        )}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: 11.5,
                                          color: tokens.textSecondary,
                                          marginTop: 2,
                                        }}
                                      >
                                        {tier.detail}
                                      </div>
                                    </div>
                                    <Tag
                                      color={badge.color}
                                      style={{ margin: 0, flexShrink: 0 }}
                                    >
                                      {badge.text}
                                    </Tag>
                                  </div>
                                );
                              },
                            )}
                          </div>
                        ) : (
                          <Empty
                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                            description="服务端暂未返回 5 级护栏明细"
                          />
                        )}
                      </div>
                    ),
                  },
                  {
                    key: 'im-preview',
                    label: (
                      <span>
                        <MessageOutlined /> 飞书 / 企业微信交互卡片实时同步预览
                      </span>
                    ),
                    children: (
                      <div
                        style={{
                          padding: 14,
                          borderRadius: 8,
                          background: tokens.surfaceSecondary,
                          border: `1px solid ${tokens.border}`,
                        }}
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
                          <Space size={6}>
                            <Button
                              size="small"
                              type={
                                imChannel === 'feishu' ? 'primary' : 'default'
                              }
                              onClick={() => setImChannel('feishu')}
                            >
                              飞书交互卡片 (Feishu)
                            </Button>
                            <Button
                              size="small"
                              type={
                                imChannel === 'wecom' ? 'primary' : 'default'
                              }
                              onClick={() => setImChannel('wecom')}
                            >
                              企业微信卡片 (WeCom)
                            </Button>
                          </Space>
                          <Text
                            style={{
                              fontSize: 11.5,
                              color: tokens.textSecondary,
                            }}
                          >
                            已同步当前方案与 {activePersona.toUpperCase()} 脱敏视图
                          </Text>
                        </div>

                        {/* Interactive IM Card Mockup driven 100% by real selectedDecision */}
                        {(() => {
                          const backendPreview =
                            imChannel === 'feishu'
                              ? selectedDecision.channelPreviews?.feishu
                              : selectedDecision.channelPreviews?.wecom;
                          const previewTitle =
                            backendPreview?.title ||
                            `[OpenARP 决策审批] ${selectedDecision.title}`;
                          const previewSummary =
                            backendPreview?.summary || selectedDecision.summary;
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
                                selectedDecision.guardrails?.costFloor !== null
                                  ? String(selectedDecision.guardrails.costFloor)
                                  : '--',
                            },
                          ];

                          return (
                            <div
                              style={{
                                maxWidth: 520,
                                borderRadius: 10,
                                overflow: 'hidden',
                                background: tokens.surface,
                                border: `1px solid ${tokens.border}`,
                                boxShadow: isDark
                                  ? '0 6px 20px rgba(0,0,0,0.4)'
                                  : '0 4px 12px rgba(0,0,0,0.06)',
                              }}
                            >
                              <div
                                style={{
                                  padding: '10px 14px',
                                  background:
                                    imChannel === 'feishu'
                                      ? '#2563eb'
                                      : '#059669',
                                  color: '#ffffff',
                                  fontWeight: 600,
                                  fontSize: 13,
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                }}
                              >
                                <span>{previewTitle}</span>
                                <Tag
                                  style={{
                                    margin: 0,
                                    background: 'rgba(255,255,255,0.2)',
                                    border: 'none',
                                    color: '#ffffff',
                                    fontSize: 10,
                                  }}
                                >
                                  {imChannel === 'feishu'
                                    ? 'Feishu Bot'
                                    : 'WeCom Bot'}
                                </Tag>
                              </div>

                              <div style={{ padding: 14 }}>
                                {previewSummary && (
                                  <div
                                    style={{
                                      fontSize: 12,
                                      color: tokens.textSecondary,
                                      marginBottom: 10,
                                      lineHeight: 1.5,
                                    }}
                                  >
                                    {previewSummary}
                                  </div>
                                )}

                                <Row gutter={[8, 8]} style={{ marginBottom: 12 }}>
                                  {previewFields.map((f, idx) => (
                                    <Col span={12} key={idx}>
                                      <div
                                        style={{
                                          padding: '6px 8px',
                                          borderRadius: 6,
                                          background: tokens.surfaceSecondary,
                                          border: `1px solid ${tokens.borderSubtle}`,
                                        }}
                                      >
                                        <div
                                          style={{
                                            fontSize: 10.5,
                                            color: tokens.textSecondary,
                                          }}
                                        >
                                          {f.label}
                                        </div>
                                        <div
                                          style={{
                                            fontSize: 12,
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
                                    paddingTop: 10,
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: 11,
                                      color: tokens.textSecondary,
                                    }}
                                  >
                                    {isApproved
                                      ? '卡片状态：已在端内完成回执同步'
                                      : '支持从 IM 端直接回调批准接口'}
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
                                        ? '飞书端直接批准'
                                        : '企微端直接批准'}
                                  </Button>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    ),
                  },
                ]}
              />

              {/* Bottom Execution Bar + RFC 8785 Provenance Hash & Outbox */}
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 8,
                  background: isApproved
                    ? isDark
                      ? 'rgba(16, 185, 129, 0.08)'
                      : '#f0fdf4'
                    : tokens.surfaceSecondary,
                  border: `1px solid ${
                    isApproved
                      ? isDark
                        ? 'rgba(16, 185, 129, 0.35)'
                        : '#86efac'
                      : tokens.border
                  }`,
                }}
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
                  <div>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: tokens.textPrimary,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      {isApproved ? (
                        <>
                          <CheckCircleOutlined style={{ color: '#10b981' }} />
                          <span>已批准并签发确定性执行凭证</span>
                        </>
                      ) : (
                        <>
                          <AuditOutlined style={{ color: tokens.primary }} />
                          <span>
                            待执行方案：{selectedOption?.title || '未选择'} ·
                            微调参数 {sliderValue}
                            {sliderUnit}
                          </span>
                        </>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: 11.5,
                        color: tokens.textSecondary,
                        marginTop: 2,
                      }}
                    >
                      批准后将由后端生成 RFC 8785 Canonical SHA-256 存证并投递 Outbox 事件队列
                    </div>
                  </div>

                  <Button
                    type="primary"
                    size="large"
                    icon={
                      isApproved ? (
                        <CheckCircleOutlined />
                      ) : (
                        <ThunderboltOutlined />
                      )
                    }
                    loading={approving}
                    disabled={isApproved || !selectedOption}
                    onClick={() => handleApprove('web')}
                  >
                    {isApproved
                      ? '已签发执行凭证'
                      : '1-Click 批准并签发执行凭证'}
                  </Button>
                </div>

                {(activeProvenanceHash || activeOutboxId) && (
                  <div
                    style={{
                      marginTop: 12,
                      paddingTop: 12,
                      borderTop: `1px dashed ${
                        isDark ? 'rgba(16, 185, 129, 0.3)' : '#bbf7d0'
                      }`,
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 12,
                      alignItems: 'center',
                    }}
                  >
                    {activeProvenanceHash && (
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '4px 10px',
                          borderRadius: 6,
                          background: tokens.surface,
                          border: `1px solid ${tokens.border}`,
                          fontSize: 11.5,
                        }}
                      >
                        <SafetyCertificateOutlined
                          style={{ color: '#10b981' }}
                        />
                        <span style={{ color: tokens.textSecondary }}>
                          RFC 8785 SHA-256:
                        </span>
                        <Text
                          code
                          style={{
                            margin: 0,
                            fontSize: 11,
                            maxWidth: 260,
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
                    )}

                    {activeOutboxId && (
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '4px 10px',
                          borderRadius: 6,
                          background: tokens.surface,
                          border: `1px solid ${tokens.border}`,
                          fontSize: 11.5,
                        }}
                      >
                        <CloudSyncOutlined style={{ color: tokens.primary }} />
                        <span style={{ color: tokens.textSecondary }}>
                          Outbox ID:
                        </span>
                        <Text code style={{ margin: 0, fontSize: 11 }}>
                          {activeOutboxId}
                        </Text>
                        <Badge
                          status="success"
                          text={
                            <span
                              style={{
                                fontSize: 11,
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
                )}
              </div>
            </Card>
          )}
        </Col>
      </Row>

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
