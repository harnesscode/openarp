import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Layout,
  Button,
  Tag,
  Avatar,
  Dropdown,
  Tooltip,
  message,
  Space,
} from 'antd';
import type { MenuProps } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ThunderboltOutlined,
  UserOutlined,
  SettingOutlined,
  LogoutOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  SunOutlined,
  MoonOutlined,
  SearchOutlined,
  ApiOutlined,
  CloudServerOutlined,
  RobotOutlined,
  TeamOutlined,
  DownOutlined,
  ControlOutlined,
  FileOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';
import { CommandPaletteModal } from '../components/CommandPaletteModal';
import {
  OpenArpEdition,
  EDITIONS_MAP,
  getStoredEdition,
  setStoredEdition,
} from '../utils/edition';
import {
  PersonaRole,
  getActivePersona,
  setActivePersona,
  fetchCreditsStatus,
  CreditsStatus,
  PERSONA_CHANGE_EVENT,
} from '../services/fusionApi';

const { Header, Content } = Layout;

interface GovernanceNavItem {
  key: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  group: 'operations' | 'governance';
}

const GOVERNANCE_ITEMS: GovernanceNavItem[] = [
  {
    key: '/admin/operations',
    label: 'AI 工作台 (Semantic CRUD)',
    description: '自然语言交互与业务操作台',
    icon: <ShopOutlined />,
    group: 'operations',
  },
  {
    key: '/admin/skills',
    label: 'Skills 技能中心',
    description: '领域技能沉淀与蒸馏工厂',
    icon: <ThunderboltOutlined />,
    group: 'operations',
  },
  {
    key: '/admin/models',
    label: 'LLM 模型路由中心',
    description: '多模型推理池与 API Key 治理',
    icon: <RobotOutlined />,
    group: 'governance',
  },
  {
    key: '/admin/data-sources',
    label: '异构数据源连接器',
    description: '外部 ERP / 数据库 CDC 管道',
    icon: <CloudServerOutlined />,
    group: 'governance',
  },
  {
    key: '/admin/mcp',
    label: 'MCP 协议网关',
    description: '外部协议接入与工具权限控制',
    icon: <ApiOutlined />,
    group: 'governance',
  },
  {
    key: '/admin/audit',
    label: '不可篡改审计日志',
    description: '全链路决策与安全凭证存证',
    icon: <SafetyCertificateOutlined />,
    group: 'governance',
  },
  {
    key: '/admin/users',
    label: '用户与 ABAC 策略',
    description: '组织成员与动态属性权限策略',
    icon: <TeamOutlined />,
    group: 'governance',
  },
  {
    key: '/admin/files',
    label: '附件与数字资产',
    description: '本地持久化凭证与文件存储',
    icon: <FileOutlined />,
    group: 'governance',
  },
  {
    key: '/admin/settings',
    label: '平台基础设施设置',
    description: '存储引擎与系统运行参数',
    icon: <SettingOutlined />,
    group: 'governance',
  },
];

const CORE_PERSPECTIVES = [
  {
    key: '/admin/dashboard',
    label: '⚡ 决策简报流',
    match: (path: string) =>
      path === '/admin' ||
      path === '/admin/' ||
      path.startsWith('/admin/dashboard'),
  },
  {
    key: '/admin/mesh',
    label: '🌐 双图谱态势',
    match: (path: string) =>
      path.startsWith('/admin/mesh') || path.startsWith('/admin/topology'),
  },
  {
    key: '/admin/blueprints',
    label: '🧩 架构师蓝图',
    match: (path: string) => path.startsWith('/admin/blueprints'),
  },
];

const PERSONA_OPTIONS: Array<{
  value: PersonaRole;
  label: string;
  tagColor: string;
}> = [
  { value: 'cfo', label: 'CFO', tagColor: '#10b981' },
  { value: 'sales', label: '华东销售', tagColor: '#3b82f6' },
  { value: 'mcp', label: 'WorkBuddy MCP', tagColor: '#8b5cf6' },
];

