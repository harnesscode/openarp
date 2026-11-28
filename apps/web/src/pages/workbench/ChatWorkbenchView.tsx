import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Typography, Input, Button, Space, Tag, Avatar, Card, Dropdown,
  Tooltip, Popconfirm, message, Spin, Divider, Row, Col, Progress, Table,
} from 'antd';
import {
  SendOutlined, ThunderboltOutlined, PlusOutlined, DeleteOutlined,
  EditOutlined, BulbOutlined, RobotOutlined, UserOutlined,
  CheckCircleOutlined, ExclamationCircleOutlined, SafetyCertificateOutlined,
  FileTextOutlined, ArrowRightOutlined, SyncOutlined, DownOutlined,
  UpOutlined, CopyOutlined, ShareAltOutlined, AudioOutlined,
  AppstoreOutlined, MenuFoldOutlined, MenuUnfoldOutlined,
  DatabaseOutlined, ShopOutlined, DollarOutlined, CodeOutlined,
} from '@ant-design/icons';
import {
  ChatSession, ChatMessage, WorkbenchSkill,
  A2UIOrderPayload, A2UICreditPayload, A2UIProcurementPayload, A2UICollectionPayload,
  SemanticSqlPayload, SemanticCrudPayload,
} from './types';
import { SalesOrderRecord, PurchaseOrderRecord } from '../BusinessOperationsPage';
import { useTheme } from '@openarp/client';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

interface ChatWorkbenchViewProps {
  sessions: ChatSession[];
  currentSessionId: string;
  skills: WorkbenchSkill[];
  onSelectSession: (sessionId: string) => void;
  onCreateNewSession: () => void;
  onDeleteSession: (sessionId: string) => void;
  onRenameSession: (sessionId: string, newTitle: string) => void;
  onClearSessionMessages: (sessionId: string) => void;
  onSendMessage: (sessionId: string, text: string, skill?: WorkbenchSkill) => void;
  onOpenSkillHub: () => void;
  onOpenAiDistiller: (session?: ChatSession) => void;
  onCommitOrderToLedger: (order: SalesOrderRecord) => void;
  onCommitPurchaseToLedger?: (po: PurchaseOrderRecord) => void;
  onSwitchToLedgerView?: () => void;
}

