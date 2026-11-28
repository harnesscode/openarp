import React, { useState, useMemo } from 'react';
import {
  Card, Tag, Button, Typography, Space, Input, Row, Col,
  Form, Select, Badge, Tooltip, message, Popconfirm, Empty,
  Statistic, Tabs, Modal,
} from 'antd';
import {
  ThunderboltOutlined, PlusOutlined, DeleteOutlined, EditOutlined,
  SearchOutlined, RobotOutlined, CheckCircleOutlined, CodeOutlined,
  PlayCircleOutlined, BulbOutlined, ArrowRightOutlined,
  ExperimentOutlined, SafetyCertificateOutlined, ReloadOutlined,
  CompassOutlined, SendOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '@openarp/client';
import { WorkbenchSkill, SkillCategory, SkillSource } from './workbench/types';
import {
  getStoredSkills, saveStoredSkills,
  getStoredSessions,
  fetchSkillsFromApi, saveSkillToApi, deleteSkillFromApi, sendWorkbenchChatApi,
} from './workbench/skillData';
import { AiSkillDistillerModal } from './workbench/AiSkillDistillerModal';

const { Title, Text, Paragraph } = Typography;
const { Search, TextArea } = Input;

const CATEGORY_LABELS: Record<SkillCategory, string> = {
  sales: 'Sales',
  supply_chain: 'Supply Chain',
  finance: 'Finance',
  risk_control: 'Risk & Credit',
  general: 'General',
};

const SUGGESTED_ICONS = ['⚡', '🛡️', '📊', '💰', '🤖', '📑', '🔍', '⚙️', '🎯', '🚀'];

export function SkillsPage() {
  const navigate = useNavigate();
  const { isDark } = useTheme();

  // Skills state
  const [skills, setSkills] = useState<WorkbenchSkill[]>(() => getStoredSkills());
  const [activeTab, setActiveTab] = useState<'all' | 'builtin' | 'custom' | 'ai_distilled'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchKeyword, setSearchKeyword] = useState<string>('');

  // AI Distiller Modal
  const [isAiDistillerOpen, setIsAiDistillerOpen] = useState(false);

  // Editor Modal
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState<WorkbenchSkill | null>(null);
  const [form] = Form.useForm();

  // Test / Playground Modal
  const [testingSkill, setTestingSkill] = useState<WorkbenchSkill | null>(null);
  const [testParamValues, setTestParamValues] = useState<Record<string, any>>({});

  // Statistics
  const stats = useMemo(() => {
    const total = skills.length;
    const builtinCount = skills.filter((s) => s.source === 'builtin').length;
    const customCount = skills.filter((s) => s.source === 'custom').length;
    const aiCount = skills.filter((s) => s.source === 'ai_distilled').length;
    const totalUsage = skills.reduce((acc, curr) => acc + (curr.usageCount || 0), 0);
    return { total, builtinCount, customCount, aiCount, totalUsage };
  }, [skills]);

  // Filter skills
  const filteredSkills = useMemo(() => {
    return skills.filter((s) => {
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
  }, [skills, activeTab, categoryFilter, searchKeyword]);

  // Sync skills from backend on mount
  React.useEffect(() => {
    fetchSkillsFromApi().then((data) => {
      if (data && data.length > 0) setSkills(data);
    });
  }, []);

  // Skill save / update / delete handlers
  const handleSaveSkill = (updated: WorkbenchSkill) => {
    setSkills((prev) => {
      const exists = prev.some((s) => s.id === updated.id);
      const next = exists ? prev.map((s) => (s.id === updated.id ? updated : s)) : [updated, ...prev];
      return next;
    });
    saveSkillToApi(updated);
  };

  const handleDeleteSkill = (skillId: string) => {
    setSkills((prev) => {
      const next = prev.filter((s) => s.id !== skillId);
      return next;
    });
    deleteSkillFromApi(skillId);
    message.success('Skill deleted successfully!');
  };

  const handleSaveDistilledSkill = (newSkill: WorkbenchSkill) => {
    handleSaveSkill(newSkill);
    setIsAiDistillerOpen(false);
    message.success(`Successfully distilled and deployed skill [${newSkill.name}]!`);
  };

  // Open custom editor
  const handleOpenCreateCustomSkill = () => {
    setEditingSkill(null);
    form.resetFields();
    form.setFieldsValue({
      category: 'sales',
      icon: '⚡',
      actionType: 'create_sales_order',
      promptTemplate: 'Automated business execution for [{{target}}].',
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
      handleSaveSkill(updated);
      setIsEditorOpen(false);
      message.success(`Skill [${updated.name}] successfully ${editingSkill ? 'updated' : 'created'}!`);
    });
  };

  // Launch skill in Workbench
  const handleLaunchInWorkbench = (skill: WorkbenchSkill) => {
    // Increment usage count
    const updated: WorkbenchSkill = {
      ...skill,
      usageCount: (skill.usageCount || 0) + 1,
      updatedAt: 'Just now',
    };
    handleSaveSkill(updated);
    navigate(`/admin/operations?useSkill=${skill.id}`);
  };

  const [isSandboxRunning, setIsSandboxRunning] = useState(false);
  const [sandboxOutput, setSandboxOutput] = useState<string | null>(null);

  // Open Testing Modal
  const handleOpenTestingModal = (skill: WorkbenchSkill) => {
    setTestingSkill(skill);
    setSandboxOutput(null);
    setIsSandboxRunning(false);
    const initialVals: Record<string, any> = {};
    if (skill.parameters) {
      skill.parameters.forEach((p) => {
        initialVals[p.name] = p.defaultValue !== undefined ? p.defaultValue : '';
      });
    }
    setTestParamValues(initialVals);
  };

  // Computed live compiled prompt in test sandbox
  const liveCompiledPrompt = useMemo(() => {
    if (!testingSkill) return '';
    let result = testingSkill.promptTemplate;
    Object.entries(testParamValues).forEach(([k, v]) => {
      const regex = new RegExp(`\\{\\{${k}\\}\\}`, 'g');
      result = result.replace(regex, String(v || ''));
    });
    return result;
  }, [testingSkill, testParamValues]);

  // Execute in test sandbox
  const handleRunSandbox = async () => {
    if (!testingSkill || !liveCompiledPrompt) return;
    setIsSandboxRunning(true);
    setSandboxOutput(null);
    try {
      const res = await sendWorkbenchChatApi('sandbox-test', liveCompiledPrompt, testingSkill);
      setSandboxOutput(res.reply);
      message.success('Sandbox inference executed successfully!');
    } catch (err: any) {
      setSandboxOutput(`Execution failed: ${err.message}`);
    } finally {
      setIsSandboxRunning(false);
    }
  };

  return (
    <div style={{ maxWidth: 1400, margin: '0 auto' }}>
      {/* ─── Top Header Banner ──────────────────────────────────────────────── */}
      <div
        style={{
          background: isDark
            ? 'var(--openarp-surface)'
            : 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
          border: '1px solid var(--openarp-border)',
          borderRadius: 16,
          padding: '24px 28px',
          marginBottom: 24,
          boxShadow: isDark ? '0 8px 32px rgba(0, 0, 0, 0.35)' : '0 2px 8px rgba(0, 0, 0, 0.04)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <Space align="start" size={16}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #6366f1 0%, #38bdf8 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: isDark ? '0 0 20px rgba(99, 102, 241, 0.45)' : '0 4px 12px rgba(99, 102, 241, 0.25)',
              }}
            >
              <ThunderboltOutlined style={{ fontSize: 26, color: '#ffffff' }} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Title level={3} style={{ color: 'var(--openarp-text-primary)', margin: 0, fontWeight: 700 }}>
                  Enterprise Skills Hub
                </Title>
                <Tag
                  style={{
                    background: isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe',
                    border: isDark ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid #bae6fd',
                    color: isDark ? '#38bdf8' : '#0284c7',
                    borderRadius: 10,
                    fontWeight: 600,
                  }}
                >
                  Prompt Templating · Intent Slots · Dynamic Distillation
                </Tag>
              </div>
              <Paragraph style={{ color: 'var(--openarp-text-secondary)', margin: '6px 0 0', fontSize: 13, maxWidth: 800 }}>
                Unified repository for enterprise capabilities: standard built-in skills, custom-authored workflows, and AI-distilled patterns extracted from conversational chat history.
              </Paragraph>
            </div>
          </Space>

          <Space size={12}>
            <Button
              type="primary"
              icon={<BulbOutlined />}
              style={{
                background: 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)',
                borderColor: 'transparent',
                borderRadius: 8,
                fontWeight: 600,
                height: 38,
                boxShadow: '0 0 16px rgba(168, 85, 247, 0.35)',
              }}
              onClick={() => setIsAiDistillerOpen(true)}
            >
              ✨ AI Distill New Skill
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              style={{
                background: '#3b82f6',
                borderColor: '#3b82f6',
                borderRadius: 8,
                fontWeight: 600,
                height: 38,
              }}
              onClick={handleOpenCreateCustomSkill}
            >
              Write Custom Skill
            </Button>
            <Button
              icon={<ArrowRightOutlined />}
              style={{
                background: isDark ? 'var(--openarp-surface-secondary)' : '#ffffff',
                borderColor: 'var(--openarp-border)',
                color: 'var(--openarp-text-primary)',
                borderRadius: 8,
                height: 38,
              }}
              onClick={() => navigate('/admin/operations')}
            >
              Launch in Workbench
            </Button>
          </Space>
        </div>

        {/* ─── Metric Stats Row ────────────────────────────────────────────── */}
        <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--openarp-border)' }}>
          <Row gutter={[20, 16]}>
            <Col xs={12} sm={8} md={4} lg={4}>
              <Card
                bordered={false}
                style={{ background: isDark ? 'var(--openarp-surface-secondary)' : '#f8fafc', borderRadius: 10, border: '1px solid var(--openarp-border)' }}
                bodyStyle={{ padding: '12px 16px' }}
              >
                <Statistic
                  title={<Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>Total Catalog Skills</Text>}
                  value={stats.total}
                  valueStyle={{ color: 'var(--openarp-text-primary)', fontSize: 22, fontWeight: 700 }}
                />
              </Card>
            </Col>
            <Col xs={12} sm={8} md={4} lg={4}>
              <Card
                bordered={false}
                style={{ background: isDark ? 'var(--openarp-surface-secondary)' : '#f8fafc', borderRadius: 10, border: '1px solid var(--openarp-border)' }}
                bodyStyle={{ padding: '12px 16px' }}
              >
                <Statistic
                  title={<Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>Standard Built-in</Text>}
                  value={stats.builtinCount}
                  valueStyle={{ color: isDark ? '#38bdf8' : '#0284c7', fontSize: 22, fontWeight: 700 }}
                />
              </Card>
            </Col>
            <Col xs={12} sm={8} md={4} lg={4}>
              <Card
                bordered={false}
                style={{ background: isDark ? 'var(--openarp-surface-secondary)' : '#f8fafc', borderRadius: 10, border: '1px solid var(--openarp-border)' }}
                bodyStyle={{ padding: '12px 16px' }}
              >
                <Statistic
                  title={<Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>Custom Authored</Text>}
                  value={stats.customCount}
                  valueStyle={{ color: isDark ? '#60a5fa' : '#2563eb', fontSize: 22, fontWeight: 700 }}
                />
              </Card>
            </Col>
            <Col xs={12} sm={8} md={4} lg={4}>
              <Card
                bordered={false}
                style={{ background: isDark ? 'rgba(168, 85, 247, 0.1)' : '#faf5ff', borderRadius: 10, border: isDark ? '1px solid rgba(168, 85, 247, 0.25)' : '1px solid #e9d5ff' }}
                bodyStyle={{ padding: '12px 16px' }}
              >
                <Statistic
                  title={<Text style={{ color: isDark ? '#c084fc' : '#7e22ce', fontSize: 12 }}>✨ AI Distilled</Text>}
                  value={stats.aiCount}
                  valueStyle={{ color: isDark ? '#c084fc' : '#7e22ce', fontSize: 22, fontWeight: 700 }}
                />
              </Card>
            </Col>
            <Col xs={12} sm={8} md={4} lg={4}>
              <Card
                bordered={false}
                style={{ background: isDark ? 'var(--openarp-surface-secondary)' : '#f8fafc', borderRadius: 10, border: '1px solid var(--openarp-border)' }}
                bodyStyle={{ padding: '12px 16px' }}
              >
                <Statistic
                  title={<Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>Total Invocations</Text>}
                  value={stats.totalUsage}
                  valueStyle={{ color: isDark ? '#34d399' : '#059669', fontSize: 22, fontWeight: 700 }}
                />
              </Card>
            </Col>
            <Col xs={12} sm={8} md={4} lg={4}>
              <Card
                bordered={false}
                style={{ background: isDark ? 'var(--openarp-surface-secondary)' : '#f8fafc', borderRadius: 10, border: '1px solid var(--openarp-border)' }}
                bodyStyle={{ padding: '12px 16px' }}
              >
                <Statistic
                  title={<Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>Intent Alignment</Text>}
                  value={98.8}
                  suffix="%"
                  valueStyle={{ color: isDark ? '#fbbf24' : '#d97706', fontSize: 22, fontWeight: 700 }}
                />
              </Card>
            </Col>
          </Row>
        </div>
      </div>

      {/* ─── Filter & Search Bar ────────────────────────────────────────────── */}
      <div
        style={{
          background: 'var(--openarp-surface)',
          border: '1px solid var(--openarp-border)',
          borderRadius: 12,
          padding: '14px 20px',
          marginBottom: 20,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 14,
        }}
      >
        <Tabs
          activeKey={activeTab}
          onChange={(k) => setActiveTab(k as any)}
          style={{ marginBottom: 0 }}
          items={[
            { key: 'all', label: `All Skills (${skills.length})` },
            { key: 'builtin', label: `Standard Built-in (${skills.filter((s) => s.source === 'builtin').length})` },
            { key: 'custom', label: `Custom Authored (${skills.filter((s) => s.source === 'custom').length})` },
            {
              key: 'ai_distilled',
              label: (
                <Space size={6}>
                  <span>✨ AI Distilled</span>
                  <Badge
                    count={skills.filter((s) => s.source === 'ai_distilled').length}
                    style={{ backgroundColor: '#8b5cf6' }}
                  />
                </Space>
              ),
            },
          ]}
        />

        <Space size={12}>
          <Select
            value={categoryFilter}
            onChange={setCategoryFilter}
            style={{ width: 140 }}
            options={[
              { value: 'all', label: 'All Domains' },
              { value: 'sales', label: 'Sales' },
              { value: 'supply_chain', label: 'Supply Chain' },
              { value: 'finance', label: 'Finance' },
              { value: 'risk_control', label: 'Risk & Credit' },
              { value: 'general', label: 'General' },
            ]}
          />
          <Search
            placeholder="Search skill name, slash command (/order), or description..."
            allowClear
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            style={{ width: 280 }}
          />
        </Space>
      </div>

      {/* ─── Skills Grid ────────────────────────────────────────────────────── */}
      {filteredSkills.length === 0 ? (
        <Card
          style={{
            background: 'var(--openarp-surface)',
            border: '1px dashed var(--openarp-border)',
            borderRadius: 12,
            padding: '48px 0',
            textAlign: 'center',
          }}
        >
          <Empty description={<span style={{ color: '#64748b' }}>No matching enterprise skills found</span>}>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleOpenCreateCustomSkill}
              style={{ marginTop: 12, borderRadius: 8 }}
            >
              Create New Skill
            </Button>
          </Empty>
        </Card>
      ) : (
        <Row gutter={[20, 20]}>
          {filteredSkills.map((skill) => {
            const isAi = skill.source === 'ai_distilled';
            const isCustom = skill.source === 'custom';

            return (
              <Col xs={24} lg={12} key={skill.id}>
                <Card
                  hoverable
                  style={{
                    background: isDark
                      ? (isAi
                        ? 'linear-gradient(135deg, rgba(139, 92, 246, 0.12) 0%, #19191c 100%)'
                        : isCustom
                        ? 'linear-gradient(135deg, rgba(59, 130, 246, 0.08) 0%, #19191c 100%)'
                        : 'var(--openarp-surface)')
                      : (isAi
                        ? 'linear-gradient(135deg, #faf5ff 0%, #ffffff 100%)'
                        : isCustom
                        ? 'linear-gradient(135deg, #eff6ff 0%, #ffffff 100%)'
                        : 'var(--openarp-surface)'),
                    border: isAi
                      ? (isDark ? '1px solid rgba(168, 85, 247, 0.4)' : '1px solid #e9d5ff')
                      : isCustom
                      ? (isDark ? '1px solid rgba(59, 130, 246, 0.35)' : '1px solid #bfdbfe')
                      : '1px solid var(--openarp-border)',
                    borderRadius: 14,
                    transition: 'all 0.25s ease',
                    boxShadow: isDark
                      ? (isAi ? '0 4px 20px rgba(168, 85, 247, 0.1)' : 'none')
                      : '0 2px 8px rgba(0, 0, 0, 0.04)',
                  }}
                  bodyStyle={{ padding: 20 }}
                >
                  {/* Card Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                    <Space align="center" size={12}>
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 10,
                          background: isAi
                            ? (isDark ? 'rgba(168, 85, 247, 0.2)' : '#f3e8ff')
                            : isCustom
                            ? (isDark ? 'rgba(59, 130, 246, 0.2)' : '#dbeafe')
                            : (isDark ? 'rgba(99, 102, 241, 0.2)' : '#e0e7ff'),
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 22,
                          border: isAi
                            ? (isDark ? '1px solid rgba(168, 85, 247, 0.35)' : '1px solid #d8b4fe')
                            : '1px solid var(--openarp-border)',
                        }}
                      >
                        {skill.icon}
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <Text strong style={{ color: 'var(--openarp-text-primary)', fontSize: 16 }}>
                            {skill.name}
                          </Text>
                          <Tag
                            style={{
                              borderRadius: 4,
                              fontFamily: 'monospace',
                              fontSize: 11,
                              background: isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe',
                              borderColor: 'transparent',
                              color: isDark ? '#38bdf8' : '#0284c7',
                              fontWeight: 600,
                            }}
                          >
                            {skill.command}
                          </Tag>
                        </div>
                        <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>
                          {CATEGORY_LABELS[skill.category]} · {skill.author}
                        </Text>
                      </div>
                    </Space>

                    <div>
                      {isAi && (
                        <Tag color="purple" style={{ borderRadius: 10, fontSize: 11, border: 'none', padding: '2px 8px' }}>
                          ✨ AI Distilled
                        </Tag>
                      )}
                      {isCustom && (
                        <Tag color="blue" style={{ borderRadius: 10, fontSize: 11, border: 'none', padding: '2px 8px' }}>
                          👤 Custom Authored
                        </Tag>
                      )}
                      {skill.source === 'builtin' && (
                        <Tag color="default" style={{ borderRadius: 10, fontSize: 11, border: 'none', padding: '2px 8px' }}>
                          Standard Built-in
                        </Tag>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  <Paragraph
                    ellipsis={{ rows: 2 }}
                    style={{ color: 'var(--openarp-text-secondary)', fontSize: 13, margin: '10px 0 12px', minHeight: 40 }}
                  >
                    {skill.description}
                  </Paragraph>

                  {/* AI Distilled Reason */}
                  {skill.aiDistilledReason && (
                    <div
                      style={{
                        background: isDark ? 'rgba(168, 85, 247, 0.12)' : '#faf5ff',
                        border: isDark ? '1px solid rgba(168, 85, 247, 0.25)' : '1px solid #e9d5ff',
                        borderRadius: 8,
                        padding: '8px 12px',
                        marginBottom: 12,
                        fontSize: 12,
                        color: isDark ? '#d8b4fe' : '#7e22ce',
                      }}
                    >
                      💡 <strong>Distillation Context:</strong> {skill.aiDistilledReason}
                    </div>
                  )}

                  {/* Parameters Preview */}
                  {skill.parameters && skill.parameters.length > 0 && (
                    <div style={{ marginBottom: 14 }}>
                      <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 11, display: 'block', marginBottom: 4 }}>
                        Slots & Parameters:
                      </Text>
                      <Space size={6} wrap>
                        {skill.parameters.map((p) => (
                          <Tag
                            key={p.name}
                            style={{
                              borderRadius: 4,
                              fontSize: 11,
                              background: isDark ? 'rgba(255, 255, 255, 0.05)' : '#f4f4f5',
                              borderColor: 'var(--openarp-border)',
                              color: 'var(--openarp-text-primary)',
                            }}
                          >
                            <span style={{ color: isDark ? '#38bdf8' : '#0284c7' }}>{`{{${p.name}}}`}</span>
                            <span style={{ opacity: 0.65, marginLeft: 4 }}>({p.label})</span>
                          </Tag>
                        ))}
                      </Space>
                    </div>
                  )}

                  {/* Card Footer Actions */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderTop: '1px solid var(--openarp-border)',
                      paddingTop: 12,
                      marginTop: 4,
                    }}
                  >
                    <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>
                      Called <strong style={{ color: isDark ? '#38bdf8' : '#0284c7' }}>{skill.usageCount}</strong> times · Updated {skill.updatedAt}
                    </Text>

                    <Space size={8}>
                      <Tooltip title="Test parameters and prompt compilation in sandbox">
                        <Button
                          type="text"
                          size="small"
                          icon={<ExperimentOutlined style={{ color: 'var(--openarp-text-secondary)' }} />}
                          onClick={() => handleOpenTestingModal(skill)}
                          style={{ borderRadius: 6, color: 'var(--openarp-text-primary)' }}
                        >
                          Sandbox Test
                        </Button>
                      </Tooltip>

                      {(isCustom || isAi) && (
                        <>
                          <Tooltip title="Edit Skill">
                            <Button
                              type="text"
                              size="small"
                              icon={<EditOutlined style={{ color: 'var(--openarp-text-secondary)' }} />}
                              onClick={() => handleEditSkill(skill)}
                              style={{ borderRadius: 6 }}
                            />
                          </Tooltip>
                          <Popconfirm
                            title="Are you sure you want to delete this skill?"
                            onConfirm={() => handleDeleteSkill(skill.id)}
                            okText="Delete"
                            cancelText="Cancel"
                          >
                            <Button
                              type="text"
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                              style={{ borderRadius: 6 }}
                            />
                          </Popconfirm>
                        </>
                      )}

                      <Button
                        type="primary"
                        size="small"
                        icon={<PlayCircleOutlined />}
                        style={{
                          background: 'linear-gradient(135deg, #4f46e5 0%, #0284c7 100%)',
                          borderColor: 'transparent',
                          color: '#ffffff',
                          borderRadius: 6,
                          fontWeight: 600,
                          boxShadow: '0 0 10px rgba(79, 70, 229, 0.35)',
                        }}
                        onClick={() => handleLaunchInWorkbench(skill)}
                      >
                        Run in Workbench
                      </Button>
                    </Space>
                  </div>
                </Card>
              </Col>
            );
          })}
        </Row>
      )}

      {/* ─── Custom Skill Editor Modal ──────────────────────────────────────── */}
      <Modal
        open={isEditorOpen}
        onCancel={() => setIsEditorOpen(false)}
        onOk={handleSubmitEditor}
        okText={editingSkill ? 'Save Changes' : 'Create Now'}
        cancelText="Cancel"
        title={
          <span style={{ color: 'var(--openarp-text-primary)', fontWeight: 700 }}>
            {editingSkill ? `Edit Skill: ${editingSkill.name}` : 'Create Custom Enterprise Skill'}
          </span>
        }
        width={680}
        styles={{
          content: {
            background: 'var(--openarp-surface)',
            border: '1px solid var(--openarp-border)',
            boxShadow: isDark ? '0 20px 60px rgba(0, 0, 0, 0.8)' : '0 10px 30px rgba(0, 0, 0, 0.1)',
          },
        }}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Row gutter={16}>
            <Col span={16}>
              <Form.Item
                name="name"
                label={<span style={{ color: 'var(--openarp-text-primary)' }}>Skill Name</span>}
                rules={[{ required: true, message: 'Please enter skill name' }]}
              >
                <Input placeholder="e.g. Expedited Direct Delivery Approval" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="icon"
                label={<span style={{ color: 'var(--openarp-text-primary)' }}>Skill Icon (Emoji)</span>}
              >
                <Select
                  options={SUGGESTED_ICONS.map((i) => ({ value: i, label: `${i} Icon` }))}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="command"
                label={<span style={{ color: 'var(--openarp-text-primary)' }}>Slash Command (starts with /)</span>}
                rules={[{ required: true, message: 'Please enter slash command' }]}
              >
                <Input placeholder="e.g. /rush-order" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="category"
                label={<span style={{ color: 'var(--openarp-text-primary)' }}>Business Domain</span>}
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { value: 'sales', label: 'Sales' },
                    { value: 'supply_chain', label: 'Supply Chain' },
                    { value: 'finance', label: 'Finance' },
                    { value: 'risk_control', label: 'Risk & Credit' },
                    { value: 'general', label: 'General' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="description"
            label={<span style={{ color: 'var(--openarp-text-primary)' }}>Description</span>}
            rules={[{ required: true, message: 'Please describe the skill and its workflow scenario' }]}
          >
            <Input placeholder="e.g. Verifies whether special orders meet expedited lead time and cash discount terms" />
          </Form.Item>

          <Form.Item
            name="promptTemplate"
            label={
              <Space>
                <span style={{ color: 'var(--openarp-text-primary)' }}>Prompt Execution Template (supports {`{{variable}}`} placeholders)</span>
              </Space>
            }
            rules={[{ required: true, message: 'Please enter prompt template' }]}
          >
            <TextArea
              rows={4}
              placeholder="e.g. Expedite order for customer [{{customer}}] with material [{{material}}] for [{{quantity}}] tons directly to site."
            />
          </Form.Item>

          <Form.Item
            name="actionType"
            label={<span style={{ color: 'var(--openarp-text-primary)' }}>Mounted Action Contract</span>}
          >
            <Select
              options={[
                { value: 'create_sales_order', label: 'Generate Draft Sales Order (create_sales_order)' },
                { value: 'create_purchase_order', label: 'Initiate SCM Procurement Sourcing (create_purchase_order)' },
                { value: 'check_credit', label: 'Audit Customer Credit Risk (check_credit)' },
                { value: 'reconcile_finance', label: 'Execute Financial Reconciliation (reconcile_finance)' },
                { value: 'custom_flow', label: 'General Collaboration Flow (custom_flow)' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* ─── Sandbox Test Modal ─────────────────────────────────────────────── */}
      <Modal
        open={!!testingSkill}
        onCancel={() => setTestingSkill(null)}
        footer={null}
        title={
          <Space>
            <ExperimentOutlined style={{ color: isDark ? '#38bdf8' : '#0284c7' }} />
            <span style={{ color: 'var(--openarp-text-primary)', fontWeight: 700 }}>
              Skill Sandbox Testing: {testingSkill?.name} ({testingSkill?.command})
            </span>
          </Space>
        }
        width={720}
        styles={{
          content: {
            background: 'var(--openarp-surface)',
            border: '1px solid var(--openarp-border)',
            boxShadow: isDark ? '0 20px 60px rgba(0, 0, 0, 0.85)' : '0 10px 30px rgba(0, 0, 0, 0.1)',
          },
        }}
      >
        {testingSkill && (
          <div style={{ marginTop: 16 }}>
            <Paragraph style={{ color: 'var(--openarp-text-secondary)', fontSize: 13 }}>
              {testingSkill.description}
            </Paragraph>

            <div
              style={{
                background: isDark ? 'rgba(15, 23, 42, 0.65)' : '#f8fafc',
                border: '1px solid var(--openarp-border)',
                borderRadius: 10,
                padding: 16,
                marginBottom: 16,
              }}
            >
              <Text strong style={{ color: 'var(--openarp-text-primary)', display: 'block', marginBottom: 12 }}>
                Simulate Dynamic Parameter Slots:
              </Text>
              <Row gutter={[12, 12]}>
                {testingSkill.parameters && testingSkill.parameters.length > 0 ? (
                  testingSkill.parameters.map((p) => (
                    <Col span={12} key={p.name}>
                      <div style={{ marginBottom: 4 }}>
                        <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>{p.label} ({`{{${p.name}}}`}):</Text>
                      </div>
                      <Input
                        value={testParamValues[p.name] || ''}
                        onChange={(e) =>
                          setTestParamValues((prev) => ({ ...prev, [p.name]: e.target.value }))
                        }
                        placeholder={String(p.defaultValue || '')}
                      />
                    </Col>
                  ))
                ) : (
                  <Col span={24}>
                    <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>No explicit slot parameters required for this skill; executes system intent directly.</Text>
                  </Col>
                )}
              </Row>
            </div>

            <div
              style={{
                background: isDark ? 'rgba(2, 6, 23, 0.8)' : '#f8fafc',
                border: isDark ? '1px solid rgba(56, 189, 248, 0.25)' : '1px solid var(--openarp-border)',
                borderRadius: 10,
                padding: 16,
                marginBottom: 20,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Text strong style={{ color: isDark ? '#38bdf8' : '#0284c7', fontSize: 12 }}>
                  Live Compiled Prompt Preview (Hydrated Natural Language):
                </Text>
                <Tag color="cyan" style={{ fontSize: 10 }}>READY</Tag>
              </div>
              <div
                style={{
                  fontFamily: 'monospace',
                  fontSize: 13,
                  color: isDark ? '#f1f5f9' : '#0f172a',
                  background: isDark ? 'rgba(0, 0, 0, 0.4)' : '#ffffff',
                  padding: '10px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--openarp-border)',
                  lineHeight: 1.6,
                }}
              >
                {liveCompiledPrompt || 'No preview available'}
              </div>
            </div>

            {sandboxOutput && (
              <div
                style={{
                  background: isDark ? 'rgba(16, 185, 129, 0.08)' : '#f0fdf4',
                  border: isDark ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid #bbf7d0',
                  borderRadius: 10,
                  padding: 16,
                  marginBottom: 20,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <CheckCircleOutlined style={{ color: '#10b981' }} />
                  <Text strong style={{ color: isDark ? '#34d399' : '#059669', fontSize: 12 }}>
                    Real Agent Runtime Output:
                  </Text>
                </div>
                <div
                  style={{
                    whiteSpace: 'pre-wrap',
                    fontSize: 12.5,
                    color: isDark ? '#e2e8f0' : '#1e293b',
                    lineHeight: 1.6,
                  }}
                >
                  {sandboxOutput}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <Button onClick={() => setTestingSkill(null)}>Close Test</Button>
              <Button
                icon={<ExperimentOutlined />}
                loading={isSandboxRunning}
                onClick={handleRunSandbox}
              >
                Execute Sandbox Inference
              </Button>
              <Button
                type="primary"
                icon={<SendOutlined />}
                style={{
                  background: 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)',
                  borderColor: 'transparent',
                  fontWeight: 600,
                }}
                onClick={() => {
                  setTestingSkill(null);
                  handleLaunchInWorkbench(testingSkill);
                }}
              >
                Send Instruction to Workbench
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ─── AI Skill Distiller Modal ───────────────────────────────────────── */}
      <AiSkillDistillerModal
        open={isAiDistillerOpen}
        onClose={() => setIsAiDistillerOpen(false)}
        allSessions={getStoredSessions()}
        currentSession={getStoredSessions()[0]}
        onSaveDistilledSkill={handleSaveDistilledSkill}
      />
    </div>
  );
}
