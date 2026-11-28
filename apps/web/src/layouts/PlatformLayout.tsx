import React, { useState, useMemo, useEffect } from 'react';
import { Layout, Button, Typography, Tag, Space, Avatar, Dropdown, Tooltip, message, Badge } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  DashboardOutlined,
  DatabaseOutlined,
  ApartmentOutlined,
  ThunderboltOutlined,
  UserOutlined,
  SettingOutlined,
  LogoutOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  SunOutlined,
  MoonOutlined,
  BellOutlined,
  SearchOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  BranchesOutlined,
  AppstoreOutlined,
  PlusOutlined,
  ApiOutlined,
  CloudServerOutlined,
  RobotOutlined,
  TeamOutlined,
  DownOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';
import { GenerativeOrderModal } from '../components/GenerativeOrderModal';
import { CommandPaletteModal } from '../components/CommandPaletteModal';
import { OpenArpEdition, EDITIONS_MAP, getStoredEdition, setStoredEdition } from '../utils/edition';

const { Header, Sider, Content } = Layout;
const { Title, Text } = Typography;

interface NavItem {
  key: string;
  label: string;
  sublabel?: string;
  icon: React.ReactNode;
  category: 'WORKSPACE' | 'PLATFORM';
  editions: OpenArpEdition[];
}

const NAV_ITEMS: NavItem[] = [
  // ─── Community Edition (CE) Baseline ───
  { key: '/admin/operations', label: 'AI Workbench', sublabel: 'Chat & Semantic CRUD', icon: <ShopOutlined />, category: 'WORKSPACE', editions: ['ce', 'ee', 'saas'] },
  { key: '/admin/blueprints', label: 'Blueprint Studio', sublabel: 'Domain Modeling (MDL)', icon: <BranchesOutlined />, category: 'WORKSPACE', editions: ['ce', 'ee', 'saas'] },
  { key: '/admin/models', label: 'LLM Models', sublabel: 'Multi-Provider Routing', icon: <RobotOutlined />, category: 'PLATFORM', editions: ['ce', 'ee', 'saas'] },
  { key: '/admin/settings', label: 'Settings', sublabel: 'Infrastructure & Storage', icon: <SettingOutlined />, category: 'PLATFORM', editions: ['ce', 'ee', 'saas'] },

  // ─── Enterprise Edition (EE) Extensions ───
  { key: '/admin/dashboard', label: 'Executive Cockpit', sublabel: 'Operations & Perception', icon: <DashboardOutlined />, category: 'WORKSPACE', editions: ['ee', 'saas'] },
  { key: '/admin/skills', label: 'Skills Hub', sublabel: 'Domain Skill Distillation', icon: <ThunderboltOutlined />, category: 'WORKSPACE', editions: ['ee', 'saas'] },
  { key: '/admin/mesh', label: 'Domains Mesh', sublabel: 'Topology Entity Mesh', icon: <DatabaseOutlined />, category: 'WORKSPACE', editions: ['ee', 'saas'] },
  { key: '/admin/audit', label: 'Audit Logs', sublabel: 'Immutable Evidence', icon: <SafetyCertificateOutlined />, category: 'WORKSPACE', editions: ['ee', 'saas'] },
  { key: '/admin/mcp', label: 'MCP Hub', sublabel: 'External Protocol & Tools', icon: <ApiOutlined />, category: 'PLATFORM', editions: ['ee', 'saas'] },
  { key: '/admin/data-sources', label: 'Data Sources', sublabel: 'Heterogeneous Connectors', icon: <CloudServerOutlined />, category: 'PLATFORM', editions: ['ee', 'saas'] },
  { key: '/admin/users', label: 'Users & Access', sublabel: 'Accounts & ABAC Policy', icon: <TeamOutlined />, category: 'PLATFORM', editions: ['ee', 'saas'] },
];

interface PlatformLayoutProps {
  currentUser: any;
  onSignOut: () => void;
  children: React.ReactNode;
}