export const ChatWorkbenchView: React.FC<ChatWorkbenchViewProps> = ({
  sessions,
  currentSessionId,
  skills,
  onSelectSession,
  onCreateNewSession,
  onDeleteSession,
  onRenameSession,
  onClearSessionMessages,
  onSendMessage,
  onOpenSkillHub,
  onOpenAiDistiller,
  onCommitOrderToLedger,
  onCommitPurchaseToLedger,
  onSwitchToLedgerView,
}) => {
  const { isDark } = useTheme();
  const themeTokens = useMemo(() => ({
    bg: isDark ? '#111113' : '#fbfbfb',
    surface: isDark ? '#19191c' : '#ffffff',
    surfaceSecondary: isDark ? '#151518' : '#f7f7f8',
    surfaceElevated: isDark ? '#202024' : '#ffffff',
    border: isDark ? '#27272a' : '#e4e4e7',
    borderSubtle: isDark ? '#222225' : '#f1f1f4',
    textPrimary: isDark ? '#f4f4f5' : '#18181b',
    textSecondary: isDark ? '#9ca3af' : '#71717a',
    primary: isDark ? '#3b82f6' : '#2563eb',
    activeBg: isDark ? '#27272a' : '#ececee',
    hoverBg: isDark ? '#1f1f23' : '#f4f4f5',
  }), [isDark]);

  const [inputText, setInputText] = useState('');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [collapsedThinking, setCollapsedThinking] = useState<Record<string, boolean>>({});
  const [activeSlashDropdown, setActiveSlashDropdown] = useState(false);
  const [searchSessionText, setSearchSessionText] = useState('');
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Current active session
  const currentSession = useMemo(() => {
    return sessions.find((s) => s.id === currentSessionId) || sessions[0];
  }, [sessions, currentSessionId]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [currentSession?.messages]);

  // Handle slash command filter
  const slashSkills = useMemo(() => {
    if (!inputText.startsWith('/')) return [];
    const query = inputText.slice(1).toLowerCase();
    return skills.filter(
      (s) => s.command.toLowerCase().includes(query) || s.name.toLowerCase().includes(query)
    );
  }, [inputText, skills]);

  const handleSend = (textToSend?: string, specificSkill?: WorkbenchSkill) => {
    const content = (textToSend || inputText).trim();
    if (!content) return;

    // Check if input is a pure slash command
    let matchedSkill = specificSkill;
    if (!matchedSkill && content.startsWith('/')) {
      const cmd = content.split(' ')[0].toLowerCase();
      matchedSkill = skills.find((s) => s.command.toLowerCase() === cmd);
    }

    onSendMessage(currentSession.id, content, matchedSkill);
    setInputText('');
    setActiveSlashDropdown(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Toggle thinking view
  const toggleThinking = (msgId: string) => {
    setCollapsedThinking((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  // Filter sessions
  const filteredSessions = sessions.filter((s) =>
    s.title.toLowerCase().includes(searchSessionText.toLowerCase()) ||
    s.tag.toLowerCase().includes(searchSessionText.toLowerCase())
  );

  return (
    <div
      style={{
        display: 'flex',
        height: 'calc(100vh - 96px)',
        minHeight: 650,
        background: themeTokens.surface,
        borderRadius: 8,
        border: `1px solid ${themeTokens.border}`,
        overflow: 'hidden',
        boxShadow: isDark ? '0 4px 24px rgba(0, 0, 0, 0.35)' : '0 4px 16px rgba(0, 0, 0, 0.06)',
      }}
    >
      {/* ─── Left Sidebar: Chat History Sessions ────────────────────────────── */}
      <div
        style={{
          width: isSidebarCollapsed ? 0 : 280,
          minWidth: isSidebarCollapsed ? 0 : 280,
          background: themeTokens.surfaceSecondary,
          borderRight: isSidebarCollapsed ? 'none' : `1px solid ${themeTokens.border}`,
          display: 'flex',
          flexDirection: 'column',
          transition: 'all 0.2s ease',
          overflow: 'hidden',
        }}
      >
        {/* Sidebar Header */}
        <div style={{ padding: '14px 12px', borderBottom: `1px solid ${themeTokens.borderSubtle}` }}>
          <Button
            type="primary"
            block
            icon={<PlusOutlined />}
            size="middle"
            style={{
              background: themeTokens.primary,
              borderColor: themeTokens.primary,
              borderRadius: 6,
              fontWeight: 500,
              boxShadow: '0 1px 2px rgba(0, 0, 0, 0.08)',
            }}
            onClick={onCreateNewSession}
          >
            New Collaboration Session
          </Button>

          <Input
            placeholder="Search sessions..."
            size="small"
            value={searchSessionText}
            onChange={(e) => setSearchSessionText(e.target.value)}
            style={{ marginTop: 10, borderRadius: 6, background: themeTokens.surface, borderColor: themeTokens.border, color: themeTokens.textPrimary }}
          />
        </div>

        {/* Sessions List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 8px' }}>
          <div style={{ padding: '4px 8px', fontSize: 11, color: themeTokens.textSecondary, fontWeight: 600, textTransform: 'uppercase' }}>
            Recent Business Sessions ({filteredSessions.length})
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
            {filteredSessions.map((session) => {
              const isSelected = session.id === currentSession.id;
              return (
                <div
                  key={session.id}
                  onClick={() => onSelectSession(session.id)}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    background: isSelected ? themeTokens.activeBg : 'transparent',
                    border: isSelected ? `1px solid ${themeTokens.border}` : '1px solid transparent',
                    transition: 'all 0.12s ease',
                    position: 'relative',
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.background = themeTokens.hoverBg;
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <Text
                      ellipsis
                      style={{
                        color: isSelected ? themeTokens.textPrimary : themeTokens.textSecondary,
                        fontWeight: isSelected ? 600 : 400,
                        fontSize: 13,
                        maxWidth: 180,
                      }}
                    >
                      {session.title}
                    </Text>
                    {isSelected && (
                      <Popconfirm
                        title="Are you sure you want to delete this session?"
                        onConfirm={(e) => {
                          e?.stopPropagation();
                          onDeleteSession(session.id);
                        }}
                        okText="Delete"
                        cancelText="Cancel"
                      >
                        <Button
                          type="text"
                          size="small"
                          danger
                          icon={<DeleteOutlined style={{ fontSize: 12 }} />}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </Popconfirm>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Tag
                      color="blue"
                      style={{
                        margin: 0,
                        fontSize: 10,
                        lineHeight: '16px',
                        padding: '0 4px',
                        borderRadius: 4,
                        border: 'none',
                        background: isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe',
                        color: isDark ? '#38bdf8' : '#0284c7',
                      }}
                    >
                      {session.tag}
                    </Tag>
                    <Text style={{ fontSize: 11, color: themeTokens.textSecondary }}>{session.updatedAt.slice(-5)}</Text>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sidebar Footer */}
        <div style={{ padding: '10px 12px', borderTop: `1px solid ${themeTokens.borderSubtle}`, background: themeTokens.surfaceSecondary }}>
          <Button
            type="text"
            block
            icon={<ThunderboltOutlined style={{ color: themeTokens.primary }} />}
            style={{ color: themeTokens.textSecondary, textAlign: 'left', borderRadius: 6, fontSize: 12.5 }}
            onClick={onOpenSkillHub}
          >
            Open Skill Catalog ({skills.length})
          </Button>
        </div>
      </div>

      {/* ─── Center Main: Conversation Stream ───────────────────────────────── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden', background: themeTokens.bg }}>
        {/* Top Header of Active Session */}
        <div
          style={{
            height: 48,
            padding: '0 16px',
            borderBottom: `1px solid ${themeTokens.border}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: themeTokens.surfaceSecondary,
          }}
        >
          <Space align="center">
            <Button
              type="text"
              icon={isSidebarCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              style={{ color: themeTokens.textSecondary }}
            />
            <Title level={5} style={{ margin: 0, color: themeTokens.textPrimary, fontWeight: 600 }}>
              {currentSession.title}
            </Title>
            <Tag color="cyan" style={{ borderRadius: 10, border: 'none', background: isDark ? 'rgba(6, 182, 212, 0.2)' : '#e0f2fe', color: isDark ? '#38bdf8' : '#0284c7' }}>
              {currentSession.tag}
            </Tag>
          </Space>

          <Space>
            <Tooltip title="Deep AI session analysis to extract and distill standardized skills">
              <Button
                type="dashed"
                size="small"
                icon={<BulbOutlined style={{ color: '#c084fc' }} />}
                style={{
                  borderRadius: 6,
                  borderColor: 'rgba(168, 85, 247, 0.4)',
                  color: '#e9d5ff',
                  background: 'rgba(168, 85, 247, 0.1)',
                }}
                onClick={() => onOpenAiDistiller(currentSession)}
              >
                ✨ Distill to Skill
              </Button>
            </Tooltip>

            <Popconfirm
              title="Are you sure you want to clear current session history?"
              onConfirm={() => onClearSessionMessages(currentSession.id)}
              okText="Clear"
              cancelText="Cancel"
            >
              <Button size="small" type="text" style={{ color: '#94a3b8' }}>
                Clear History
              </Button>
            </Popconfirm>
          </Space>
        </div>

        {/* Messages Feed */}
        <div
          ref={chatScrollRef}
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '24px 28px',
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
          }}
        >
          {currentSession.messages.length === 0 ? (
            <div style={{ margin: 'auto', textAlign: 'center', maxWidth: 480, padding: 24 }}>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 16,
                  background: 'linear-gradient(135deg, #6366f1 0%, #06b6d4 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 28,
                  margin: '0 auto 16px',
                }}
              >
                🤖
              </div>
              <Title level={4} style={{ color: '#f8fafc', margin: '0 0 8px' }}>
                OpenARP Business Collaboration Workbench
              </Title>
              <Paragraph style={{ color: '#94a3b8', fontSize: 13 }}>
                Empowered by generative NLP to create orders, audit customer credit risks, execute Pareto vendor procurement, and automate collection workflows.
                Type <code>/</code> below to summon business skills or chat freely.
              </Paragraph>
              <Space wrap style={{ justifyContent: 'center' }}>
                {skills.slice(0, 3).map((s) => (
                  <Button
                    key={s.id}
                    size="small"
                    style={{
                      background: isDark ? 'var(--openarp-surface-secondary)' : '#ffffff',
                      borderColor: 'var(--openarp-border)',
                      color: isDark ? '#93c5fd' : '#2563eb',
                      borderRadius: 16,
                    }}
                    onClick={() => handleSend(s.promptTemplate.replace(/\{\{.*?\}\}/g, ''), s)}
                  >
                    {s.icon} {s.name}
                  </Button>
                ))}
              </Space>
            </div>
          ) : (
            currentSession.messages.map((msg) => {
              const isAi = msg.role === 'assistant';

              return (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex',
                    flexDirection: isAi ? 'row' : 'row-reverse',
                    alignItems: 'flex-start',
                    gap: 14,
                  }}
                >
                  {/* Avatar */}
                  <Avatar
                    size={36}
                    style={{
                      background: isAi
                        ? 'linear-gradient(135deg, #4f46e5 0%, #06b6d4 100%)'
                        : 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                      flexShrink: 0,
                      boxShadow: isAi ? '0 0 16px rgba(99, 102, 241, 0.4)' : 'none',
                    }}
                    icon={isAi ? <RobotOutlined /> : <UserOutlined />}
                  />

                  {/* Bubble Content Area */}
                  <div style={{ maxWidth: '82%', minWidth: 260 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, justifyContent: isAi ? 'flex-start' : 'flex-end' }}>
                      <Text style={{ fontSize: 12, fontWeight: 600, color: isAi ? (isDark ? '#818cf8' : '#4f46e5') : (isDark ? '#93c5fd' : '#2563eb') }}>
                        {isAi ? 'OpenARP Collaboration Agent' : 'Me (Sales Director)'}
                      </Text>
                      <Text style={{ fontSize: 11, color: '#64748b' }}>{msg.timestamp}</Text>
                    </div>

                    {/* Thinking Process if AI */}
                    {isAi && msg.thinkingProcess && msg.thinkingProcess.length > 0 && (
                      <div
                        style={{
                          marginBottom: 10,
                          background: isDark ? 'rgba(15, 23, 42, 0.7)' : '#f8fafc',
                          border: isDark ? '1px solid rgba(99, 102, 241, 0.25)' : '1px solid #e2e8f0',
                          borderRadius: 8,
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          onClick={() => toggleThinking(msg.id)}
                          style={{
                            padding: '6px 10px',
                            background: isDark ? 'rgba(99, 102, 241, 0.08)' : '#f1f5f9',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            cursor: 'pointer',
                            fontSize: 12,
                            color: isDark ? '#a5b4fc' : '#4f46e5',
                          }}
                        >
                          <Space size={6}>
                            <SyncOutlined spin style={{ fontSize: 11 }} />
                            <span>Reasoning & Risk Inference Trace ({msg.thinkingProcess.length} steps)</span>
                          </Space>
                          {collapsedThinking[msg.id] ? <DownOutlined style={{ fontSize: 10 }} /> : <UpOutlined style={{ fontSize: 10 }} />}
                        </div>

                        {!collapsedThinking[msg.id] && (
                          <div style={{ padding: '8px 12px', fontSize: 11, color: isDark ? '#94a3b8' : '#64748b', lineHeight: 1.6 }}>
                            {msg.thinkingProcess.map((step, idx) => (
                              <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span style={{ color: isDark ? '#38bdf8' : '#0284c7' }}>✓</span>
                                <span>{step}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Message Text Bubble */}
                    <div
                      style={{
                        padding: '12px 16px',
                        borderRadius: 12,
                        background: isAi
                          ? (isDark ? 'var(--openarp-surface)' : '#ffffff')
                          : 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                        border: isAi
                          ? (isDark ? '1px solid var(--openarp-border)' : '1px solid #e4e4e7')
                          : '1px solid rgba(59, 130, 246, 0.3)',
                        color: isAi ? (isDark ? '#f8fafc' : '#18181b') : '#ffffff',
                        fontSize: 14,
                        lineHeight: 1.6,
                        whiteSpace: 'pre-wrap',
                        boxShadow: isDark ? '0 4px 12px rgba(0, 0, 0, 0.3)' : '0 2px 6px rgba(0, 0, 0, 0.04)',
                      }}
                    >
                      {msg.content}
                    </div>

                    {/* ─── A2UI Generative Action Card ─────────────────────────── */}
                    {isAi && msg.cardType === 'sales_order' && msg.cardPayload && (
                      <div style={{ marginTop: 12 }}>
                        {renderSalesOrderCard(msg.cardPayload as A2UIOrderPayload, () => {
                          // Handle commit
                          const p = msg.cardPayload as A2UIOrderPayload;
                          const newOrder: SalesOrderRecord = {
                            id: `SO-${Date.now().toString().slice(-4)}`,
                            orderNo: p.orderNo,
                            customerName: p.customerName,
                            customerCode: p.customerCode,
                            materialName: p.materialName,
                            materialCode: p.materialCode,
                            quantity: p.quantity,
                            unitPrice: p.unitPrice,
                            totalAmount: p.totalAmount,
                            marginRate: p.marginRate,
                            deliveryDate: p.deliveryDate,
                            deliveryAddress: p.deliveryAddress,
                            status: 'approved',
                            txHash: p.txHash || '0x' + Math.random().toString(16).slice(2, 10),
                            createdAt: 'Just now',
                            sourcePrompt: 'Generated directly from Workbench session',
                          };
                          onCommitOrderToLedger(newOrder);
                          message.success(`🎉 Sales order [${p.orderNo}] successfully committed to ACID ledger!`);
                        }, isDark)}
                      </div>
                    )}

                    {isAi && msg.cardType === 'procure_compare' && msg.cardPayload && (
                      <div style={{ marginTop: 12 }}>
                        {renderProcureCompareCard(msg.cardPayload as A2UIProcurementPayload, onCommitPurchaseToLedger, isDark)}
                      </div>
                    )}

                    {isAi && msg.cardType === 'collection_notice' && msg.cardPayload && (
                      <div style={{ marginTop: 12 }}>
                        {renderCollectionNoticeCard(msg.cardPayload as A2UICollectionPayload, isDark)}
                      </div>
                    )}

                    {isAi && msg.cardType === 'semantic_sql_table' && msg.cardPayload && (
                      <div style={{ marginTop: 12 }}>
                        {renderSemanticSqlTableCard(msg.cardPayload as SemanticSqlPayload, isDark)}
                      </div>
                    )}

                    {isAi && msg.cardType === 'semantic_crud_card' && msg.cardPayload && (
                      <div style={{ marginTop: 12 }}>
                        <SemanticCrudCardItem payload={msg.cardPayload as SemanticCrudPayload} isDark={isDark} />
                      </div>
                    )}

                    {/* AI Distill prompt chip & Quick replies */}
                    {isAi && (
                      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {msg.canDistillSkill && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <Button
                              size="small"
                              type="dashed"
                              icon={<BulbOutlined style={{ color: '#c084fc' }} />}
                              style={{
                                borderRadius: 14,
                                borderColor: isDark ? 'rgba(168, 85, 247, 0.4)' : '#d8b4fe',
                                background: isDark ? 'rgba(168, 85, 247, 0.08)' : '#faf5ff',
                                color: isDark ? '#d8b4fe' : '#7e22ce',
                                fontSize: 11,
                              }}
                              onClick={() => onOpenAiDistiller(currentSession)}
                            >
                              ✨ Distill this operation into a reusable Skill
                            </Button>
                          </div>
                        )}

                        {msg.quickReplies && msg.quickReplies.length > 0 && (
                          <Space wrap size={6}>
                            {msg.quickReplies.map((qr, qidx) => (
                              <Button
                                key={qidx}
                                size="small"
                                style={{
                                  borderRadius: 14,
                                  background: isDark ? 'rgba(30, 41, 59, 0.8)' : '#ffffff',
                                  borderColor: isDark ? 'rgba(71, 85, 105, 0.6)' : '#e4e4e7',
                                  color: isDark ? '#cbd5e1' : '#475569',
                                  fontSize: 11,
                                }}
                                onClick={() => {
                                  if (qr.toLowerCase().includes('distill')) {
                                    onOpenAiDistiller(currentSession);
                                  } else {
                                    handleSend(qr);
                                  }
                                }}
                              >
                                {qr}
                              </Button>
                            ))}
                          </Space>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* ─── Bottom Omni Input Area ────────────────────────────────────────── */}
        <div
          style={{
            padding: '14px 20px 16px',
            background: isDark ? 'var(--openarp-surface)' : '#ffffff',
            borderTop: `1px solid ${themeTokens.border}`,
            position: 'relative',
          }}
        >
          {/* Quick Skill Chips Bar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, overflowX: 'auto', paddingBottom: 10 }}>
            <Text style={{ fontSize: 11, color: themeTokens.textSecondary, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 4 }}>
              <ThunderboltOutlined style={{ color: themeTokens.primary }} /> Common Skills:
            </Text>
            {skills.slice(0, 5).map((skill) => (
              <Tag
                key={skill.id}
                onClick={() => {
                  setInputText(`${skill.command} `);
                }}
                style={{
                  cursor: 'pointer',
                  borderRadius: 12,
                  padding: '2px 10px',
                  background: skill.source === 'ai_distilled'
                    ? (isDark ? 'rgba(168, 85, 247, 0.15)' : '#faf5ff')
                    : (isDark ? 'var(--openarp-surface-secondary)' : '#f4f4f5'),
                  borderColor: skill.source === 'ai_distilled'
                    ? (isDark ? 'rgba(168, 85, 247, 0.4)' : '#e9d5ff')
                    : themeTokens.border,
                  color: skill.source === 'ai_distilled'
                    ? (isDark ? '#d8b4fe' : '#7e22ce')
                    : themeTokens.textPrimary,
                  fontSize: 11,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <span>{skill.icon}</span>
                <span>{skill.name.split(' ')[0]}</span>
                <span style={{ opacity: 0.6 }}>({skill.command})</span>
              </Tag>
            ))}
            <Button
              type="link"
              size="small"
              onClick={onOpenSkillHub}
              style={{ fontSize: 11, padding: '0 4px', color: themeTokens.primary }}
            >
              More Skills ➔
            </Button>
          </div>

          {/* Slash Dropdown Popup */}
          {slashSkills.length > 0 && (
            <div
              style={{
                position: 'absolute',
                bottom: 80,
                left: 20,
                right: 20,
                maxHeight: 220,
                overflowY: 'auto',
                background: themeTokens.surfaceElevated,
                border: `1px solid ${themeTokens.border}`,
                borderRadius: 10,
                boxShadow: isDark ? '0 -8px 24px rgba(0, 0, 0, 0.7)' : '0 -4px 16px rgba(0, 0, 0, 0.08)',
                zIndex: 50,
                padding: 6,
              }}
            >
              <div style={{ padding: '4px 8px', fontSize: 11, color: themeTokens.textSecondary }}>Matched Enterprise Skills (Press Enter or click to select):</div>
              {slashSkills.map((sk) => (
                <div
                  key={sk.id}
                  onClick={() => {
                    setInputText(`${sk.command} `);
                    setActiveSlashDropdown(false);
                  }}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    transition: 'all 0.15s',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = isDark ? 'rgba(99, 102, 241, 0.15)' : '#f1f5f9')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <Space>
                    <span style={{ fontSize: 18 }}>{sk.icon}</span>
                    <div>
                      <Text style={{ color: themeTokens.textPrimary, fontWeight: 600, fontSize: 13 }}>{sk.name}</Text>
                      <Text style={{ color: themeTokens.textSecondary, fontSize: 11, display: 'block' }}>{sk.description}</Text>
                    </div>
                  </Space>
                  <Tag color="cyan">{sk.command}</Tag>
                </div>
              ))}
            </div>
          )}

          {/* Input Box Row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              background: themeTokens.surfaceSecondary,
              borderRadius: 6,
              border: `1px solid ${themeTokens.border}`,
              padding: '6px 12px',
              gap: 8,
            }}
          >
            <TextArea
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                if (e.target.value.startsWith('/')) {
                  setActiveSlashDropdown(true);
                } else {
                  setActiveSlashDropdown(false);
                }
              }}
              onKeyDown={handleKeyDown}
              placeholder="Enter business instruction or natural language request (e.g. Order 20 tons copper for Hongda Tech... Type / for skills)"
              autoSize={{ minRows: 1, maxRows: 4 }}
              style={{
                background: 'transparent',
                border: 'none',
                color: themeTokens.textPrimary,
                fontSize: 13.5,
                boxShadow: 'none',
                padding: '6px 0',
              }}
            />

            <Space size={6} style={{ marginBottom: 4 }}>
              <Tooltip title={isListening ? 'Listening...' : 'Voice Input (Simulated)'}>
                <Button
                  type="text"
                  shape="circle"
                  icon={<AudioOutlined style={{ color: isListening ? '#ef4444' : themeTokens.textSecondary }} />}
                  onClick={() => {
                    setIsListening(true);
                    message.loading({ content: '🎙️ Listening to voice command...', duration: 1.5 });
                    setTimeout(() => {
                      setIsListening(false);
                      setInputText('Order 20 tons Grade 1 copper for Hongda Tech at $4,800/ton, deliver to Kunshan next Friday');
                      message.success('Voice recognized and converted into standard order command!');
                    }, 1500);
                  }}
                />
              </Tooltip>

              <Button
                type="primary"
                shape="circle"
                icon={<SendOutlined />}
                disabled={!inputText.trim()}
                onClick={() => handleSend()}
                style={{
                  background: inputText.trim() ? themeTokens.primary : undefined,
                  borderColor: inputText.trim() ? themeTokens.primary : 'transparent',
                }}
              />
            </Space>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
            <Text style={{ fontSize: 11, color: '#64748b' }}>
              💡 Tip: Press Enter to send, Shift+Enter for new line; supports compound intents, commits to ACID ledger in sub-seconds.
            </Text>
            <Text style={{ fontSize: 11, color: '#64748b' }}>
              OpenARP AI-Native Generative Runtime
            </Text>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Sub-Renderers for A2UI Interactive Business Cards ────────────────────────

function renderSalesOrderCard(order: A2UIOrderPayload, onCommit: () => void, isDark = true) {
  const isCommitted = order.deterministicStatus === 'committed';

  return (
    <Card
      style={{
        background: isDark
          ? 'linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(30, 41, 59, 0.8) 100%)'
          : '#ffffff',
        border: isDark ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid #bae6fd',
        borderRadius: 12,
        boxShadow: isDark ? '0 8px 24px rgba(0, 0, 0, 0.5)' : '0 4px 16px rgba(0, 0, 0, 0.05)',
      }}
      bodyStyle={{ padding: 18 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <Space align="center">
          <span style={{ fontSize: 20 }}>📑</span>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Text strong style={{ color: isDark ? '#f8fafc' : '#18181b', fontSize: 15 }}>
                Sales Order Confirmation Card: {order.orderNo}
              </Text>
              <Tag color={isCommitted ? 'success' : 'processing'}>
                {isCommitted ? 'Ledger Committed' : 'AI Draft'}
              </Tag>
            </div>
            <Text style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }}>
              Customer: {order.customerName} ({order.customerCode})
            </Text>
          </div>
        </Space>

        <Tag
          color="green"
          style={{
            borderRadius: 12,
            padding: '2px 8px',
            fontSize: 11,
            background: isDark ? 'rgba(16, 185, 129, 0.2)' : '#dcfce7',
            color: isDark ? '#34d399' : '#15803d',
            border: 'none',
          }}
        >
          ✓ Pre-Execution Risk Audit Passed
        </Tag>
      </div>

      <Row gutter={[16, 12]} style={{ marginBottom: 12 }}>
        <Col span={12}>
          <div style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }}>Material Item</div>
          <div style={{ color: isDark ? '#f8fafc' : '#0f172a', fontWeight: 600, fontSize: 13 }}>{order.materialName}</div>
        </Col>
        <Col span={6}>
          <div style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }}>Quantity</div>
          <div style={{ color: isDark ? '#38bdf8' : '#0284c7', fontWeight: 700, fontSize: 14 }}>{order.quantity} Tons</div>
        </Col>
        <Col span={6}>
          <div style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }}>Contract Price</div>
          <div style={{ color: isDark ? '#f8fafc' : '#0f172a', fontWeight: 600, fontSize: 13 }}>¥{order.unitPrice.toLocaleString()} / Ton</div>
        </Col>
        <Col span={12}>
          <div style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }}>Total Amount</div>
          <div style={{ color: isDark ? '#10b981' : '#059669', fontWeight: 700, fontSize: 16 }}>¥{order.totalAmount.toLocaleString()}</div>
        </Col>
        <Col span={6}>
          <div style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }}>Expected Margin</div>
          <div style={{ color: isDark ? '#fbbf24' : '#d97706', fontWeight: 600, fontSize: 13 }}>{order.marginRate}% (Target Met)</div>
        </Col>
        <Col span={6}>
          <div style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }}>Delivery Schedule</div>
          <div style={{ color: isDark ? '#cbd5e1' : '#334155', fontSize: 12 }}>{order.deliveryDate}</div>
        </Col>
      </Row>

      <div
        style={{
          background: isDark ? 'rgba(0, 0, 0, 0.25)' : '#f8fafc',
          border: isDark ? 'none' : '1px solid #e2e8f0',
          padding: '8px 12px',
          borderRadius: 6,
          marginBottom: 14,
          fontSize: 12,
          color: isDark ? '#cbd5e1' : '#475569',
        }}
      >
        📍 <strong>Delivery Address:</strong> {order.deliveryAddress}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: isDark ? '#64748b' : '#94a3b8', fontSize: 11, fontFamily: 'monospace' }}>
          {order.txHash ? `Audit Hash: ${order.txHash}` : 'ACID Transaction Ready'}
        </Text>

        <Space>
          <Button
            type="primary"
            size="small"
            icon={<CheckCircleOutlined />}
            style={{
              background: isCommitted ? '#059669' : 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)',
              borderColor: 'transparent',
              borderRadius: 6,
              fontWeight: 600,
            }}
            onClick={onCommit}
          >
            {isCommitted ? 'Committed & Synced' : 'Confirm & Commit to Ledger'}
          </Button>
        </Space>
      </div>
    </Card>
  );
}

function renderProcureCompareCard(payload: A2UIProcurementPayload, onCommitPo?: (po: PurchaseOrderRecord) => void, isDark = true) {
  return (
    <Card
      style={{
        background: isDark
          ? 'linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(30, 41, 59, 0.8) 100%)'
          : '#ffffff',
        border: isDark ? '1px solid rgba(139, 92, 246, 0.35)' : '1px solid #e9d5ff',
        borderRadius: 12,
        boxShadow: isDark ? '0 8px 24px rgba(0, 0, 0, 0.5)' : '0 4px 16px rgba(0, 0, 0, 0.05)',
      }}
      bodyStyle={{ padding: 18 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Space align="center">
          <span style={{ fontSize: 20 }}>📊</span>
          <Text strong style={{ color: isDark ? '#f8fafc' : '#18181b', fontSize: 14 }}>
            Multi-Supplier Pareto Procurement: {payload.itemName} ({payload.quantity} Tons)
          </Text>
        </Space>
        <Tag color="purple">Recommended: {payload.recommendedSupplier}</Tag>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
        {payload.alternatives.map((alt, idx) => (
          <div
            key={idx}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '8px 12px',
              borderRadius: 8,
              background: alt.isParetoOptimal
                ? (isDark ? 'rgba(139, 92, 246, 0.15)' : '#f3e8ff')
                : (isDark ? 'rgba(0,0,0,0.2)' : '#f8fafc'),
              border: alt.isParetoOptimal
                ? (isDark ? '1px solid rgba(139, 92, 246, 0.4)' : '1px solid #d8b4fe')
                : (isDark ? '1px solid transparent' : '1px solid #e4e4e7'),
            }}
          >
            <div>
              <Text style={{ color: alt.isParetoOptimal ? (isDark ? '#e9d5ff' : '#6b21a8') : (isDark ? '#cbd5e1' : '#1e293b'), fontWeight: alt.isParetoOptimal ? 600 : 400 }}>
                {alt.supplierName} {alt.isParetoOptimal && '★ (Pareto Optimal)'}
              </Text>
              <div style={{ fontSize: 11, color: isDark ? '#94a3b8' : '#64748b' }}>
                Quality Score: {alt.qualityScore} · Promised Lead Time: {alt.deliveryDays} Days
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ color: isDark ? '#38bdf8' : '#0284c7', fontWeight: 700, fontSize: 13 }}>¥{alt.unitPrice.toLocaleString()} / Ton</div>
              <div style={{ fontSize: 11, color: isDark ? '#10b981' : '#059669' }}>Total: ¥{(alt.unitPrice * payload.quantity).toLocaleString()}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          type="primary"
          size="small"
          icon={<ShopOutlined />}
          style={{ background: '#8b5cf6', borderColor: '#8b5cf6', borderRadius: 6 }}
          onClick={() => {
            const newPo: PurchaseOrderRecord = {
              id: `PO-${Date.now().toString().slice(-4)}`,
              orderNo: `PO-202610-${Math.floor(100 + Math.random() * 900)}`,
              supplierName: payload.recommendedSupplier,
              itemName: payload.itemName,
              quantity: payload.quantity,
              unitPrice: payload.bestPrice,
              totalAmount: payload.bestPrice * payload.quantity,
              status: 'approved',
              createdAt: 'Just now',
            };
            onCommitPo?.(newPo);
            message.success(`Generated PO for [${payload.recommendedSupplier}] and pushed to ledger!`);
          }}
        >
          Generate Purchase Order
        </Button>
      </div>
    </Card>
  );
}

function renderCollectionNoticeCard(payload: A2UICollectionPayload, isDark = true) {
  return (
    <Card
      style={{
        background: isDark
          ? 'linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(30, 41, 59, 0.8) 100%)'
          : '#ffffff',
        border: isDark ? '1px solid rgba(239, 68, 68, 0.35)' : '1px solid #fecaca',
        borderRadius: 12,
        boxShadow: isDark ? '0 8px 24px rgba(0, 0, 0, 0.5)' : '0 4px 16px rgba(0, 0, 0, 0.05)',
      }}
      bodyStyle={{ padding: 18 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Space align="center">
          <span style={{ fontSize: 20 }}>⚖️</span>
          <Text strong style={{ color: isDark ? '#f8fafc' : '#18181b', fontSize: 14 }}>
            Commercial Overdue Collection Notice Preview: {payload.customerName}
          </Text>
        </Space>
        <Tag color="error">Overdue {payload.overdueDays} Days · ¥{payload.amount.toLocaleString()}</Tag>
      </div>

      <div
        style={{
          background: isDark ? 'rgba(0, 0, 0, 0.3)' : '#fef2f2',
          padding: 12,
          borderRadius: 8,
          color: isDark ? '#cbd5e1' : '#450a0a',
          fontSize: 12,
          lineHeight: 1.6,
          marginBottom: 12,
          fontFamily: 'serif',
          borderLeft: '3px solid #ef4444',
          border: isDark ? 'none' : '1px solid #fee2e2',
        }}
      >
        {payload.legalNoticeDraft}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Button
          size="small"
          icon={<ShareAltOutlined />}
          style={{
            background: isDark ? '#1e293b' : '#f8fafc',
            borderColor: isDark ? '#334155' : '#cbd5e1',
            color: isDark ? '#cbd5e1' : '#334155',
            borderRadius: 6,
          }}
          onClick={() => message.success('Collection notice dispatched to the client sales representative!')}
        >
          Dispatch to Rep
        </Button>
        <Button
          type="primary"
          danger
          size="small"
          icon={<SafetyCertificateOutlined />}
          style={{ borderRadius: 6 }}
          onClick={() => message.success('Digital seal & e-signature applied; certified email dispatched!')}
        >
          E-Sign & Dispatch
        </Button>
      </div>
    </Card>
  );
}

function renderSemanticSqlTableCard(payload: SemanticSqlPayload, isDark = true) {
  const [showSql, setShowSql] = useState(false);

  const columns = (payload.columns || []).map((col) => ({
    title: col.charAt(0).toUpperCase() + col.slice(1).replace(/_/g, ' '),
    dataIndex: col,
    key: col,
    render: (val: any) => {
      if (typeof val === 'number') {
        return val.toLocaleString();
      }
      if (typeof val === 'boolean') {
        return <Tag color={val ? 'green' : 'red'}>{val ? 'TRUE' : 'FALSE'}</Tag>;
      }
      return String(val ?? '-');
    },
  }));

  const dataSource = (payload.rows || []).map((row, idx) => ({
    ...row,
    __rowKey: row.id ?? idx,
  }));

  return (
    <Card
      style={{
        maxWidth: 760,
        background: isDark
          ? 'linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(30, 41, 59, 0.8) 100%)'
          : '#ffffff',
        border: isDark ? '1px solid rgba(59, 130, 246, 0.35)' : '1px solid #bfdbfe',
        borderRadius: 12,
        boxShadow: isDark ? '0 8px 24px rgba(0, 0, 0, 0.5)' : '0 4px 16px rgba(0, 0, 0, 0.05)',
      }}
      bodyStyle={{ padding: 18 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <Space align="center">
          <span style={{ fontSize: 20 }}>📊</span>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Text strong style={{ color: isDark ? '#f8fafc' : '#18181b', fontSize: 15 }}>
                Semantic Query Result ({payload.rows?.length || 0} Records)
              </Text>
              <Tag color="blue" style={{ borderRadius: 6, fontSize: 11 }}>
                WrenAI-Aligned MDL
              </Tag>
              {payload.selfCorrected && (
                <Tag color="orange" style={{ borderRadius: 6, fontSize: 11 }}>
                  ⚡ Auto Self-Corrected
                </Tag>
              )}
            </div>
            <Text style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }}>
              {payload.explanation} · Executed in {payload.executionTimeMs}ms
            </Text>
          </div>
        </Space>

        <Button
          size="small"
          type="text"
          icon={<CodeOutlined />}
          style={{ color: isDark ? '#93c5fd' : '#2563eb', fontSize: 12 }}
          onClick={() => setShowSql(!showSql)}
        >
          {showSql ? 'Hide SQL' : 'View SQL'}
        </Button>
      </div>

      {showSql && (
        <div
          style={{
            background: isDark ? '#0b0f19' : '#f8fafc',
            border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
            borderRadius: 6,
            padding: '10px 14px',
            marginBottom: 12,
            fontFamily: 'monospace',
            fontSize: 12,
            color: isDark ? '#38bdf8' : '#0284c7',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-all',
          }}
        >
          {payload.sql}
        </div>
      )}

      <Table
        size="small"
        columns={columns}
        dataSource={dataSource}
        rowKey="__rowKey"
        pagination={{ pageSize: 5, size: 'small' }}
        scroll={{ x: 'max-content' }}
        style={{ borderRadius: 6, overflow: 'hidden' }}
      />
    </Card>
  );
}

function SemanticCrudCardItem({ payload: initialPayload, isDark }: { payload: SemanticCrudPayload; isDark: boolean }) {
  const [payload, setPayload] = useState<SemanticCrudPayload>(initialPayload);
  const [executing, setExecuting] = useState(false);
  const [showSql, setShowSql] = useState(false);

  const handleConfirm = async () => {
    setExecuting(true);
    try {
      const token = localStorage.getItem('openarp_token') || localStorage.getItem('token') || '';
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/ai/semantic/crud', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: payload.action,
          model: payload.model,
          values: payload.previewData?.[0] || {},
          dryRun: false,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        message.success(`成功写入数据至 [${payload.model}]！`);
        setPayload((prev) => ({
          ...prev,
          executed: true,
          requiresConfirmation: false,
          message: json.data?.message || '写入成功',
        }));
      } else {
        message.error('执行写入失败');
      }
    } catch (e: any) {
      message.error(`执行错误: ${e.message}`);
    } finally {
      setExecuting(false);
    }
  };

  const actionConfig = {
    create: { color: 'green', text: '➕ 新增数据 [CREATE]' },
    update: { color: 'blue', text: '✏️ 更新数据 [UPDATE]' },
    delete: { color: 'red', text: '🗑️ 删除数据 [DELETE]' },
    query: { color: 'default', text: '🔍 查询' },
  }[payload.action] || { color: 'default', text: payload.action };

  const previewEntries = Object.entries(payload.previewData?.[0] || {});

  return (
    <Card
      style={{
        maxWidth: 720,
        background: isDark
          ? 'linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(24, 24, 27, 0.85) 100%)'
          : '#ffffff',
        border: isDark ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid #bbf7d0',
        borderRadius: 12,
        boxShadow: isDark ? '0 8px 24px rgba(0, 0, 0, 0.5)' : '0 4px 16px rgba(0, 0, 0, 0.05)',
      }}
      bodyStyle={{ padding: 18 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <Space align="center">
          <span style={{ fontSize: 20 }}>📝</span>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Text strong style={{ color: isDark ? '#f8fafc' : '#18181b', fontSize: 15 }}>
                AI CRUD 意图确认卡片
              </Text>
              <Tag color={actionConfig.color} style={{ borderRadius: 6, fontSize: 11 }}>
                {actionConfig.text}
              </Tag>
              <Tag color="cyan" style={{ borderRadius: 6, fontSize: 11 }}>
                模型: {payload.model}
              </Tag>
              {payload.executed ? (
                <Tag color="success" style={{ borderRadius: 6, fontSize: 11 }}>
                  ✅ 已提交至数据库
                </Tag>
              ) : (
                <Tag color="warning" style={{ borderRadius: 6, fontSize: 11 }}>
                  ⚡ Dry-Run 预演中
                </Tag>
              )}
            </div>
            <Text style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }}>
              {payload.message}
            </Text>
          </div>
        </Space>

        {payload.sql && (
          <Button
            size="small"
            type="text"
            icon={<CodeOutlined />}
            style={{ color: isDark ? '#34d399' : '#059669', fontSize: 12 }}
            onClick={() => setShowSql(!showSql)}
          >
            {showSql ? '隐藏 SQL' : '查看 SQL'}
          </Button>
        )}
      </div>

      {showSql && payload.sql && (
        <div
          style={{
            background: isDark ? '#0b0f19' : '#f8fafc',
            border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
            borderRadius: 6,
            padding: '10px 14px',
            marginBottom: 12,
            fontFamily: 'monospace',
            fontSize: 12,
            color: isDark ? '#34d399' : '#059669',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-all',
          }}
        >
          {payload.sql}
        </div>
      )}

      {/* Fields Preview Grid */}
      {previewEntries.length > 0 && (
        <div
          style={{
            background: isDark ? 'rgba(0,0,0,0.25)' : '#f9fafb',
            padding: '10px 14px',
            borderRadius: 8,
            border: isDark ? '1px solid #27272a' : '1px solid #f3f4f6',
            marginBottom: 14,
          }}
        >
          <div style={{ fontSize: 12, color: isDark ? '#a1a1aa' : '#71717a', marginBottom: 6 }}>
            待写入字段与值预演：
          </div>
          <Row gutter={[12, 8]}>
            {previewEntries.map(([k, v]) => (
              <Col span={12} key={k}>
                <div style={{ fontSize: 12 }}>
                  <span style={{ color: isDark ? '#94a3b8' : '#64748b' }}>{k}: </span>
                  <strong style={{ color: isDark ? '#f1f5f9' : '#0f172a' }}>{String(v)}</strong>
                </div>
              </Col>
            ))}
          </Row>
        </div>
      )}

      {/* Actions */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        {!payload.executed ? (
          <>
            <Button size="small" disabled={executing}>
              放弃
            </Button>
            <Button
              type="primary"
              size="small"
              loading={executing}
              onClick={handleConfirm}
              style={{ background: '#10b981', borderColor: '#10b981' }}
            >
              确认执行写入
            </Button>
          </>
        ) : (
          <Tag color="success" style={{ margin: 0, padding: '4px 10px', fontSize: 12 }}>
            ✓ 事务已成功提交
          </Tag>
        )}
      </div>
    </Card>
  );
}

