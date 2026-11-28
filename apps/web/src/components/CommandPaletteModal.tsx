import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Modal,
  Tag,
  Button,
  Table,
  Alert,
  Empty,
  Spin,
  Space,
  Segmented,
  Typography,
  Switch,
  message,
} from 'antd';
import {
  SearchOutlined,
  DashboardOutlined,
  ShopOutlined,
  ThunderboltOutlined,
  DatabaseOutlined,
  BranchesOutlined,
  SafetyCertificateOutlined,
  ApiOutlined,
  CloudServerOutlined,
  RobotOutlined,
  TeamOutlined,
  SettingOutlined,
  ArrowRightOutlined,
  CodeOutlined,
  CopyOutlined,
  ReloadOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';
import { useNavigate } from 'react-router-dom';
import {
  askSemanticSql,
  fetchMcpAuditLogs,
  SemanticAskResult,
  McpAuditLogItem,
} from '../services/fusionApi';

const { Text } = Typography;

type PaletteMode = 'commands' | 'semantic-sql' | 'mcp-audit';

interface CommandItem {
  id: string;
  category: 'NAVIGATION' | 'ACTIONS' | 'FUSION';
  title: string;
  description?: string;
  icon: React.ReactNode;
  shortcut?: string;
  action: () => void;
}

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  onClose,
}) => {
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const [mode, setMode] = useState<PaletteMode>('commands');
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Semantic SQL state
  const [sqlPrompt, setSqlPrompt] = useState('');
  const [dryRun, setDryRun] = useState(true);
  const [sqlLoading, setSqlLoading] = useState(false);
  const [sqlError, setSqlError] = useState<string | null>(null);
  const [sqlResult, setSqlResult] = useState<SemanticAskResult | null>(null);

  // MCP 24h Audit Logs state
  const [auditLogs, setAuditLogs] = useState<McpAuditLogItem[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditSearch, setAuditSearch] = useState('');

  const tokens = useMemo(
    () => ({
      bg: isDark ? '#19191c' : '#ffffff',
      surfaceSecondary: isDark ? '#151518' : '#f7f7f8',
      elevated: isDark ? '#202024' : '#f4f4f5',
      border: isDark ? '#27272a' : '#e4e4e7',
      borderSubtle: isDark ? '#242427' : '#f1f1f4',
      primary: isDark ? '#3b82f6' : '#2563eb',
      textPrimary: isDark ? '#f4f4f5' : '#18181b',
      textSecondary: isDark ? '#9ca3af' : '#71717a',
    }),
    [isDark],
  );

  const loadMcpAudit = useCallback(async () => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const res = await fetchMcpAuditLogs();
      setAuditLogs(res.data || []);
    } catch (err: any) {
      setAuditError(err?.message || '无法加载 MCP 安全审计日志');
      setAuditLogs([]);
    } finally {
      setAuditLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open && mode === 'mcp-audit') {
      loadMcpAudit();
    }
  }, [open, mode, loadMcpAudit]);

  const handleRunSemanticSql = async () => {
    const prompt = sqlPrompt.trim();
    if (!prompt) {
      message.warning('请输入自然语言查询问题');
      return;
    }
    setSqlLoading(true);
    setSqlError(null);
    try {
      const res = await askSemanticSql(prompt, dryRun);
      setSqlResult(res.data);
    } catch (err: any) {
      setSqlError(err?.message || 'Semantic SQL 查询执行失败');
      setSqlResult(null);
    } finally {
      setSqlLoading(false);
    }
  };

  const commandItems: CommandItem[] = useMemo(
    () => [
      {
        id: 'fusion-sql',
        category: 'FUSION',
        title: 'AI Semantic SQL 实时查询',
        description: '使用自然语言生成并执行真实 Semantic SQL 查询',
        icon: <CodeOutlined style={{ color: '#3b82f6' }} />,
        shortcut: 'SQL',
        action: () => {
          setMode('semantic-sql');
          setTimeout(() => inputRef.current?.focus(), 60);
        },
      },
      {
        id: 'fusion-mcp-audit',
        category: 'FUSION',
        title: 'MCP 近 24h 安全审计速查',
        description: '查看外部 Agent 工具调用拦截、ABAC 鉴权与实时放行日志',
        icon: <SafetyCertificateOutlined style={{ color: '#8b5cf6' }} />,
        shortcut: 'MCP',
        action: () => {
          setMode('mcp-audit');
        },
      },
      {
        id: 'nav-dashboard',
        category: 'NAVIGATION',
        title: '⚡ 决策简报流 (Action Stream)',
        description: '数字员工感知队列、3-选-1 损益工作台与 RFC 8785 凭证签发',
        icon: <DashboardOutlined style={{ color: '#3b82f6' }} />,
        shortcut: 'G D',
        action: () => {
          navigate('/admin/dashboard');
          onClose();
        },
      },
      {
        id: 'nav-mesh',
        category: 'NAVIGATION',
        title: '🌐 双图谱态势 (Dual-Graph Mesh)',
        description: '领域实体图谱与业务因果依赖拓扑态势',
        icon: <DatabaseOutlined style={{ color: '#8b5cf6' }} />,
        shortcut: 'G M',
        action: () => {
          navigate('/admin/mesh');
          onClose();
        },
      },
      {
        id: 'nav-blueprints',
        category: 'NAVIGATION',
        title: '🧩 架构师蓝图 (Blueprint Studio)',
        description: '领域建模 (MDL)、Diff 编译演进与蓝图发布',
        icon: <BranchesOutlined style={{ color: '#06b6d4' }} />,
        shortcut: 'G B',
        action: () => {
          navigate('/admin/blueprints');
          onClose();
        },
      },
      {
        id: 'nav-operations',
        category: 'NAVIGATION',
        title: 'AI 工作台 (Operations)',
        description: '自然语言交互与多 Agent 协作流',
        icon: <ShopOutlined style={{ color: '#10b981' }} />,
        shortcut: 'G O',
        action: () => {
          navigate('/admin/operations');
          onClose();
        },
      },
      {
        id: 'nav-skills',
        category: 'NAVIGATION',
        title: 'Skills 技能中心',
        description: '领域技能仓库与 AI 蒸馏工厂',
        icon: <ThunderboltOutlined style={{ color: '#f59e0b' }} />,
        shortcut: 'G S',
        action: () => {
          navigate('/admin/skills');
          onClose();
        },
      },
      {
        id: 'nav-audit',
        category: 'NAVIGATION',
        title: '不可篡改审计日志',
        description: '端到端审计凭证与操作轨迹追溯',
        icon: <SafetyCertificateOutlined style={{ color: '#ec4899' }} />,
        shortcut: 'G A',
        action: () => {
          navigate('/admin/audit');
          onClose();
        },
      },
      {
        id: 'nav-models',
        category: 'NAVIGATION',
        title: 'LLM 模型管理',
        description: '多模型路由策略、API Key 与 Token 治理',
        icon: <RobotOutlined style={{ color: '#8b5cf6' }} />,
        shortcut: 'G L',
        action: () => {
          navigate('/admin/models');
          onClose();
        },
      },
      {
        id: 'nav-mcp',
        category: 'NAVIGATION',
        title: 'MCP 协议网关',
        description: '外部 Model Context Protocol 服务连接与工具聚合',
        icon: <ApiOutlined style={{ color: '#06b6d4' }} />,
        shortcut: 'G P',
        action: () => {
          navigate('/admin/mcp');
          onClose();
        },
      },
      {
        id: 'nav-data-sources',
        category: 'NAVIGATION',
        title: '异构数据源',
        description: '外部 ERP 连接池与实时 CDC 同步管道',
        icon: <CloudServerOutlined style={{ color: '#10b981' }} />,
        shortcut: 'G X',
        action: () => {
          navigate('/admin/data-sources');
          onClose();
        },
      },
      {
        id: 'nav-users',
        category: 'NAVIGATION',
        title: '用户与 ABAC 权限',
        description: '组织成员、ABAC 动态策略与人工审批门禁',
        icon: <TeamOutlined style={{ color: '#2563eb' }} />,
        shortcut: 'G U',
        action: () => {
          navigate('/admin/users');
          onClose();
        },
      },
      {
        id: 'nav-settings',
        category: 'NAVIGATION',
        title: '系统设置',
        description: '存储引擎与平台运行基础设施配置',
        icon: <SettingOutlined style={{ color: '#9ca3af' }} />,
        action: () => {
          navigate('/admin/settings');
          onClose();
        },
      },
    ],
    [navigate, onClose],
  );

  const filteredItems = useMemo(() => {
    if (!query.trim()) return commandItems;
    const q = query.toLowerCase();
    return commandItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.description && item.description.toLowerCase().includes(q)),
    );
  }, [commandItems, query]);

  const filteredAuditLogs = useMemo(() => {
    if (!auditSearch.trim()) return auditLogs;
    const q = auditSearch.toLowerCase();
    return auditLogs.filter((log) =>
      JSON.stringify(log).toLowerCase().includes(q),
    );
  }, [auditLogs, auditSearch]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [filteredItems]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      setQuery('');
    }
  }, [open]);

  const handleCommandKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(
        (prev) => (prev + 1) % Math.max(1, filteredItems.length),
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(
        (prev) =>
          (prev - 1 + Math.max(1, filteredItems.length)) %
          Math.max(1, filteredItems.length),
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        filteredItems[selectedIndex].action();
      }
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  // Dynamic Table columns for real Semantic SQL result rows
  const sqlTableColumns = useMemo(() => {
    const rows = sqlResult?.rows || sqlResult?.previewData || [];
    const colNames =
      sqlResult?.columns && sqlResult.columns.length > 0
        ? sqlResult.columns
        : rows.length > 0
          ? Object.keys(rows[0])
          : [];
    return colNames.map((col) => ({
      title: col,
      dataIndex: col,
      key: col,
      ellipsis: true,
      render: (val: any) =>
        val === null || val === undefined
          ? '--'
          : typeof val === 'object'
            ? JSON.stringify(val)
            : String(val),
    }));
  }, [sqlResult]);

  const sqlDisplayRows = useMemo(() => {
    const rows = sqlResult?.rows || sqlResult?.previewData || [];
    return rows.map((r, i) => ({
      ...r,
      __rowKey: r?.id ?? r?.key ?? i,
    }));
  }, [sqlResult]);

  const auditTableColumns = [
    {
      title: '时间',
      key: 'time',
      width: 155,
      render: (_: any, r: McpAuditLogItem) => {
        const ts = r.timestamp || r.createdAt;
        return (
          <span style={{ fontSize: 11.5, color: tokens.textSecondary }}>
            {ts ? new Date(ts).toLocaleString() : '--'}
          </span>
        );
      },
    },
    {
      title: '工具 / 资源',
      key: 'tool',
      render: (_: any, r: McpAuditLogItem) => (
        <div>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: tokens.textPrimary,
            }}
          >
            {r.toolName || r.action || r.resource || '--'}
          </div>
          {(r.serverName || r.actor || r.persona) && (
            <div style={{ fontSize: 11, color: tokens.textSecondary }}>
              {[r.serverName, r.actor, r.persona].filter(Boolean).join(' · ')}
            </div>
          )}
        </div>
      ),
    },
    {
      title: '策略结果',
      key: 'decision',
      width: 110,
      render: (_: any, r: McpAuditLogItem) => {
        const val = (r.decision || r.status || '').toLowerCase();
        const blocked =
          val.includes('deny') ||
          val.includes('block') ||
          val.includes('intercept');
        return (
          <Tag
            color={blocked ? 'red' : val === 'allow' ? 'green' : 'default'}
            style={{ margin: 0, fontSize: 11 }}
          >
            {r.decision || r.status || 'LOGGED'}
          </Tag>
        );
      },
    },
    {
      title: '详情 / 拦截原因',
      dataIndex: 'reason',
      key: 'reason',
      render: (val: string) => (
        <span style={{ fontSize: 11.5, color: tokens.textSecondary }}>
          {val || '--'}
        </span>
      ),
    },
  ];

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      closable={false}
      width={mode === 'commands' ? 620 : 760}
      centered
      styles={{
        content: {
          padding: 0,
          background: tokens.bg,
          borderRadius: 10,
          border: `1px solid ${tokens.border}`,
          boxShadow: isDark
            ? '0 20px 50px rgba(0, 0, 0, 0.65)'
            : '0 20px 50px rgba(0, 0, 0, 0.15)',
          overflow: 'hidden',
        },
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {/* Mode Switcher Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 16px',
            background: tokens.surfaceSecondary,
            borderBottom: `1px solid ${tokens.borderSubtle}`,
            gap: 12,
          }}
        >
          <Segmented
            size="small"
            value={mode}
            onChange={(val) => {
              setMode(val as PaletteMode);
              setTimeout(() => inputRef.current?.focus(), 60);
            }}
            options={[
              {
                value: 'commands',
                label: (
                  <Space size={4}>
                    <SearchOutlined />
                    <span>导航与命令</span>
                  </Space>
                ),
              },
              {
                value: 'semantic-sql',
                label: (
                  <Space size={4}>
                    <CodeOutlined />
                    <span>AI Semantic SQL</span>
                  </Space>
                ),
              },
              {
                value: 'mcp-audit',
                label: (
                  <Space size={4}>
                    <SafetyCertificateOutlined />
                    <span>MCP 24h 安全审计</span>
                  </Space>
                ),
              },
            ]}
          />

          <Tag
            style={{
              margin: 0,
              fontSize: 10,
              background: tokens.elevated,
              borderColor: tokens.border,
              color: tokens.textSecondary,
              borderRadius: 4,
            }}
          >
            ESC 关闭
          </Tag>
        </div>

        {/* Mode 1: Commands & Navigation */}
        {mode === 'commands' && (
          <>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '12px 18px',
                borderBottom: `1px solid ${tokens.borderSubtle}`,
                gap: 12,
              }}
            >
              <SearchOutlined
                style={{ fontSize: 16, color: tokens.textSecondary }}
              />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleCommandKeyDown}
                placeholder="输入页面名称、平台治理入口或快速命令..."
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: tokens.textPrimary,
                  fontSize: 14,
                  fontFamily: 'inherit',
                }}
              />
            </div>

            <div style={{ maxHeight: 400, overflowY: 'auto', padding: 8 }}>
              {filteredItems.length === 0 ? (
                <div
                  style={{
                    padding: '36px 16px',
                    textAlign: 'center',
                    color: tokens.textSecondary,
                    fontSize: 13,
                  }}
                >
                  未找到与 "{query}" 匹配的命令
                </div>
              ) : (
                filteredItems.map((item, index) => {
                  const isSelected = index === selectedIndex;
                  return (
                    <div
                      key={item.id}
                      onClick={() => item.action()}
                      onMouseEnter={() => setSelectedIndex(index)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        borderRadius: 6,
                        cursor: 'pointer',
                        background: isSelected
                          ? tokens.elevated
                          : 'transparent',
                        transition: 'all 0.12s ease',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12,
                          minWidth: 0,
                        }}
                      >
                        <div
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 6,
                            background: tokens.elevated,
                            border: `1px solid ${tokens.border}`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 14,
                            flexShrink: 0,
                          }}
                        >
                          {item.icon}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 13,
                              fontWeight: 500,
                              color: tokens.textPrimary,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {item.title}
                          </div>
                          {item.description && (
                            <div
                              style={{
                                fontSize: 11.5,
                                color: tokens.textSecondary,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {item.description}
                            </div>
                          )}
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        {item.shortcut && (
                          <span
                            style={{
                              fontSize: 11,
                              fontFamily: 'monospace',
                              background: tokens.elevated,
                              border: `1px solid ${tokens.border}`,
                              color: tokens.textSecondary,
                              padding: '1px 6px',
                              borderRadius: 4,
                            }}
                          >
                            {item.shortcut}
                          </span>
                        )}
                        {isSelected && (
                          <ArrowRightOutlined
                            style={{ fontSize: 11, color: tokens.primary }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* Mode 2: Real AI Semantic SQL Query */}
        {mode === 'semantic-sql' && (
          <div style={{ padding: 16 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 12px',
                borderRadius: 8,
                background: tokens.surfaceSecondary,
                border: `1px solid ${tokens.border}`,
                marginBottom: 12,
              }}
            >
              <CodeOutlined style={{ fontSize: 16, color: tokens.primary }} />
              <input
                ref={inputRef}
                value={sqlPrompt}
                onChange={(e) => setSqlPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleRunSemanticSql();
                  } else if (e.key === 'Escape') {
                    onClose();
                  }
                }}
                placeholder="输入自然语言业务查询，例如：统计近 30 天各客户订单总额及风险状态..."
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: tokens.textPrimary,
                  fontSize: 13.5,
                  fontFamily: 'inherit',
                }}
              />
              <Space size={8}>
                <span style={{ fontSize: 11.5, color: tokens.textSecondary }}>
                  Dry-Run
                </span>
                <Switch size="small" checked={dryRun} onChange={setDryRun} />
                <Button
                  type="primary"
                  size="small"
                  icon={<PlayCircleOutlined />}
                  loading={sqlLoading}
                  onClick={handleRunSemanticSql}
                >
                  执行查询
                </Button>
              </Space>
            </div>

            {sqlLoading && (
              <div style={{ padding: '40px 0', textAlign: 'center' }}>
                <Spin tip="Semantic SQL 引擎正在解析 MDL 语义并执行查询..." />
              </div>
            )}

            {sqlError && !sqlLoading && (
              <Alert
                type="error"
                showIcon
                message="Semantic SQL 查询失败"
                description={sqlError}
                style={{ marginBottom: 12 }}
              />
            )}

            {!sqlLoading && !sqlError && !sqlResult && (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  <span style={{ color: tokens.textSecondary, fontSize: 12.5 }}>
                    输入自然语言问题后按 Enter，将实时调用后端 POST /api/ai/semantic/ask
                  </span>
                }
              />
            )}

            {!sqlLoading && sqlResult && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  maxHeight: 420,
                  overflowY: 'auto',
                }}
              >
                {/* Generated SQL */}
                {sqlResult.sql && (
                  <div
                    style={{
                      padding: '10px 12px',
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
                        marginBottom: 6,
                      }}
                    >
                      <Space size={6}>
                        <Tag color="blue" style={{ margin: 0, fontSize: 10.5 }}>
                          Generated SQL
                        </Tag>
                        {sqlResult.selfCorrected && (
                          <Tag
                            color="purple"
                            style={{ margin: 0, fontSize: 10.5 }}
                          >
                            Self-Corrected
                          </Tag>
                        )}
                        {typeof sqlResult.executionTimeMs === 'number' && (
                          <span
                            style={{
                              fontSize: 11,
                              color: tokens.textSecondary,
                            }}
                          >
                            {sqlResult.executionTimeMs} ms
                          </span>
                        )}
                      </Space>
                      <Button
                        type="text"
                        size="small"
                        icon={<CopyOutlined />}
                        onClick={() => {
                          navigator.clipboard?.writeText(sqlResult.sql || '');
                          message.success('已复制 SQL');
                        }}
                      >
                        复制 SQL
                      </Button>
                    </div>
                    <pre
                      style={{
                        margin: 0,
                        fontSize: 12,
                        fontFamily: 'monospace',
                        color: tokens.textPrimary,
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                      }}
                    >
                      {sqlResult.sql}
                    </pre>
                  </div>
                )}

                {/* Summary / Explanation */}
                {(sqlResult.summary ||
                  sqlResult.explanation ||
                  sqlResult.message) && (
                  <Alert
                    type="info"
                    showIcon
                    message={sqlResult.summary || sqlResult.message}
                    description={sqlResult.explanation}
                  />
                )}

                {/* Real Result Rows */}
                {sqlDisplayRows.length > 0 ? (
                  <Table
                    size="small"
                    dataSource={sqlDisplayRows}
                    columns={sqlTableColumns}
                    rowKey="__rowKey"
                    pagination={{ pageSize: 5, hideOnSinglePage: true }}
                    scroll={{ x: 'max-content' }}
                  />
                ) : (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="查询已完成，暂无返回数据行"
                  />
                )}
              </div>
            )}
          </div>
        )}

        {/* Mode 3: Real MCP 24h Security Audit Quick-Lookup */}
        {mode === 'mcp-audit' && (
          <div style={{ padding: 16 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                marginBottom: 12,
              }}
            >
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 12px',
                  borderRadius: 7,
                  background: tokens.surfaceSecondary,
                  border: `1px solid ${tokens.border}`,
                }}
              >
                <SearchOutlined style={{ color: tokens.textSecondary }} />
                <input
                  ref={inputRef}
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') onClose();
                  }}
                  placeholder="按工具名、身份视角或拦截原因过滤近 24h MCP 审计记录..."
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: tokens.textPrimary,
                    fontSize: 13,
                  }}
                />
              </div>
              <Button
                size="small"
                icon={<ReloadOutlined spin={auditLoading} />}
                onClick={loadMcpAudit}
                disabled={auditLoading}
              >
                刷新
              </Button>
            </div>

            {auditError && (
              <Alert
                type="error"
                showIcon
                message="MCP 安全审计加载失败"
                description={auditError}
                style={{ marginBottom: 12 }}
                action={
                  <Button size="small" onClick={loadMcpAudit}>
                    重试
                  </Button>
                }
              />
            )}

            {auditLoading ? (
              <div style={{ padding: '40px 0', textAlign: 'center' }}>
                <Spin tip="正在拉取近 24 小时 MCP 安全审计与拦截记录..." />
              </div>
            ) : filteredAuditLogs.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  <span style={{ color: tokens.textSecondary, fontSize: 12.5 }}>
                    近 24 小时暂无 MCP 审计或安全拦截记录
                  </span>
                }
              />
            ) : (
              <Table
                size="small"
                dataSource={filteredAuditLogs}
                columns={auditTableColumns}
                rowKey={(r) => String(r.id)}
                pagination={{ pageSize: 6, hideOnSinglePage: true }}
                scroll={{ y: 320 }}
              />
            )}
          </div>
        )}

        {/* Footer */}
        <div
          style={{
            padding: '8px 16px',
            borderTop: `1px solid ${tokens.borderSubtle}`,
            background: tokens.surfaceSecondary,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 11.5,
            color: tokens.textSecondary,
          }}
        >
          <div style={{ display: 'flex', gap: 12 }}>
            {mode === 'commands' ? (
              <>
                <span>
                  <kbd
                    style={{
                      background: tokens.bg,
                      padding: '1px 4px',
                      borderRadius: 3,
                      border: `1px solid ${tokens.border}`,
                    }}
                  >
                    ↑↓
                  </kbd>{' '}
                  选择
                </span>
                <span>
                  <kbd
                    style={{
                      background: tokens.bg,
                      padding: '1px 4px',
                      borderRadius: 3,
                      border: `1px solid ${tokens.border}`,
                    }}
                  >
                    ↵
                  </kbd>{' '}
                  执行
                </span>
              </>
            ) : mode === 'semantic-sql' ? (
              <span>真实调用 POST /api/ai/semantic/ask</span>
            ) : (
              <span>真实调用 GET /api/ai/mcp/audit-logs</span>
            )}
          </div>
          <Text style={{ fontSize: 11.5, color: tokens.textSecondary }}>
            OpenARP Fusion ⌘K
          </Text>
        </div>
      </div>
    </Modal>
  );
};
export default CommandPaletteModal;
