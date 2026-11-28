import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { message } from 'antd';
import { ChatWorkbenchView } from './workbench/ChatWorkbenchView';
import { AiSkillDistillerModal } from './workbench/AiSkillDistillerModal';
import {
  getStoredSkills, saveStoredSkills,
  getStoredSessions, saveStoredSessions,
  fetchSkillsFromApi, sendWorkbenchChatApi, recordAuditLogApi,
} from './workbench/skillData';
import { WorkbenchSkill, ChatSession, ChatMessage, A2UIOrderPayload } from './workbench/types';

// ─── Domain Data Interfaces (Used by A2UI Cards & Actions) ───────────────────

export interface SalesOrderRecord {
  id: string;
  orderNo: string;
  customerName: string;
  customerCode?: string;
  materialName: string;
  materialCode?: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  marginRate: number;
  deliveryDate: string;
  deliveryAddress: string;
  status: 'approved' | 'committed' | 'delivered';
  txHash: string;
  createdAt: string;
  sourcePrompt?: string;
}

export interface PurchaseOrderRecord {
  id: string;
  orderNo: string;
  supplierName: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  status: 'draft' | 'approved' | 'delivered';
  createdAt: string;
}

export function BusinessOperationsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // ─── Skills & Chat Sessions State ──────────────────────────────────────────
  const [skills, setSkills] = useState<WorkbenchSkill[]>(() => getStoredSkills());
  const [sessions, setSessions] = useState<ChatSession[]>(() => getStoredSessions());
  const [currentSessionId, setCurrentSessionId] = useState<string>(() => {
    const s = getStoredSessions();
    return s[0]?.id || 'session-101';
  });

  const [isAiDistillerOpen, setIsAiDistillerOpen] = useState(false);
  const [distillTargetSession, setDistillTargetSession] = useState<ChatSession | undefined>(undefined);

  // Sync skills to storage
  const handleSaveDistilledSkill = (newSkill: WorkbenchSkill) => {
    setSkills((prev) => {
      const next = [newSkill, ...prev];
      saveStoredSkills(next);
      return next;
    });
    setIsAiDistillerOpen(false);
    message.success(`Successfully distilled and deployed skill [${newSkill.name}]!`);
  };

  // Sessions management
  const handleSelectSession = (sessionId: string) => {
    setCurrentSessionId(sessionId);
  };

  const handleCreateNewSession = () => {
    const newId = `session-${Date.now()}`;
    const newSession: ChatSession = {
      id: newId,
      title: 'New Collaboration Session',
      tag: '#New',
      createdAt: 'Just now',
      updatedAt: 'Just now',
      messages: [
        {
          id: `msg-${Date.now()}`,
          role: 'assistant',
          content: 'Hello! I am OpenARP Business Collaboration Agent.\n\nYou can input natural language instructions (e.g., "Create an order for Hongda Tech, 20 tons Grade 1 copper..."), or type `/` below to invoke enterprise skills (such as generative ordering, credit check, multi-vendor procurement). How can I assist your business today?',
          timestamp: 'Just now',
          quickReplies: [
            '/order Natural language sales order drafting',
            '/credit-check Audit customer credit & balance risk',
            '/procure-compare Multi-supplier Pareto procurement',
          ],
        },
      ],
    };
    setSessions((prev) => {
      const next = [newSession, ...prev];
      saveStoredSessions(next);
      return next;
    });
    setCurrentSessionId(newId);
    message.success('New collaboration session started!');
  };

  const handleDeleteSession = (sessionId: string) => {
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== sessionId);
      saveStoredSessions(next);
      if (sessionId === currentSessionId && next.length > 0) {
        setCurrentSessionId(next[0].id);
      }
      return next;
    });
    message.success('Session deleted.');
  };

  const handleRenameSession = (sessionId: string, newTitle: string) => {
    setSessions((prev) => {
      const next = prev.map((s) => (s.id === sessionId ? { ...s, title: newTitle, updatedAt: 'Just now' } : s));
      saveStoredSessions(next);
      return next;
    });
  };

  const handleClearSessionMessages = (sessionId: string) => {
    setSessions((prev) => {
      const next = prev.map((s) => (s.id === sessionId ? { ...s, messages: [], updatedAt: 'Just now' } : s));
      saveStoredSessions(next);
      return next;
    });
    message.success('Current session history cleared.');
  };

  // Sync skills from backend on mount
  useEffect(() => {
    fetchSkillsFromApi().then((data) => {
      if (data && data.length > 0) setSkills(data);
    });
  }, []);

  // ─── AI Cognitive Engine for Chat Messages ──────────────────────────────────
  const handleSendMessage = async (sessionId: string, text: string, skill?: WorkbenchSkill) => {
    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: 'Just now',
      associatedSkillId: skill?.id,
    };

    // Update session title dynamically if default
    setSessions((prev) => {
      return prev.map((s) => {
        if (s.id !== sessionId) return s;
        let newTitle = s.title;
        if (s.title === 'New Collaboration Session') {
          newTitle = text.slice(0, 18) + (text.length > 18 ? '...' : '');
        }
        return {
          ...s,
          title: newTitle,
          updatedAt: 'Just now',
          messages: [...s.messages, userMsg],
        };
      });
    });

    try {
      const result = await sendWorkbenchChatApi(sessionId, text, skill);

      const aiMsg: ChatMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: result.reply,
        timestamp: 'Just now',
        thinkingProcess: result.thinkingProcess,
        cardType: result.cardType,
        cardPayload: result.cardPayload,
        quickReplies: result.quickReplies,
        canDistillSkill: true,
      };

      setSessions((prev) => {
        const next = prev.map((s) => {
          if (s.id !== sessionId) return s;
          return {
            ...s,
            updatedAt: 'Just now',
            messages: [...s.messages, aiMsg],
          };
        });
        saveStoredSessions(next);
        return next;
      });
    } catch (err: any) {
      message.error(err.message || 'AI collaboration response timeout');
    }
  };

  // Commit order from chat
  const handleCommitOrderFromChat = async (newOrder: SalesOrderRecord) => {
    // Record into real backend auditLogs table
    await recordAuditLogApi({
      resource: 'sales_orders',
      action: 'commit_sales_order',
      collectionName: 'sales_orders',
      recordId: newOrder.orderNo,
      changes: {
        orderNo: newOrder.orderNo,
        customerName: newOrder.customerName,
        totalAmount: newOrder.totalAmount,
        txHash: newOrder.txHash,
        status: 'committed',
      },
    });

    // Update message card state to committed
    setSessions((prev) => {
      const next = prev.map((s) => ({
        ...s,
        messages: s.messages.map((m) => {
          if (m.cardType === 'sales_order' && m.cardPayload && (m.cardPayload as A2UIOrderPayload).orderNo === newOrder.orderNo) {
            return {
              ...m,
              cardPayload: {
                ...m.cardPayload,
                deterministicStatus: 'committed' as const,
                txHash: newOrder.txHash,
              },
            };
          }
          return m;
        }),
      }));
      saveStoredSessions(next);
      return next;
    });
    message.success(`Order [${newOrder.orderNo}] committed to ledger with blockchain audit proof!`);
  };

  // Commit purchase order from chat
  const handleCommitPurchaseFromChat = async (po: PurchaseOrderRecord) => {
    await recordAuditLogApi({
      resource: 'purchase_orders',
      action: 'commit_purchase_order',
      collectionName: 'purchase_orders',
      recordId: po.orderNo,
      changes: po,
    });
    message.success(`Procurement order [${po.orderNo}] generated and written to audit rail!`);
  };

  // Handle launching skill from standalone SkillsPage (/admin/operations?useSkill=...)
  useEffect(() => {
    const targetSkillId = searchParams.get('useSkill');
    if (targetSkillId) {
      const sk = skills.find((s) => s.id === targetSkillId);
      if (sk) {
        const cleanPrompt = sk.promptTemplate.replace(/\{\{.*?\}\}/g, '').trim();
        handleSendMessage(currentSessionId, cleanPrompt || sk.command, sk);
        message.info(`Business skill [${sk.name}] activated on workbench!`);
      }
    }
  }, [searchParams]);

  return (
    <div style={{ width: '100%', height: 'calc(100vh - 96px)' }}>
      <ChatWorkbenchView
        sessions={sessions}
        currentSessionId={currentSessionId}
        skills={skills}
        onSelectSession={handleSelectSession}
        onCreateNewSession={handleCreateNewSession}
        onDeleteSession={handleDeleteSession}
        onRenameSession={handleRenameSession}
        onClearSessionMessages={handleClearSessionMessages}
        onSendMessage={handleSendMessage}
        onOpenSkillHub={() => navigate('/admin/skills')}
        onOpenAiDistiller={(sess) => {
          setDistillTargetSession(sess || sessions.find((s) => s.id === currentSessionId));
          setIsAiDistillerOpen(true);
        }}
        onCommitOrderToLedger={handleCommitOrderFromChat}
        onCommitPurchaseToLedger={handleCommitPurchaseFromChat}
      />

      {/* AI Skill Distiller Modal */}
      <AiSkillDistillerModal
        open={isAiDistillerOpen}
        onClose={() => setIsAiDistillerOpen(false)}
        currentSession={distillTargetSession}
        allSessions={sessions}
        onSaveDistilledSkill={handleSaveDistilledSkill}
      />
    </div>
  );
}