export function PlatformLayout({ currentUser, onSignOut, children }: PlatformLayoutProps) {
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  // Dynamic Twenty Theme Tokens
  const themeTokens = useMemo(() => {
    return {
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
    };
  }, [isDark]);

  // Sidebar collapse state
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('openarp_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('openarp_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  // Generative Order Modal State
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [orderModalPrompt, setOrderModalPrompt] = useState('Create a sales order for Grand Technology: 20 tons of #1 High-Purity Cathode Copper at $48,000/ton, delivery next Friday to Kunshan plant');

  // Command Palette State (Twenty ⌘K)
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  // Edition state (CE by default for open-source single-user mode)
  const [edition, setEdition] = useState<OpenArpEdition>(() => getStoredEdition());

  const handleSwitchEdition = (newEd: OpenArpEdition) => {
    setEdition(newEd);
    setStoredEdition(newEd);
    message.success({
      content: `已成功切换为 [${EDITIONS_MAP[newEd].name}]，功能视图已动态更新`,
      duration: 3,
    });
    // Check if current route is allowed in new edition
    const allowedKeys = NAV_ITEMS.filter((i) => i.editions.includes(newEd)).map((i) => i.key);
    const isCurrentAllowed = allowedKeys.some((k) => location.pathname === k || location.pathname.startsWith(k));
    if (!isCurrentAllowed) {
      navigate('/admin/operations');
    }
  };

  const visibleNavItems = useMemo(() => {
    return NAV_ITEMS.filter((i) => i.editions.includes(edition));
  }, [edition]);

  // Active path matcher
  const activeKey = useMemo(() => {
    const item = visibleNavItems.find((i) => location.pathname === i.key || (i.key !== '/admin' && location.pathname.startsWith(i.key)));
    return item?.key || (edition === 'ce' ? '/admin/operations' : '/admin/dashboard');
  }, [location.pathname, visibleNavItems, edition]);

  const activeItem = useMemo(() => {
    return visibleNavItems.find((i) => i.key === activeKey) || visibleNavItems[0];
  }, [activeKey, visibleNavItems]);

  // Trigger Generative Order Entry
  const triggerOrderEntry = (promptText?: string) => {
    const p = promptText || 'Create a sales order for Grand Technology: 20 tons of #1 High-Purity Cathode Copper at $48,000/ton, delivery next Friday to Kunshan plant';
    setOrderModalPrompt(p);
    setIsOrderModalOpen(true);
    message.loading({ content: 'Agent is parsing intent and resolving customer & material entities...', duration: 0.6 });
  };

  useEffect(() => {
    const handleOpenOrder = (e: any) => {
      triggerOrderEntry(e?.detail?.prompt);
    };
    window.addEventListener('open-order-modal', handleOpenOrder);
    return () => window.removeEventListener('open-order-modal', handleOpenOrder);
  }, []);

  // Global ⌘K keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const editionMenuItems = [
    {
      key: 'ce',
      label: (
        <div style={{ padding: '4px 2px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: '#10b981' }}>
            <span>🌱 开源社区版 (CE)</span>
            {edition === 'ce' && <Tag color="success" style={{ fontSize: 10, lineHeight: '16px', padding: '0 4px', margin: 0 }}>当前版本</Tag>}
          </div>
          <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>单用户 / 蓝图设计(MDL) / AI 自然语言 CRUD</div>
        </div>
      ),
      onClick: () => handleSwitchEdition('ce'),
    },
    {
      key: 'ee',
      label: (
        <div style={{ padding: '4px 2px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: '#3b82f6' }}>
            <span>⚡ 商业企业版 (EE)</span>
            {edition === 'ee' && <Tag color="processing" style={{ fontSize: 10, lineHeight: '16px', padding: '0 4px', margin: 0 }}>当前版本</Tag>}
          </div>
          <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>多组织层级 / RBAC+ABAC 权限 / 外部数据总线 / 审计</div>
        </div>
      ),
      onClick: () => handleSwitchEdition('ee'),
    },
    {
      key: 'saas',
      label: (
        <div style={{ padding: '4px 2px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: '#f59e0b' }}>
            <span>☁️ 云端多租户版 (SaaS)</span>
            {edition === 'saas' && <Tag color="warning" style={{ fontSize: 10, lineHeight: '16px', padding: '0 4px', margin: 0 }}>当前版本</Tag>}
          </div>
          <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>多租户弹性隔离 / 托管算力网关 / 行业蓝图市场</div>
        </div>
      ),
      onClick: () => handleSwitchEdition('saas'),
    },
  ];

  const userMenuItems = [
    {
      key: 'user-info',
      disabled: true,
      label: (
        <div style={{ padding: '4px 0', borderBottom: `1px solid ${themeTokens.border}`, marginBottom: 4 }}>
          <div style={{ fontWeight: 600, color: themeTokens.textPrimary }}>{currentUser?.username || 'Root Admin'}</div>
          <div style={{ fontSize: 11, color: themeTokens.textSecondary }}>{currentUser?.email || 'admin@openarp.io'}</div>
        </div>
      ),
    },
    {
      key: 'toggle-theme',
      icon: isDark ? <SunOutlined /> : <MoonOutlined />,
      label: isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme',
      onClick: toggleTheme,
    },
    { key: 'settings', icon: <SettingOutlined />, label: 'Settings', onClick: () => navigate('/admin/settings') },
    { type: 'divider' as const },
    { key: 'signout', icon: <LogoutOutlined />, label: 'Sign Out', onClick: onSignOut, danger: true },
  ];

  const workspaceNav = useMemo(() => visibleNavItems.filter((i) => i.category === 'WORKSPACE'), [visibleNavItems]);
  const platformNav = useMemo(() => visibleNavItems.filter((i) => i.category === 'PLATFORM'), [visibleNavItems]);

  return (
    <Layout style={{ minHeight: '100vh', background: themeTokens.bg, color: themeTokens.textPrimary }}>
      {/* ─── Left Twenty CRM Sidebar Drawer ───────────────────────────── */}
      <Sider
        width={236}
        collapsedWidth={64}
        collapsed={collapsed}
        trigger={null}
        style={{
          background: themeTokens.surfaceSecondary,
          borderRight: `1px solid ${themeTokens.border}`,
          height: '100vh',
          position: 'sticky',
          top: 0,
          left: 0,
          zIndex: 100,
          display: 'flex',
          flexDirection: 'column',
          userSelect: 'none',
          transition: 'background 0.2s ease, border-color 0.2s ease',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          {/* Workspace Switcher Header (Twenty style) */}
          <div
            style={{
              height: 52,
              padding: collapsed ? '0 16px' : '0 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'space-between',
              borderBottom: `1px solid ${themeTokens.borderSubtle}`,
            }}
          >
            <div
              onClick={() => navigate('/admin/dashboard')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                cursor: 'pointer',
                minWidth: 0,
              }}
            >
              {/* Workspace Badge / Monogram */}
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 6,
                  background: themeTokens.surfaceElevated,
                  border: `1px solid ${themeTokens.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: themeTokens.primary,
                  fontWeight: 700,
                  fontSize: 14,
                  flexShrink: 0,
                  boxShadow: isDark ? '0 1px 3px rgba(0, 0, 0, 0.2)' : '0 1px 2px rgba(0, 0, 0, 0.05)',
                }}
              >
                <ThunderboltOutlined style={{ fontSize: 15 }} />
              </div>

              {!collapsed && (
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span
                      style={{
                        fontWeight: 600,
                        fontSize: 13.5,
                        color: themeTokens.textPrimary,
                        letterSpacing: '-0.02em',
                        lineHeight: 1.2,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      OpenARP
                    </span>
                    <Dropdown menu={{ items: editionMenuItems }} trigger={['click']}>
                      <span
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          fontSize: 10,
                          padding: '1px 6px',
                          background: isDark ? 'rgba(255,255,255,0.06)' : '#f4f4f5',
                          color: EDITIONS_MAP[edition].tagColor,
                          borderRadius: 4,
                          border: `1px solid ${EDITIONS_MAP[edition].tagColor}40`,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                          fontWeight: 500,
                        }}
                        title="点击快速切换系统版本 (Switch Edition)"
                      >
                        {EDITIONS_MAP[edition].badge}
                        <DownOutlined style={{ fontSize: 8, opacity: 0.7 }} />
                      </span>
                    </Dropdown>
                  </div>
                </div>
              )}
            </div>

            {!collapsed && (
              <div
                onClick={toggleSidebar}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 4,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: themeTokens.textSecondary,
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = themeTokens.activeItemBg;
                  e.currentTarget.style.color = themeTokens.textPrimary;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = themeTokens.textSecondary;
                }}
                title="Collapse sidebar"
              >
                <MenuFoldOutlined style={{ fontSize: 13 }} />
              </div>
            )}
          </div>

          {/* Quick Search Trigger (Twenty Signature ⌘K) */}
          <div style={{ padding: collapsed ? '12px 10px 8px' : '10px 10px 6px' }}>
            {collapsed ? (
              <Tooltip title="Quick search (⌘K)" placement="right">
                <div
                  onClick={() => setIsCommandPaletteOpen(true)}
                  style={{
                    width: 44,
                    height: 32,
                    margin: '0 auto',
                    borderRadius: 6,
                    background: themeTokens.surface,
                    border: `1px solid ${themeTokens.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: themeTokens.textSecondary,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = themeTokens.hoverItemBg;
                    e.currentTarget.style.borderColor = themeTokens.primary;
                    e.currentTarget.style.color = themeTokens.textPrimary;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = themeTokens.surface;
                    e.currentTarget.style.borderColor = themeTokens.border;
                    e.currentTarget.style.color = themeTokens.textSecondary;
                  }}
                >
                  <SearchOutlined style={{ fontSize: 14 }} />
                </div>
              </Tooltip>
            ) : (
              <div
                onClick={() => setIsCommandPaletteOpen(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '6px 10px',
                  borderRadius: 6,
                  background: themeTokens.surface,
                  border: `1px solid ${themeTokens.border}`,
                  cursor: 'pointer',
                  color: themeTokens.textSecondary,
                  fontSize: 12.5,
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = themeTokens.hoverItemBg;
                  e.currentTarget.style.borderColor = themeTokens.border;
                  e.currentTarget.style.color = themeTokens.textPrimary;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = themeTokens.surface;
                  e.currentTarget.style.borderColor = themeTokens.border;
                  e.currentTarget.style.color = themeTokens.textSecondary;
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <SearchOutlined style={{ fontSize: 13 }} />
                  <span>Search...</span>
                </div>
                <span
                  style={{
                    fontSize: 10,
                    fontFamily: 'monospace',
                    padding: '1px 5px',
                    borderRadius: 4,
                    background: themeTokens.surfaceSecondary,
                    border: `1px solid ${themeTokens.border}`,
                    color: themeTokens.textSecondary,
                  }}
                >
                  ⌘K
                </span>
              </div>
            )}
          </div>

          {/* Navigation Links (Twenty Grouped Lists) */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '6px 0' }}>
            {/* Section: WORKSPACE */}
            {!collapsed && (
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  color: themeTokens.textTertiary,
                  padding: '8px 14px 4px',
                }}
              >
                Workspace
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {workspaceNav.map((item) => {
                const isActive = activeKey === item.key;
                return (
                  <Tooltip key={item.key} title={collapsed ? item.label : ''} placement="right">
                    <div
                      onClick={() => navigate(item.key)}
                      style={{
                        height: 32,
                        margin: '1px 8px',
                        padding: collapsed ? '0' : '0 10px',
                        borderRadius: 6,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: collapsed ? 'center' : 'flex-start',
                        gap: 10,
                        cursor: 'pointer',
                        background: isActive ? themeTokens.activeItemBg : 'transparent',
                        color: isActive ? themeTokens.textPrimary : themeTokens.textSecondary,
                        fontWeight: isActive ? 600 : 400,
                        fontSize: 13,
                        transition: 'all 0.12s ease',
                      }}
                      onMouseEnter={(e) => {
                        if (!isActive) {
                          e.currentTarget.style.background = themeTokens.hoverItemBg;
                          e.currentTarget.style.color = themeTokens.textPrimary;
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isActive) {
                          e.currentTarget.style.background = 'transparent';
                          e.currentTarget.style.color = themeTokens.textSecondary;
                        }
                      }}
                    >
                      <span
                        style={{
                          fontSize: 15,
                          color: isActive ? themeTokens.primary : themeTokens.textSecondary,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {item.icon}
                      </span>
                      {!collapsed && (
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.label}
                        </span>
                      )}
                    </div>
                  </Tooltip>
                );
              })}
            </div>

            {/* Section: PLATFORM */}
            {!collapsed && (
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  color: themeTokens.textTertiary,
                  padding: '16px 14px 4px',
                }}
              >
                Platform
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: collapsed ? 8 : 0 }}>
              {platformNav.map((item) => {
                const isActive = activeKey === item.key;
                return (
                  <Tooltip key={item.key} title={collapsed ? item.label : ''} placement="right">
                    <div
                      onClick={() => navigate(item.key)}
                      style={{
                        height: 32,
                        margin: '1px 8px',
                        padding: collapsed ? '0' : '0 10px',
                        borderRadius: 6,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: collapsed ? 'center' : 'flex-start',
                        gap: 10,
                        cursor: 'pointer',
                        background: isActive ? themeTokens.activeItemBg : 'transparent',
                        color: isActive ? themeTokens.textPrimary : themeTokens.textSecondary,
                        fontWeight: isActive ? 600 : 400,
                        fontSize: 13,
                        transition: 'all 0.12s ease',
                      }}
                      onMouseEnter={(e) => {
                        if (!isActive) {
                          e.currentTarget.style.background = themeTokens.hoverItemBg;
                          e.currentTarget.style.color = themeTokens.textPrimary;
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isActive) {
                          e.currentTarget.style.background = 'transparent';
                          e.currentTarget.style.color = themeTokens.textSecondary;
                        }
                      }}
                    >
                      <span
                        style={{
                          fontSize: 15,
                          color: isActive ? themeTokens.primary : themeTokens.textSecondary,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {item.icon}
                      </span>
                      {!collapsed && (
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.label}
                        </span>
                      )}
                    </div>
                  </Tooltip>
                );
              })}
            </div>
          </div>

          {/* Bottom Sider User Profile Section (Twenty style) */}
          <div
            style={{
              padding: collapsed ? '12px 8px' : '10px 12px',
              borderTop: `1px solid ${themeTokens.borderSubtle}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'space-between',
            }}
          >
            {collapsed ? (
              <Dropdown menu={{ items: userMenuItems }} placement="topRight">
                <Avatar
                  size={32}
                  icon={<UserOutlined />}
                  style={{
                    background: themeTokens.surfaceElevated,
                    border: `1px solid ${themeTokens.border}`,
                    color: themeTokens.textPrimary,
                    cursor: 'pointer',
                  }}
                />
              </Dropdown>
            ) : (
              <>
                <Dropdown menu={{ items: userMenuItems }} placement="topLeft">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '4px 6px',
                      borderRadius: 6,
                      cursor: 'pointer',
                      flex: 1,
                      minWidth: 0,
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = themeTokens.hoverItemBg;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <Avatar
                      size={28}
                      icon={<UserOutlined />}
                      style={{
                        background: themeTokens.primary,
                        color: '#ffffff',
                        fontSize: 13,
                        fontWeight: 600,
                      }}
                    >
                      {(currentUser?.username || 'R')[0]?.toUpperCase()}
                    </Avatar>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 12.5,
                          fontWeight: 500,
                          color: themeTokens.textPrimary,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {currentUser?.username || 'root'}
                      </div>
                      <div style={{ fontSize: 10.5, color: themeTokens.textSecondary, lineHeight: 1.2 }}>
                        {currentUser?.role || 'admin'}
                      </div>
                    </div>
                  </div>
                </Dropdown>

                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Tooltip title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}>
                    <div
                      onClick={toggleTheme}
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 4,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        color: themeTokens.textSecondary,
                        fontSize: 13,
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = themeTokens.hoverItemBg;
                        e.currentTarget.style.color = themeTokens.textPrimary;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                        e.currentTarget.style.color = themeTokens.textSecondary;
                      }}
                    >
                      {isDark ? <SunOutlined /> : <MoonOutlined />}
                    </div>
                  </Tooltip>

                  <Tooltip title="Risk Alerts (1 pending)">
                    <div
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 4,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        color: '#f59e0b',
                        fontSize: 13,
                        position: 'relative',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = themeTokens.hoverItemBg;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      <BellOutlined />
                      <span
                        style={{
                          position: 'absolute',
                          top: 4,
                          right: 4,
                          width: 5,
                          height: 5,
                          borderRadius: '50%',
                          background: '#ef4444',
                        }}
                      />
                    </div>
                  </Tooltip>
                </div>
              </>
            )}
          </div>
        </div>
      </Sider>

      {/* ─── Right Main Column (Header + Content) ────────────────────────── */}
      <Layout style={{ background: themeTokens.bg, minHeight: '100vh', position: 'relative' }}>
        {/* Top Slim Header (Twenty style) */}
        <Header
          style={{
            background: themeTokens.surfaceSecondary,
            borderBottom: `1px solid ${themeTokens.border}`,
            height: 48,
            lineHeight: '48px',
            padding: '0 20px',
            position: 'sticky',
            top: 0,
            zIndex: 90,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            transition: 'background 0.2s ease, border-color 0.2s ease',
          }}
        >
          {/* Breadcrumbs / View Title */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {collapsed && (
              <div
                onClick={toggleSidebar}
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 4,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: themeTokens.textSecondary,
                  marginRight: 4,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = themeTokens.hoverItemBg;
                  e.currentTarget.style.color = themeTokens.textPrimary;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = themeTokens.textSecondary;
                }}
                title="Expand sidebar"
              >
                <MenuUnfoldOutlined style={{ fontSize: 14 }} />
              </div>
            )}
            <span style={{ fontSize: 13, fontWeight: 600, color: themeTokens.textPrimary, letterSpacing: '-0.01em' }}>
              OpenARP
            </span>
            <span style={{ color: themeTokens.textTertiary, fontSize: 12 }}>/</span>
            <span style={{ fontSize: 13, fontWeight: 500, color: themeTokens.textSecondary }}>
              {activeItem.label}
            </span>
          </div>

          {/* Right Action Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {/* Edition Switcher Badge */}
            <Dropdown menu={{ items: editionMenuItems }} trigger={['click']}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '3px 9px',
                  borderRadius: 6,
                  background: isDark ? 'rgba(255, 255, 255, 0.05)' : '#f4f4f5',
                  border: `1px solid ${EDITIONS_MAP[edition].tagColor}50`,
                  fontSize: 11,
                  color: EDITIONS_MAP[edition].tagColor,
                  fontWeight: 600,
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
                title="点击切换 OpenARP 版本视图 (Switch Edition)"
              >
                <span>{EDITIONS_MAP[edition].badge}</span>
                <DownOutlined style={{ fontSize: 9, opacity: 0.8 }} />
              </div>
            </Dropdown>

            {/* Autonomous Brain Indicator */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '3px 8px',
                borderRadius: 9999,
                background: 'rgba(16, 185, 129, 0.1)',
                border: '1px solid rgba(16, 185, 129, 0.2)',
                fontSize: 11,
                color: '#10b981',
                fontWeight: 500,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: '#10b981',
                  boxShadow: '0 0 6px rgba(16, 185, 129, 0.6)',
                }}
              />
              <span>Autonomous Brain Active</span>
            </div>

            {/* Quick Action Button: Generative Order */}
            <Button
              type="primary"
              size="small"
              icon={<PlusOutlined />}
              onClick={() => triggerOrderEntry()}
              style={{
                height: 28,
                fontSize: 12,
                fontWeight: 500,
                background: themeTokens.primary,
                borderColor: themeTokens.primary,
                borderRadius: 6,
                boxShadow: '0 1px 2px rgba(0, 0, 0, 0.08)',
              }}
            >
              New Order
            </Button>

            {/* Theme Switcher Button */}
            <Tooltip title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}>
              <div
                onClick={toggleTheme}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 6,
                  background: themeTokens.surface,
                  border: `1px solid ${themeTokens.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: themeTokens.textSecondary,
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = themeTokens.hoverItemBg;
                  e.currentTarget.style.color = themeTokens.textPrimary;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = themeTokens.surface;
                  e.currentTarget.style.color = themeTokens.textSecondary;
                }}
              >
                {isDark ? <SunOutlined style={{ fontSize: 13 }} /> : <MoonOutlined style={{ fontSize: 13 }} />}
              </div>
            </Tooltip>

            {/* Quick Search Button */}
            <Tooltip title="Command Palette (⌘K)">
              <div
                onClick={() => setIsCommandPaletteOpen(true)}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 6,
                  background: themeTokens.surface,
                  border: `1px solid ${themeTokens.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: themeTokens.textSecondary,
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = themeTokens.hoverItemBg;
                  e.currentTarget.style.color = themeTokens.textPrimary;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = themeTokens.surface;
                  e.currentTarget.style.color = themeTokens.textSecondary;
                }}
              >
                <SearchOutlined style={{ fontSize: 13 }} />
              </div>
            </Tooltip>

            {/* User Dropdown Avatar */}
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
              <Avatar
                size={26}
                icon={<UserOutlined />}
                style={{
                  background: themeTokens.primary,
                  color: '#ffffff',
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                {(currentUser?.username || 'R')[0]?.toUpperCase()}
              </Avatar>
            </Dropdown>
          </div>
        </Header>

        {/* Content View Container */}
        <Content
          style={{
            padding: '20px 24px 28px',
            background: themeTokens.bg,
            minHeight: 'calc(100vh - 48px)',
          }}
        >
          {children}
        </Content>

        {/* Twenty-Style Command Palette (⌘K) */}
        <CommandPaletteModal
          open={isCommandPaletteOpen}
          onClose={() => setIsCommandPaletteOpen(false)}
          onOpenGenerativeOrder={() => triggerOrderEntry()}
        />

        {/* Global Generative Order Modal */}
        <GenerativeOrderModal
          visible={isOrderModalOpen}
          initialPrompt={orderModalPrompt}
          onClose={() => setIsOrderModalOpen(false)}
          onOrderCreated={() => {
            navigate('/admin/operations');
          }}
        />
      </Layout>
    </Layout>
  );
}
