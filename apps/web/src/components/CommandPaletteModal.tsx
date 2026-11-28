import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Modal, Input, Tag } from 'antd';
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
  FileAddOutlined,
  RadarChartOutlined,
  ExportOutlined,
  ArrowRightOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';
import { useNavigate } from 'react-router-dom';

interface CommandItem {
  id: string;
  category: 'NAVIGATION' | 'ACTIONS';
  title: string;
  description?: string;
  icon: React.ReactNode;
  shortcut?: string;
  action: () => void;
}

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onOpenGenerativeOrder?: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  onClose,
  onOpenGenerativeOrder,
}) => {
  const { isDark } = useTheme();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<any>(null);

  const commandItems: CommandItem[] = useMemo(() => [
    {
      id: 'nav-dashboard',
      category: 'NAVIGATION',
      title: 'Cockpit',
      description: 'Real-time enterprise operations & proactive perception',
      icon: <DashboardOutlined style={{ color: '#3b82f6' }} />,
      shortcut: 'G D',
      action: () => { navigate('/admin/dashboard'); onClose(); },
    },
    {
      id: 'nav-operations',
      category: 'NAVIGATION',
      title: 'Operations',
      description: 'Multi-agent collaborative workflows & ledgers',
      icon: <ShopOutlined style={{ color: '#10b981' }} />,
      shortcut: 'G O',
      action: () => { navigate('/admin/operations'); onClose(); },
    },
    {
      id: 'nav-skills',
      category: 'NAVIGATION',
      title: 'Skills Hub',
      description: 'Domain skill repository & AI distillation factory',
      icon: <ThunderboltOutlined style={{ color: '#f59e0b' }} />,
      shortcut: 'G S',
      action: () => { navigate('/admin/skills'); onClose(); },
    },
    {
      id: 'nav-mesh',
      category: 'NAVIGATION',
      title: 'Domains & Mesh',
      description: 'Dynamic topology entities & domain data mesh',
      icon: <DatabaseOutlined style={{ color: '#8b5cf6' }} />,
      shortcut: 'G M',
      action: () => { navigate('/admin/mesh'); onClose(); },
    },
    {
      id: 'nav-blueprints',
      category: 'NAVIGATION',
      title: 'Blueprints Studio',
      description: 'Agentic cross-department enterprise architecture evolution',
      icon: <BranchesOutlined style={{ color: '#06b6d4' }} />,
      shortcut: 'G B',
      action: () => { navigate('/admin/blueprints'); onClose(); },
    },
    {
      id: 'nav-audit',
      category: 'NAVIGATION',
      title: 'Audit Logs',
      description: 'End-to-end immutable audit trail and traceability',
      icon: <SafetyCertificateOutlined style={{ color: '#ec4899' }} />,
      shortcut: 'G A',
      action: () => { navigate('/admin/audit'); onClose(); },
    },
    {
      id: 'nav-models',
      category: 'NAVIGATION',
      title: 'LLM Models',
      description: 'Multi-provider LLM routing, fallback & token governance',
      icon: <RobotOutlined style={{ color: '#8b5cf6' }} />,
      shortcut: 'G L',
      action: () => { navigate('/admin/models'); onClose(); },
    },
    {
      id: 'nav-mcp',
      category: 'NAVIGATION',
      title: 'MCP Hub',
      description: 'Model Context Protocol connections & tool aggregation',
      icon: <ApiOutlined style={{ color: '#06b6d4' }} />,
      shortcut: 'G P',
      action: () => { navigate('/admin/mcp'); onClose(); },
    },
    {
      id: 'nav-data-sources',
      category: 'NAVIGATION',
      title: 'Data Sources',
      description: 'Heterogeneous connection pool & real-time CDC pipelines',
      icon: <CloudServerOutlined style={{ color: '#10b981' }} />,
      shortcut: 'G X',
      action: () => { navigate('/admin/data-sources'); onClose(); },
    },
    {
      id: 'nav-users',
      category: 'NAVIGATION',
      title: 'Users & Access',
      description: 'Enterprise members, ABAC dynamic policy & human-in-the-loop gates',
      icon: <TeamOutlined style={{ color: '#2563eb' }} />,
      shortcut: 'G U',
      action: () => { navigate('/admin/users'); onClose(); },
    },
    {
      id: 'nav-settings',
      category: 'NAVIGATION',
      title: 'Settings',
      description: 'Local storage engine & system infrastructure',
      icon: <SettingOutlined style={{ color: '#9ca3af' }} />,
      action: () => { navigate('/admin/settings'); onClose(); },
    },
    {
      id: 'act-new-order',
      category: 'ACTIONS',
      title: 'New Collaborative Order (AI Intent)',
      description: 'Rapid natural-language order entry with automatic entity linking',
      icon: <FileAddOutlined style={{ color: '#3b82f6' }} />,
      shortcut: '↵',
      action: () => {
        onClose();
        if (onOpenGenerativeOrder) {
          onOpenGenerativeOrder();
        } else {
          window.dispatchEvent(new CustomEvent('open-order-modal'));
        }
      },
    },
    {
      id: 'act-perception',
      category: 'ACTIONS',
      title: 'Trigger AI Perception Inference',
      description: 'Initiate raw material volatility and supply chain resilience inference',
      icon: <RadarChartOutlined style={{ color: '#f59e0b' }} />,
      action: () => { navigate('/admin/dashboard'); onClose(); },
    },
  ], [navigate, onClose, onOpenGenerativeOrder]);

  const filteredItems = useMemo(() => {
    if (!query.trim()) return commandItems;
    const q = query.toLowerCase();
    return commandItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.description && item.description.toLowerCase().includes(q))
    );
  }, [commandItems, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [filteredItems]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
    }
  }, [open]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredItems.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % Math.max(1, filteredItems.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        filteredItems[selectedIndex].action();
      }
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      closable={false}
      width={560}
      centered
      styles={{
        content: {
          padding: 0,
          background: isDark ? '#19191c' : '#ffffff',
          borderRadius: 10,
          border: isDark ? '1px solid #27272a' : '1px solid #e4e4e7',
          boxShadow: isDark ? '0 20px 50px rgba(0, 0, 0, 0.65)' : '0 20px 50px rgba(0, 0, 0, 0.15)',
          overflow: 'hidden',
        },
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {/* Search Input Bar (Twenty style) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            padding: '14px 18px',
            borderBottom: isDark ? '1px solid #242427' : '1px solid #e4e4e7',
            gap: 12,
          }}
        >
          <SearchOutlined style={{ fontSize: 16, color: '#71717a' }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a command or search..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: isDark ? '#f4f4f5' : '#18181b',
              fontSize: 14,
              fontFamily: 'inherit',
            }}
          />
          <Tag
            style={{
              margin: 0,
              fontSize: 10,
              background: isDark ? '#222225' : '#f4f4f5',
              borderColor: isDark ? '#2e2e33' : '#e4e4e7',
              color: '#71717a',
              borderRadius: 4,
            }}
          >
            ESC to close
          </Tag>
        </div>

        {/* Results List */}
        <div style={{ maxHeight: 380, overflowY: 'auto', padding: '8px' }}>
          {filteredItems.length === 0 ? (
            <div style={{ padding: '36px 16px', textAlign: 'center', color: '#71717a', fontSize: 13 }}>
              No commands found for "{query}"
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
                    background: isSelected ? (isDark ? '#27272a' : '#f4f4f5') : 'transparent',
                    transition: 'all 0.12s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 6,
                        background: isDark ? '#202024' : '#f4f4f5',
                        border: isDark ? '1px solid #2b2b30' : '1px solid #e4e4e7',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 14,
                      }}
                    >
                      {item.icon}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 500,
                          color: isSelected ? (isDark ? '#ffffff' : '#18181b') : (isDark ? '#f4f4f5' : '#27272a'),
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
                            color: isSelected ? (isDark ? '#9ca3af' : '#64748b') : '#71717a',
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

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {item.shortcut && (
                      <span
                        style={{
                          fontSize: 11,
                          fontFamily: 'monospace',
                          background: isDark ? '#202024' : '#f4f4f5',
                          border: isDark ? '1px solid #2c2c31' : '1px solid #e4e4e7',
                          color: '#71717a',
                          padding: '1px 6px',
                          borderRadius: 4,
                        }}
                      >
                        {item.shortcut}
                      </span>
                    )}
                    {isSelected && (
                      <ArrowRightOutlined style={{ fontSize: 11, color: isDark ? '#3b82f6' : '#2563eb' }} />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer (Twenty style) */}
        <div
          style={{
            padding: '8px 16px',
            borderTop: isDark ? '1px solid #242427' : '1px solid #e4e4e7',
            background: isDark ? '#151518' : '#f7f7f8',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 11.5,
            color: '#71717a',
          }}
        >
          <div style={{ display: 'flex', gap: 12 }}>
            <span><kbd style={{ background: isDark ? '#222225' : '#ffffff', padding: '1px 4px', borderRadius: 3, border: isDark ? '1px solid #2e2e33' : '1px solid #e4e4e7' }}>↑↓</kbd> Navigate</span>
            <span><kbd style={{ background: isDark ? '#222225' : '#ffffff', padding: '1px 4px', borderRadius: 3, border: isDark ? '1px solid #2e2e33' : '1px solid #e4e4e7' }}>↵</kbd> Select</span>
          </div>
          <span>Command Mode</span>
        </div>
      </div>
    </Modal>
  );
};
