import React, { useState } from 'react';
import {
  Modal, Tabs, Card, Tag, Button, Typography, Space, Input, Row, Col,
  Form, Select, Badge, Tooltip, message, Popconfirm, Divider, Empty,
} from 'antd';
import {
  ThunderboltOutlined, PlusOutlined, DeleteOutlined, EditOutlined,
  SearchOutlined, RobotOutlined, CheckCircleOutlined, CodeOutlined,
  PlayCircleOutlined, UserOutlined, SafetyCertificateOutlined,
  BulbOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';
import { WorkbenchSkill, SkillCategory, SkillSource } from './types';

const { Title, Text, Paragraph } = Typography;
const { Search, TextArea } = Input;

interface SkillCenterModalProps {
  open: boolean;
  onClose: () => void;
  skills: WorkbenchSkill[];
  onSaveSkill: (skill: WorkbenchSkill) => void;
  onDeleteSkill: (skillId: string) => void;
  onSelectSkillToUse: (skill: WorkbenchSkill) => void;
  onOpenAiDistiller: () => void;
}

export const SkillCenterModal: React.FC<SkillCenterModalProps> = ({
  open,
  onClose,
  skills,
  onSaveSkill,
  onDeleteSkill,
  onSelectSkillToUse,
  onOpenAiDistiller,
}) => {
  const { isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<'all' | 'builtin' | 'custom' | 'ai_distilled'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  
  // Custom skill editing modal
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState<WorkbenchSkill | null>(null);
  const [form] = Form.useForm();

  // Filter skills
  const filteredSkills = skills.filter((s) => {
    if (activeTab !== 'all' && s.source !== activeTab) return false;
    if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
    if (searchKeyword) {
      const kw = searchKeyword.toLowerCase();
      return (
        s.name.toLowerCase().includes(kw) ||
        s.command.toLowerCase().includes(kw) ||
        s.description.toLowerCase().includes(kw)
      );
    }
    return true;
  });

  const handleOpenCreateCustomSkill = () => {
    setEditingSkill(null);
    form.resetFields();
    form.setFieldsValue({
      category: 'sales',
      icon: '⚡',
      actionType: 'create_sales_order',
    });
    setIsEditorOpen(true);
  };

  const handleEditSkill = (s: WorkbenchSkill) => {
    setEditingSkill(s);
    form.setFieldsValue({
      name: s.name,
      icon: s.icon,
      command: s.command,
      category: s.category,
      description: s.description,
      promptTemplate: s.promptTemplate,
      actionType: s.actionType,
    });
    setIsEditorOpen(true);
  };

  const handleSubmitEditor = () => {
    form.validateFields().then((vals) => {
      const updated: WorkbenchSkill = {
        id: editingSkill ? editingSkill.id : `skill-custom-${Date.now()}`,
        name: vals.name,
        icon: vals.icon || '⚡',
        command: vals.command.startsWith('/') ? vals.command : `/${vals.command}`,
        category: vals.category,
        source: editingSkill ? editingSkill.source : 'custom',
        description: vals.description,
        promptTemplate: vals.promptTemplate,
        parameters: editingSkill ? editingSkill.parameters : [
          { name: 'param1', label: 'Param 1', type: 'string', required: true }
        ],
        actionType: vals.actionType,
        usageCount: editingSkill ? editingSkill.usageCount : 0,
        author: editingSkill ? editingSkill.author : 'Custom Authored',
        updatedAt: 'Just now',
      };
      onSaveSkill(updated);
      setIsEditorOpen(false);
      message.success(`Skill [${updated.name}] successfully ${editingSkill ? 'updated' : 'created'}!`);
    });
  };

  const categoryLabels: Record<SkillCategory, string> = {
    sales: 'Sales Operations',
    supply_chain: 'Supply Chain',
    finance: 'Finance & Ledger',
    risk_control: 'Risk & Credit',
    general: 'General Operations',
  };

  return (
    <>
      <Modal
        open={open}
        onCancel={onClose}
        footer={null}
        width={1000}
        title={
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingRight: 32 }}>
            <Space align="center">
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 8,
                  background: 'linear-gradient(135deg, #6366f1 0%, #38bdf8 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 18,
                }}
              >
                ⚡
              </div>
              <div>
                <Title level={4} style={{ margin: 0, color: '#f8fafc', fontWeight: 700 }}>
                  OpenARP Skills Hub
                </Title>
                <Text style={{ color: '#94a3b8', fontSize: 12 }}>
                  Manage and author custom skills, or use AI to distill skills from workflow habits
                </Text>
              </div>
            </Space>

            <Space>
              <Button
                type="primary"
                icon={<BulbOutlined />}
                style={{
                  background: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
                  borderColor: 'transparent',
                  fontWeight: 600,
                  borderRadius: 8,
                }}
                onClick={() => {
                  onClose();
                  onOpenAiDistiller();
                }}
              >
                ✨ AI Distill New Skill
              </Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                style={{ background: '#3b82f6', borderColor: '#3b82f6', borderRadius: 8, fontWeight: 600 }}
                onClick={handleOpenCreateCustomSkill}
              >
                Author Custom Skill
              </Button>
            </Space>
          </div>
        }
        styles={{
          content: {
            background: 'var(--openarp-surface)',
            border: '1px solid var(--openarp-border)',
            boxShadow: isDark ? '0 20px 60px rgba(0, 0, 0, 0.8)' : '0 10px 30px rgba(0, 0, 0, 0.1)',
            padding: 24,
          },
        }}
      >
        {/* Filter bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '16px 0', gap: 12, flexWrap: 'wrap' }}>
          <Tabs
            activeKey={activeTab}
            onChange={(k) => setActiveTab(k as any)}
            style={{ marginBottom: 0 }}
            items={[
              { key: 'all', label: `All Skills (${skills.length})` },
              { key: 'builtin', label: `Builtin (${skills.filter((s) => s.source === 'builtin').length})` },
              { key: 'custom', label: `Custom (${skills.filter((s) => s.source === 'custom').length})` },
              {
                key: 'ai_distilled',
                label: (
                  <Space size={4}>
                    <span>AI Distilled</span>
                    <Badge count={skills.filter((s) => s.source === 'ai_distilled').length} style={{ backgroundColor: '#8b5cf6' }} />
                  </Space>
                ),
              },
            ]}
          />

          <Space>
            <Select
              value={categoryFilter}
              onChange={setCategoryFilter}
              style={{ width: 150 }}
              options={[
                { value: 'all', label: 'All Domains' },
                { value: 'sales', label: 'Sales Operations' },
                { value: 'supply_chain', label: 'Supply Chain' },
                { value: 'finance', label: 'Finance & Ledger' },
                { value: 'risk_control', label: 'Risk & Credit' },
              ]}
            />
            <Search
              placeholder="Search skill name, command, or description..."
              allowClear
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              style={{ width: 260 }}
            />
          </Space>
        </div>

        {/* Skill Card Grid */}
        <div style={{ maxHeight: '60vh', overflowY: 'auto', paddingRight: 4 }}>
          {filteredSkills.length === 0 ? (
            <div style={{ padding: '60px 0', textAlign: 'center' }}>
              <Empty description={<span style={{ color: 'var(--openarp-text-secondary)' }}>No matching business skills found</span>} />
            </div>
          ) : (
            <Row gutter={[16, 16]}>
              {filteredSkills.map((skill) => {
                const isAi = skill.source === 'ai_distilled';
                const isCustom = skill.source === 'custom';

                return (
                  <Col xs={24} md={12} key={skill.id}>
                    <Card
                      style={{
                        background: isDark
                          ? (isAi
                            ? 'linear-gradient(135deg, rgba(139, 92, 246, 0.1) 0%, rgba(15, 23, 42, 0.8) 100%)'
                            : 'rgba(22, 32, 50, 0.7)')
                          : (isAi
                            ? 'linear-gradient(135deg, #faf5ff 0%, #ffffff 100%)'
                            : 'var(--openarp-surface)'),
                        border: isAi
                          ? (isDark ? '1px solid rgba(168, 85, 247, 0.35)' : '1px solid #e9d5ff')
                          : isCustom
                          ? (isDark ? '1px solid rgba(59, 130, 246, 0.35)' : '1px solid #bfdbfe')
                          : '1px solid var(--openarp-border)',
                        borderRadius: 12,
                        transition: 'all 0.2s ease',
                      }}
                      bodyStyle={{ padding: 18 }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                        <Space align="center">
                          <span style={{ fontSize: 24 }}>{skill.icon}</span>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <Text strong style={{ color: 'var(--openarp-text-primary)', fontSize: 15 }}>
                                {skill.name}
                              </Text>
                              <Tag
                                color="processing"
                                style={{
                                  borderRadius: 4,
                                  fontFamily: 'monospace',
                                  fontSize: 11,
                                  background: isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe',
                                  borderColor: 'transparent',
                                  color: isDark ? '#38bdf8' : '#0284c7',
                                }}
                              >
                                {skill.command}
                              </Tag>
                            </div>
                            <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 11 }}>
                              {categoryLabels[skill.category]} · {skill.author}
                            </Text>
                          </div>
                        </Space>

                        <div>
                          {isAi && (
                            <Tag color="purple" style={{ borderRadius: 10, fontSize: 10, border: 'none' }}>
                              ✨ AI Distilled
                            </Tag>
                          )}
                          {isCustom && (
                            <Tag color="blue" style={{ borderRadius: 10, fontSize: 10, border: 'none' }}>
                              👤 Custom
                            </Tag>
                          )}
                          {skill.source === 'builtin' && (
                            <Tag color="default" style={{ borderRadius: 10, fontSize: 10, border: 'none' }}>
                              Standard
                            </Tag>
                          )}
                        </div>
                      </div>

                      <Paragraph
                        ellipsis={{ rows: 2 }}
                        style={{ color: 'var(--openarp-text-secondary)', fontSize: 12, margin: '8px 0 12px', minHeight: 36 }}
                      >
                        {skill.description}
                      </Paragraph>

                      {skill.aiDistilledReason && (
                        <div
                          style={{
                            background: isDark ? 'rgba(168, 85, 247, 0.12)' : '#faf5ff',
                            border: isDark ? 'none' : '1px solid #e9d5ff',
                            borderRadius: 6,
                            padding: '6px 10px',
                            marginBottom: 10,
                            fontSize: 11,
                            color: isDark ? '#d8b4fe' : '#7e22ce',
                          }}
                        >
                          💡 <strong>Distilled Reason:</strong> {skill.aiDistilledReason}
                        </div>
                      )}

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          borderTop: '1px solid var(--openarp-border)',
                          paddingTop: 10,
                          fontSize: 12,
                        }}
                      >
                        <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 11 }}>
                          Invoked {skill.usageCount} times · Updated {skill.updatedAt}
                        </Text>

                        <Space size={6}>
                          {(isCustom || isAi) && (
                            <>
                              <Tooltip title="Edit skill definition">
                                <Button
                                  type="text"
                                  size="small"
                                  icon={<EditOutlined style={{ color: '#94a3b8' }} />}
                                  onClick={() => handleEditSkill(skill)}
                                />
                              </Tooltip>
                              <Popconfirm
                                title="Are you sure you want to delete this skill?"
                                onConfirm={() => onDeleteSkill(skill.id)}
                                okText="Delete"
                                cancelText="Cancel"
                              >
                                <Button
                                  type="text"
                                  size="small"
                                  danger
                                  icon={<DeleteOutlined />}
                                />
                              </Popconfirm>
                            </>
                          )}

                          <Button
                            type="primary"
                            size="small"
                            icon={<PlayCircleOutlined />}
                            style={{
                              background: 'rgba(99, 102, 241, 0.25)',
                              borderColor: 'rgba(99, 102, 241, 0.4)',
                              color: '#a5b4fc',
                              borderRadius: 6,
                            }}
                            onClick={() => {
                              onSelectSkillToUse(skill);
                              onClose();
                            }}
                          >
                            Execute in Chat
                          </Button>
                        </Space>
                      </div>
                    </Card>
                  </Col>
                );
              })}
            </Row>
          )}
        </div>
      </Modal>

      {/* Editor Modal for Custom / Edit Skill */}
      <Modal
        open={isEditorOpen}
        onCancel={() => setIsEditorOpen(false)}
        onOk={handleSubmitEditor}
        title={
          <Space>
            <CodeOutlined style={{ color: '#6366f1' }} />
            <span style={{ color: 'var(--openarp-text-primary)' }}>
              {editingSkill ? `Edit Skill: ${editingSkill.name}` : 'Author Business Skill (Custom Skill)'}
            </span>
          </Space>
        }
        okText="Save & Publish to Workbench"
        cancelText="Cancel"
        width={680}
        styles={{
          content: {
            background: 'var(--openarp-surface)',
            border: '1px solid var(--openarp-border)',
            boxShadow: isDark ? '0 20px 60px rgba(0, 0, 0, 0.9)' : '0 10px 30px rgba(0, 0, 0, 0.1)',
          },
        }}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Row gutter={16}>
            <Col span={14}>
              <Form.Item name="name" label="Skill Name" rules={[{ required: true, message: 'Please enter skill name' }]}>
                <Input placeholder="e.g. Urgent Inter-Warehouse Transfer Approval" />
              </Form.Item>
            </Col>
            <Col span={5}>
              <Form.Item name="icon" label="Icon Emoji" rules={[{ required: true }]}>
                <Input placeholder="⚡" maxLength={2} />
              </Form.Item>
            </Col>
            <Col span={5}>
              <Form.Item name="command" label="Command Shortcut" rules={[{ required: true }]}>
                <Input placeholder="/custom-flow" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="category" label="Business Domain" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'sales', label: 'Sales Operations (Sales)' },
                    { value: 'supply_chain', label: 'Supply Chain & SCM (SCM)' },
                    { value: 'finance', label: 'Finance & Ledger (Finance)' },
                    { value: 'risk_control', label: 'Risk & Credit (Risk)' },
                    { value: 'general', label: 'General Operations (General)' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="actionType" label="Action Binding" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'create_sales_order', label: 'Sales Order Creation & ACID Commit' },
                    { value: 'check_credit', label: 'Credit Penetration & Liquidity Risk Check' },
                    { value: 'procure_compare', label: 'Supplier Price Comparison & Delivery Ranking' },
                    { value: 'generate_collection', label: 'Commercial Debt Collection & Payment Notice' },
                    { value: 'general_qa', label: 'General Domain Reasoning & Recommendations' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="description" label="Description" rules={[{ required: true }]}>
            <Input placeholder="Describe scenarios and pain points solved by this skill..." />
          </Form.Item>

          <Form.Item
            name="promptTemplate"
            label={
              <Space>
                <span>AI Prompt Template</span>
                <Text style={{ color: '#64748b', fontSize: 11 }}>Supports {'{{param}}'} dynamic slots</Text>
              </Space>
            }
            rules={[{ required: true, message: 'Please define prompt template logic' }]}
          >
            <TextArea
              rows={4}
              placeholder="e.g. When the user invokes this command, first verify the credit rating of {{customer}}..."
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};