interface PlatformLayoutProps {
  currentUser: any;
  onSignOut: () => void;
  children: React.ReactNode;
}

export function PlatformLayout({
  currentUser,
  onSignOut,
  children,
}: PlatformLayoutProps) {
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const themeTokens = useMemo(
    () => ({
      bg: isDark ? '#111113' : '#fbfbfb',
      surface: isDark ? '#19191c' : '#ffffff',
      surfaceSecondary: isDark ? '#151518' : '#f7f7f8',
      surfaceElevated: isDark ? '#202024' : '#ffffff',
      border: isDark ? '#27272a' : '#e4e4e7',
      borderSubtle: isDark ? '#222225' : '#f1f1f4',
      primary: isDark ? '#3b82f6' : '#2563eb',
      textPrimary: isDark ? '#f4f4f5' : '#18181b',
      textSecondary: isDark ? '#9ca3af' : '#71717a',
      textTertiary: isDark ? '#71717a' : '#a1a1aa',
      activeItemBg: isDark ? '#27272a' : '#ececee',
      hoverItemBg: isDark ? '#1f1f23' : '#f4f4f5',
    }),
    [isDark],
  );

  // Command Palette Modal
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  // Edition state
  const [edition, setEdition] = useState<OpenArpEdition>(() =>
    getStoredEdition(),
  );

  // Global ABAC Persona state
  const [persona, setPersona] = useState<PersonaRole>(() => getActivePersona());

  // Real ARP Credits status (null when unavailable -> renders `--`)
  const [credits, setCredits] = useState<CreditsStatus | null>(null);
  const [creditsLoading, setCreditsLoading] = useState(false);

  const loadCredits = useCallback(async () => {
    setCreditsLoading(true);
    try {
      const res = await fetchCreditsStatus();
      if (res?.data && typeof res.data === 'object') {
        setCredits(res.data);
      } else {
        setCredits(null);
      }
    } catch {
      setCredits(null);
    } finally {
      setCreditsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCredits();
  }, [loadCredits]);

  useEffect(() => {
    const handlePersonaSync = (e: Event) => {
      const custom = e as CustomEvent<{ persona?: PersonaRole }>;
      setPersona(custom?.detail?.persona || getActivePersona());
      loadCredits();
    };
    window.addEventListener(PERSONA_CHANGE_EVENT, handlePersonaSync);
    return () =>
      window.removeEventListener(PERSONA_CHANGE_EVENT, handlePersonaSync);
  }, [loadCredits]);

  const handlePersonaChange = (next: PersonaRole) => {
    setPersona(next);
    setActivePersona(next);
    const label =
      PERSONA_OPTIONS.find((p) => p.value === next)?.label || next.toUpperCase();
    message.success(`ABAC 实时视角已切换为 [${label}]`);
  };

  const handleSwitchEdition = (newEd: OpenArpEdition) => {
    setEdition(newEd);
    setStoredEdition(newEd);
    message.success({
      content: `已切换为 [${EDITIONS_MAP[newEd].name}]`,
      duration: 2.5,
    });
  };

  // Global ⌘K keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const activePerspective = useMemo(() => {
    const found = CORE_PERSPECTIVES.find((p) => p.match(location.pathname));
    return found ? found.key : '';
  }, [location.pathname]);

  const isCockpitRoute = Boolean(activePerspective);

  const activeGovernanceItem = useMemo(() => {
    return GOVERNANCE_ITEMS.find(
      (item) =>
        location.pathname === item.key ||
        location.pathname.startsWith(`${item.key}/`),
    );
  }, [location.pathname]);

  const editionMenuItems: MenuProps['items'] = [
    {
      key: 'ce',
      label: (
        <div style={{ padding: '4px 2px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 600,
              color: '#10b981',
            }}
          >
            <span>🌱 开源社区版 (CE)</span>
            {edition === 'ce' && (
              <Tag color="success" style={{ margin: 0, fontSize: 10 }}>
                当前
              </Tag>
            )}
          </div>
          <div style={{ fontSize: 11, color: themeTokens.textSecondary }}>
            PGlite 开箱即用 / 单 Admin / 只读 MCP / 蓝图编译
          </div>
        </div>
      ),
      onClick: () => handleSwitchEdition('ce'),
    },
    {
      key: 'ee',
      label: (
        <div style={{ padding: '4px 2px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 600,
              color: '#3b82f6',
            }}
          >
            <span>⚡ 商业企业版 (EE)</span>
            {edition === 'ee' && (
              <Tag color="processing" style={{ margin: 0, fontSize: 10 }}>
                当前
              </Tag>
            )}
          </div>
          <div style={{ fontSize: 11, color: themeTokens.textSecondary }}>
            外挂 ERP Hub / ABAC 脱敏 / 审批免费 / RFC 8785
          </div>
        </div>
      ),
      onClick: () => handleSwitchEdition('ee'),
    },
    {
      key: 'saas',
      label: (
        <div style={{ padding: '4px 2px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 600,
              color: '#f59e0b',
            }}
          >
            <span>☁️ 云端多租户版 (SaaS)</span>
            {edition === 'saas' && (
              <Tag color="warning" style={{ margin: 0, fontSize: 10 }}>
                当前
              </Tag>
            )}
          </div>
          <div style={{ fontSize: 11, color: themeTokens.textSecondary }}>
            RLS 隔离 / Credits 降级不断服 / 办公卡片 / 蓝图市场
          </div>
        </div>
      ),
      onClick: () => handleSwitchEdition('saas'),
    },
  ];

  const governanceMenuItems: MenuProps['items'] = useMemo(() => {
    const opsItems = GOVERNANCE_ITEMS.filter((i) => i.group === 'operations');
    const govItems = GOVERNANCE_ITEMS.filter((i) => i.group === 'governance');

    const mapItem = (item: GovernanceNavItem) => {
      const isCurrent = activeGovernanceItem?.key === item.key;
      return {
        key: item.key,
        label: (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              minWidth: 240,
              padding: '2px 0',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                style={{
                  color: isCurrent
                    ? themeTokens.primary
                    : themeTokens.textSecondary,
                  fontSize: 14,
                }}
              >
                {item.icon}
              </span>
              <div>
                <div
                  style={{
                    fontSize: 12.5,
                    fontWeight: isCurrent ? 600 : 500,
                    color: isCurrent
                      ? themeTokens.primary
                      : themeTokens.textPrimary,
                  }}
                >
                  {item.label}
                </div>
                <div style={{ fontSize: 11, color: themeTokens.textSecondary }}>
                  {item.description}
                </div>
              </div>
            </div>
            {isCurrent && (
              <Tag color="blue" style={{ margin: 0, fontSize: 10 }}>
                当前
              </Tag>
            )}
          </div>
        ),
        onClick: () => navigate(item.key),
      };
    };

    return [
      {
        type: 'group' as const,
        label: (
          <span style={{ fontSize: 11, fontWeight: 600 }}>运营工作台</span>
        ),
        children: opsItems.map(mapItem),
      },
      { type: 'divider' as const },
      {
        type: 'group' as const,
        label: (
          <span style={{ fontSize: 11, fontWeight: 600 }}>平台治理与运维</span>
        ),
        children: govItems.map(mapItem),
      },
    ];
  }, [activeGovernanceItem, navigate, themeTokens]);

  const userMenuItems: MenuProps['items'] = [
    {
      key: 'user-info',
      disabled: true,
      label: (
        <div
          style={{
            padding: '4px 0',
            borderBottom: `1px solid ${themeTokens.border}`,
            marginBottom: 4,
          }}
        >
          <div style={{ fontWeight: 600, color: themeTokens.textPrimary }}>
            {currentUser?.username || 'Root Admin'}
          </div>
          <div style={{ fontSize: 11, color: themeTokens.textSecondary }}>
            {currentUser?.email || 'admin@openarp.io'} · 视角:{' '}
            {PERSONA_OPTIONS.find((p) => p.value === persona)?.label}
          </div>
        </div>
      ),
    },
    {
      key: 'toggle-theme',
      icon: isDark ? <SunOutlined /> : <MoonOutlined />,
      label: isDark ? '切换为浅色主题' : '切换为深色主题',
      onClick: toggleTheme,
    },
    {
      key: 'settings',
      icon: <SettingOutlined />,
      label: '平台基础设施设置',
      onClick: () => navigate('/admin/settings'),
    },
    { type: 'divider' as const },
    {
      key: 'signout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      onClick: onSignOut,
      danger: true,
    },
  ];

  // Format real ARP Credits display without ever fabricating numbers
  const creditsBadgeText = useMemo(() => {
    if (!credits) return '--';
    if (
      typeof credits.remaining === 'number' &&
      typeof credits.limit === 'number'
    ) {
      return `${credits.remaining.toLocaleString()} / ${credits.limit.toLocaleString()}`;
    }
    if (typeof credits.remaining === 'number') {
      return `${credits.remaining.toLocaleString()} ${credits.unit || ''}`.trim();
    }
    if (typeof credits.balance === 'number') {
      return `${credits.balance.toLocaleString()} ${credits.unit || ''}`.trim();
    }
    if (typeof credits.used === 'number' && typeof credits.limit === 'number') {
      return `${credits.used.toLocaleString()} / ${credits.limit.toLocaleString()}`;
    }
    if (typeof credits.used === 'number') {
      return `${credits.used.toLocaleString()} used`;
    }
    return '--';
  }, [credits]);

  return (
    <Layout
      style={{
        minHeight: '100vh',
        height: isCockpitRoute ? '100vh' : undefined,
        overflow: isCockpitRoute ? 'hidden' : undefined,
        background: themeTokens.bg,
        color: themeTokens.textPrimary,
      }}
    >
      {/* ─── Fusion Zero-Sidebar Global Control Header ─────────────────────── */}
      <Header
        style={{
          background: themeTokens.surface,
          borderBottom: `1px solid ${themeTokens.border}`,
          height: 52,
          lineHeight: 'normal',
          padding: '0 12px',
          position: 'sticky',
          top: 0,
          zIndex: 100,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          overflow: 'hidden',
          transition: 'background 0.2s ease, border-color 0.2s ease',
        }}
      >
        {/* Left: Brand + Edition + Collapsible Governance/Ops Dropdown */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            minWidth: 0,
            flexShrink: 0,
          }}
        >
          <div
            onClick={() => navigate('/admin/dashboard')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              cursor: 'pointer',
            }}
          >
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: 7,
                background: isDark ? 'rgba(59,130,246,0.16)' : '#eff6ff',
                border: `1px solid ${isDark ? 'rgba(59,130,246,0.35)' : '#bfdbfe'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: themeTokens.primary,
              }}
            >
              <ThunderboltOutlined style={{ fontSize: 15 }} />
            </div>
            <span
              style={{
                fontWeight: 700,
                fontSize: 14.5,
                letterSpacing: '-0.02em',
                color: themeTokens.textPrimary,
              }}
            >
              OpenARP
            </span>
            <Tag
              style={{
                margin: 0,
                fontSize: 10,
                fontWeight: 600,
                padding: '0 6px',
                lineHeight: '18px',
                background: isDark
                  ? 'rgba(99, 102, 241, 0.14)'
                  : 'rgba(37, 99, 235, 0.08)',
                color: themeTokens.primary,
                border: `1px solid ${isDark ? 'rgba(99, 102, 241, 0.35)' : 'rgba(37, 99, 235, 0.25)'}`,
              }}
            >
              Fusion
            </Tag>
          </div>

          {/* Edition Switcher */}
          <Dropdown menu={{ items: editionMenuItems }} trigger={['click']}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '3px 8px',
                borderRadius: 6,
                background: themeTokens.surfaceSecondary,
                border: `1px solid ${themeTokens.border}`,
                fontSize: 11,
                color: EDITIONS_MAP[edition].tagColor,
                fontWeight: 600,
                cursor: 'pointer',
                userSelect: 'none',
              }}
              title="切换 OpenARP 版本视图"
            >
              <span>{EDITIONS_MAP[edition].badge}</span>
              <DownOutlined style={{ fontSize: 9, opacity: 0.7 }} />
            </div>
          </Dropdown>

          {/* Collapsible Platform Governance / Operations Dropdown */}
          <Dropdown
            menu={{ items: governanceMenuItems }}
            trigger={['click']}
            placement="bottomLeft"
          >
            <Button
              size="small"
              icon={<ControlOutlined />}
              style={{
                height: 30,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                background: activeGovernanceItem
                  ? isDark
                    ? 'rgba(59, 130, 246, 0.15)'
                    : '#eff6ff'
                  : themeTokens.surfaceSecondary,
                borderColor: activeGovernanceItem
                  ? themeTokens.primary
                  : themeTokens.border,
                color: activeGovernanceItem
                  ? themeTokens.primary
                  : themeTokens.textPrimary,
                fontSize: 12,
                fontWeight: 500,
              }}
            >
              <span>
                {activeGovernanceItem
                  ? activeGovernanceItem.label.split(' ')[0]
                  : '平台治理/运维'}
              </span>
              <DownOutlined style={{ fontSize: 9, opacity: 0.75 }} />
            </Button>
          </Dropdown>
        </div>

        {/* Center: 3-State Core Perspective Switcher */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: themeTokens.surfaceSecondary,
            padding: 3,
            borderRadius: 8,
            border: `1px solid ${themeTokens.border}`,
            gap: 2,
          }}
        >
          {CORE_PERSPECTIVES.map((tab) => {
            const isActive = activePerspective === tab.key;
            return (
              <div
                key={tab.key}
                onClick={() => navigate(tab.key)}
                style={{
                  padding: '4px 10px',
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: isActive ? 600 : 500,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  userSelect: 'none',
                  transition: 'all 0.15s ease',
                  background: isActive ? themeTokens.surface : 'transparent',
                  color: isActive
                    ? themeTokens.textPrimary
                    : themeTokens.textSecondary,
                  boxShadow: isActive
                    ? isDark
                      ? '0 1px 4px rgba(0, 0, 0, 0.45)'
                      : '0 1px 3px rgba(0, 0, 0, 0.08)'
                    : 'none',
                  border: isActive
                    ? `1px solid ${themeTokens.border}`
                    : '1px solid transparent',
                }}
              >
                {tab.label}
              </div>
            );
          })}
        </div>

        {/* Right: ⌘K Semantic SQL + ABAC Persona Switcher + Real ARP Credits + Theme + User */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexShrink: 0,
          }}
        >
          {/* ⌘K Semantic SQL Trigger */}
          <Button
            size="small"
            icon={<SearchOutlined />}
            onClick={() => setIsCommandPaletteOpen(true)}
            style={{
              height: 28,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              background: themeTokens.surfaceSecondary,
              borderColor: themeTokens.border,
              color: themeTokens.textPrimary,
              fontSize: 11.5,
              padding: '0 8px',
            }}
          >
            <span>SQL</span>
            <span
              style={{
                fontSize: 10,
                fontFamily: 'monospace',
                padding: '0 4px',
                lineHeight: '15px',
                borderRadius: 4,
                background: themeTokens.surface,
                border: `1px solid ${themeTokens.border}`,
                color: themeTokens.textSecondary,
              }}
            >
              ⌘K
            </span>
          </Button>

          {/* Global Real-time ABAC Identity Perspective Switcher (Compact Dropdown) */}
          <Dropdown
            trigger={['click']}
            menu={{
              selectedKeys: [persona],
              items: PERSONA_OPTIONS.map((p) => ({
                key: p.value,
                label: (
                  <Space size={6}>
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: p.tagColor,
                        display: 'inline-block',
                      }}
                    />
                    <span style={{ fontWeight: persona === p.value ? 600 : 400 }}>
                      {p.label}
                    </span>
                  </Space>
                ),
                onClick: () => handlePersonaChange(p.value),
              })),
            }}
          >
            <div
              style={{
                height: 28,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                background: themeTokens.surfaceSecondary,
                border: `1px solid ${themeTokens.border}`,
                borderRadius: 6,
                padding: '0 8px',
                cursor: 'pointer',
                fontSize: 11.5,
                userSelect: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              <SafetyCertificateOutlined
                style={{
                  color:
                    PERSONA_OPTIONS.find((p) => p.value === persona)
                      ?.tagColor || themeTokens.primary,
                  fontSize: 12,
                }}
              />
              <span style={{ color: themeTokens.textSecondary }}>ABAC:</span>
              <span style={{ fontWeight: 600, color: themeTokens.textPrimary }}>
                {PERSONA_OPTIONS.find((p) => p.value === persona)?.label || persona}
              </span>
              <DownOutlined style={{ fontSize: 9, opacity: 0.7 }} />
            </div>
          </Dropdown>

          {/* Real ARP Credits Status Badge */}
          <div
            onClick={loadCredits}
            style={{
              height: 28,
              padding: '0 8px',
              borderRadius: 6,
              background: themeTokens.surfaceSecondary,
              border: `1px solid ${themeTokens.border}`,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: 'pointer',
              fontSize: 11.5,
              color: themeTokens.textPrimary,
              userSelect: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            <WalletOutlined
              style={{
                color: credits ? '#10b981' : themeTokens.textTertiary,
                fontSize: 12,
              }}
            />
            <span
              style={{
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
                color: credits
                  ? themeTokens.textPrimary
                  : themeTokens.textTertiary,
              }}
            >
              {creditsLoading ? '...' : creditsBadgeText}
            </span>
          </div>

          {/* Theme Switcher */}
          <Tooltip title={isDark ? '切换为浅色主题' : '切换为深色主题'}>
            <div
              onClick={toggleTheme}
              style={{
                width: 30,
                height: 30,
                borderRadius: 6,
                background: themeTokens.surfaceSecondary,
                border: `1px solid ${themeTokens.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: themeTokens.textSecondary,
              }}
            >
              {isDark ? (
                <SunOutlined style={{ fontSize: 13 }} />
              ) : (
                <MoonOutlined style={{ fontSize: 13 }} />
              )}
            </div>
          </Tooltip>

          {/* User Dropdown */}
          <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '2px 6px 2px 2px',
                borderRadius: 999,
                cursor: 'pointer',
                border: `1px solid ${themeTokens.border}`,
                background: themeTokens.surfaceSecondary,
              }}
            >
              <Avatar
                size={24}
                icon={<UserOutlined />}
                style={{
                  background: themeTokens.primary,
                  color: '#ffffff',
                  fontSize: 12,
                }}
              >
                {(currentUser?.username || 'R')[0]?.toUpperCase()}
              </Avatar>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 500,
                  color: themeTokens.textPrimary,
                  maxWidth: 84,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {currentUser?.username || 'root'}
              </span>
              <DownOutlined
                style={{ fontSize: 9, color: themeTokens.textSecondary }}
              />
            </div>
          </Dropdown>
        </div>
      </Header>

      {/* ─── Full-Width Content Viewport ───────────────────────────────────── */}
      <Content
        style={
          isCockpitRoute
            ? {
                padding: '12px 16px',
                background: themeTokens.bg,
                height: 'calc(100vh - 56px)',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                minHeight: 0,
              }
            : {
                padding: '20px 24px 28px',
                background: themeTokens.bg,
                minHeight: 'calc(100vh - 56px)',
              }
        }
      >
        {children}
      </Content>

      {/* Command Palette & Semantic SQL + MCP Audit (⌘K) */}
      <CommandPaletteModal
        open={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
      />
    </Layout>
  );
}
export default PlatformLayout;
