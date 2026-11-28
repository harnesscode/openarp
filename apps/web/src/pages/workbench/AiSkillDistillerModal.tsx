import React, { useState, useEffect } from 'react';
import {
  Modal, Button, Typography, Space, Tag, Input, Form, Row, Col,
  Card, Progress, Steps, Alert, message, Divider,
} from 'antd';
import {
  BulbOutlined, CheckCircleOutlined, ThunderboltOutlined,
  RobotOutlined, SaveOutlined, RocketOutlined, CodeOutlined,
  BranchesOutlined, SyncOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';
import { WorkbenchSkill, ChatSession } from './types';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

interface AiSkillDistillerModalProps {
  open: boolean;
  onClose: () => void;
  currentSession?: ChatSession;
  allSessions?: ChatSession[];
  onSaveDistilledSkill: (newSkill: WorkbenchSkill) => void;
}

export const AiSkillDistillerModal: React.FC<AiSkillDistillerModalProps> = ({
  open,
  onClose,
  currentSession,
  allSessions = [],
  onSaveDistilledSkill,
}) => {
  const { isDark } = useTheme();
  const [analyzingStep, setAnalyzingStep] = useState<number>(0);
  const [form] = Form.useForm();

  // Distilled result state
  const [distilledResult, setDistilledResult] = useState<{
    name: string;
    icon: string;
    command: string;
    category: 'sales' | 'supply_chain' | 'finance' | 'risk_control';
    description: string;
    promptTemplate: string;
    reason: string;
    confidence: number;
    extractedSlots: Array<{ name: string; label: string; sample: string }>;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setAnalyzingStep(0);
      setDistilledResult(null);

      // Simulate step-by-step AI cognitive extraction from session context
      const t1 = setTimeout(() => setAnalyzingStep(1), 600);
      const t2 = setTimeout(() => setAnalyzingStep(2), 1200);
      const t3 = setTimeout(() => {
        setAnalyzingStep(3);
        // Distill based on current session context or fallback to recurring pattern
        const hasOrder = currentSession?.messages.some((m) => {
          const l = m.content.toLowerCase();
          return l.includes('copper') || l.includes('order') || l.includes('buy') || l.includes('ton');
        });
        const hasCompare = currentSession?.messages.some((m) => {
          const l = m.content.toLowerCase();
          return l.includes('supplier') || l.includes('compare') || l.includes('quote') || l.includes('price');
        });

        let generated;
        if (hasCompare) {
          generated = {
            name: 'Multi-Supplier Quote & Delivery Optimization',
            icon: '📊',
            command: '/smart-quote',
            category: 'supply_chain' as const,
            description: '[AI Distilled] Abstracted from multiple supplier quote comparisons in the supply chain to form a multi-objective Pareto optimal recommendation template.',
            promptTemplate: 'Retrieve certified supplier spot prices for {{quantity}} tons of {{material}}, prioritizing direct delivery to Kunshan/Ningbo plants within {{targetDays}} days.',
            reason: 'Detected continuous focus on spot pricing and delivery lead-time tradeoffs, automatically abstracting multi-supplier competitive sourcing.',
            confidence: 0.96,
            extractedSlots: [
              { name: 'material', label: 'Material Spec', sample: 'Electrolytic Copper (Cu-ETP)' },
              { name: 'quantity', label: 'Procurement Qty', sample: '20' },
              { name: 'targetDays', label: 'Delivery Days', sample: '3' },
            ],
          };
        } else if (hasOrder) {
          generated = {
            name: 'Rapid Sales Order & Margin Guard',
            icon: '⚡',
            command: '/fast-lock-order',
            category: 'sales' as const,
            description: '[AI Distilled] High-frequency pattern extracted from fast order entry and credit verification, enforcing customer credit checks and margin locks.',
            promptTemplate: 'Create sales order: Customer {{customer}}, purchasing {{quantity}} tons of {{material}}, unit price ${{unitPrice}}/ton, delivery {{deliveryDate}}.',
            reason: 'In recent sales order conversations, user consistently followed the standard "Customer + Qty + Price + Delivery + Risk Gate" workflow.',
            confidence: 0.94,
            extractedSlots: [
              { name: 'customer', label: 'Target Customer', sample: 'Grand Technology Co., Ltd.' },
              { name: 'material', label: 'Material Name', sample: '#1 Cathode Copper' },
              { name: 'quantity', label: 'Order Quantity', sample: '20' },
              { name: 'unitPrice', label: 'Negotiated Price', sample: '48000' },
              { name: 'deliveryDate', label: 'Delivery Date', sample: 'Next Friday' },
            ],
          };
        } else {
          generated = {
            name: 'Cross-Warehouse Urgent Transfer Stream',
            icon: '🚚',
            command: '/cross-transfer',
            category: 'supply_chain' as const,
            description: '[AI Distilled] Analysis of 12 dispatch records indicates user initiates inter-warehouse transfers with expedited approval waivers during rush orders.',
            promptTemplate: 'For urgent work order, transfer {{quantity}} tons of {{material}} from {{sourceWarehouse}} directly to {{targetPlant}}.',
            reason: 'Knowledge graph identified recurring urgent cross-warehouse transfers, consolidated into an automated one-click skill.',
            confidence: 0.92,
            extractedSlots: [
              { name: 'material', label: 'Transfer Material', sample: 'Cold-Rolled Stainless Coil (304L)' },
              { name: 'quantity', label: 'Transfer Tons', sample: '15' },
              { name: 'sourceWarehouse', label: 'Origin Warehouse', sample: 'Ningbo Bonded Warehouse' },
              { name: 'targetPlant', label: 'Target Plant', sample: 'Kunshan Precision Facility' },
            ],
          };
        }

        setDistilledResult(generated);
        form.setFieldsValue(generated);
      }, 1800);

      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
      };
    }
  }, [open, currentSession]);

  const handleSaveToSkills = () => {
    if (!distilledResult) return;
    form.validateFields().then((vals) => {
      const newSkill: WorkbenchSkill = {
        id: `skill-distilled-${Date.now()}`,
        name: vals.name,
        icon: vals.icon || '✨',
        command: vals.command.startsWith('/') ? vals.command : `/${vals.command}`,
        category: vals.category,
        source: 'ai_distilled',
        description: vals.description,
        promptTemplate: vals.promptTemplate,
        parameters: (distilledResult.extractedSlots || []).map((slot) => ({
          name: slot.name,
          label: slot.label,
          type: slot.name === 'quantity' || slot.name === 'unitPrice' ? 'number' : 'string',
          required: true,
          defaultValue: slot.sample,
        })),
        actionType: vals.category === 'sales' ? 'create_sales_order' : vals.category === 'supply_chain' ? 'procure_compare' : 'general_qa',
        usageCount: 1,
        author: 'AI Distillation Engine (Auto-Distilled)',
        updatedAt: 'Just now',
        aiDistilledReason: vals.reason || distilledResult.reason,
        confidenceScore: distilledResult.confidence,
      };

      onSaveDistilledSkill(newSkill);
      onClose();
      message.success(`🎉 AI distilled skill [${newSkill.name}] successfully saved! Type ${newSkill.command} in any session to invoke immediately.`);
    });
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={760}
      title={
        <Space align="center">
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 18,
            }}
          >
            🧠
          </div>
          <div>
            <Title level={4} style={{ margin: 0, color: 'var(--openarp-text-primary)', fontWeight: 700 }}>
              AI Skill Distiller
            </Title>
            <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>
              Autonomously distills standardized, reusable skills from conversation context and user habits
            </Text>
          </div>
        </Space>
      }
      styles={{
        content: {
          background: 'var(--openarp-surface)',
          border: '1px solid var(--openarp-border)',
          boxShadow: isDark ? '0 24px 64px rgba(0, 0, 0, 0.85)' : '0 10px 30px rgba(0, 0, 0, 0.1)',
          padding: 24,
        },
      }}
    >
      {/* Distilling Progress Indicator */}
      <div
        style={{
          background: isDark ? 'rgba(22, 32, 50, 0.6)' : '#f8fafc',
          borderRadius: 12,
          padding: '16px 20px',
          margin: '16px 0 20px',
          border: '1px solid var(--openarp-border)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12, alignItems: 'center' }}>
          <Space>
            <SyncOutlined spin={analyzingStep < 3} style={{ color: isDark ? '#c084fc' : '#7e22ce', fontSize: 16 }} />
            <Text style={{ color: 'var(--openarp-text-primary)', fontWeight: 600 }}>
              {analyzingStep === 0 && 'Scanning current session and historical intent chains...'}
              {analyzingStep === 1 && 'Extracting dynamic entity slots and risk gate constraints...'}
              {analyzingStep === 2 && 'Constructing standardized prompt templates and Pareto operators...'}
              {analyzingStep === 3 && '✨ Skill distillation complete! Standardized skill proposal ready'}
            </Text>
          </Space>
          <Tag color={analyzingStep === 3 ? 'success' : 'purple'} style={{ borderRadius: 10 }}>
            {analyzingStep === 3 ? '100% Ready' : `${(analyzingStep + 1) * 25}% Computing`}
          </Tag>
        </div>

        <Steps
          size="small"
          current={analyzingStep}
          items={[
            { title: 'Intent Analysis' },
            { title: 'Slot Extraction' },
            { title: 'Prompt Synthesis' },
            { title: 'Ready to Publish' },
          ]}
        />
      </div>

      {analyzingStep < 3 ? (
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <div style={{ fontSize: 40, marginBottom: 16 }}>⚡</div>
          <Text style={{ color: '#94a3b8' }}>
            OpenARP Agent is analyzing recurring interaction paths and decision preferences...
          </Text>
        </div>
      ) : (
        distilledResult && (
          <div>
            <Alert
              type="success"
              showIcon
              style={{
                background: 'rgba(16, 185, 129, 0.1)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                borderRadius: 8,
                marginBottom: 18,
              }}
              message={
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: '#34d399', fontWeight: 600 }}>
                    💡 Distilled Reason: {distilledResult.reason}
                  </Text>
                  <Tag color="cyan">Confidence: {(distilledResult.confidence * 100).toFixed(0)}%</Tag>
                </div>
              }
            />

            <Form form={form} layout="vertical">
              <Row gutter={16}>
                <Col span={14}>
                  <Form.Item name="name" label="Distilled Skill Name" rules={[{ required: true }]}>
                    <Input />
                  </Form.Item>
                </Col>
                <Col span={5}>
                  <Form.Item name="icon" label="Icon Emoji" rules={[{ required: true }]}>
                    <Input maxLength={2} />
                  </Form.Item>
                </Col>
                <Col span={5}>
                  <Form.Item name="command" label="Assigned Command" rules={[{ required: true }]}>
                    <Input />
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item name="description" label="Skill Description" rules={[{ required: true }]}>
                <Input />
              </Form.Item>

              <Form.Item name="promptTemplate" label="AI Standardized Prompt Template" rules={[{ required: true }]}>
                <TextArea rows={3} />
              </Form.Item>

              {/* Extracted Slots display */}
              <div style={{ marginBottom: 20 }}>
                <Text style={{ color: '#94a3b8', fontSize: 13, display: 'block', marginBottom: 8 }}>
                  🎯 <strong>AI Auto-Extracted Dynamic Slots (Parameters):</strong>
                </Text>
                <Space wrap>
                  {distilledResult.extractedSlots.map((slot) => (
                    <Tag
                      key={slot.name}
                      color="geekblue"
                      style={{
                        padding: '4px 10px',
                        borderRadius: 6,
                        background: 'rgba(59, 130, 246, 0.15)',
                        border: '1px solid rgba(59, 130, 246, 0.3)',
                        color: '#93c5fd',
                      }}
                    >
                      <code>{`{{${slot.name}}}`}</code> : {slot.label} (e.g.: {slot.sample})
                    </Tag>
                  ))}
                </Space>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: 16 }}>
                <Button onClick={onClose} style={{ borderRadius: 8 }}>
                  Cancel
                </Button>
                <Button
                  type="primary"
                  icon={<SaveOutlined />}
                  style={{
                    background: 'linear-gradient(135deg, #a855f7 0%, #6366f1 100%)',
                    borderColor: 'transparent',
                    fontWeight: 600,
                    borderRadius: 8,
                    boxShadow: '0 4px 14px rgba(168, 85, 247, 0.4)',
                  }}
                  onClick={handleSaveToSkills}
                >
                  Save to Skill Hub
                </Button>
              </div>
            </Form>
          </div>
        )
      )}
    </Modal>
  );
};
