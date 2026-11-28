import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Card, Table, Tag, Typography, Space, Input, Select, Button, Badge, Row, Col,
  Modal, Form, message, Avatar, Alert, Empty,
} from 'antd';
import {
  UserOutlined, ReloadOutlined, SearchOutlined, PlusOutlined,
  SafetyCertificateOutlined, MailOutlined, CrownOutlined,
  TeamOutlined, EyeInvisibleOutlined, ApiOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';
import {
  fusionFetch,
  getActivePersona,
  PERSONA_CHANGE_EVENT,
  PersonaRole,
} from '../services/fusionApi';

const { Title, Text, Paragraph } = Typography;

export interface UserAccountItem {
  id: string | number;
  username: string;
  nickname?: string;
  email?: string;
  phone?: string;
  role?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

const PERSONA_META: Record<PersonaRole, { label: string; color: string }> = {
  cfo: { label: 'CFO / Admin', color: 'purple' },
  sales: { label: '华东销售 / 区域脱敏', color: 'cyan' },
  mcp: { label: 'WorkBuddy MCP / 受限网关', color: 'orange' },
};

export function UsersManagementPage() {
  const { isDark } = useTheme();

  const [users, setUsers] = useState<UserAccountItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [activePersona, setActivePersonaState] = useState<PersonaRole>(getActivePersona());

  const [searchKeyword, setSearchKeyword] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  // Register Modal
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [form] = Form.useForm();

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    try {
      const res = await fusionFetch<any>('/api/users?pageSize=100', { method: 'GET' });
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setUsers(list);
    } catch (err: any) {
      setUsers([]);
      setApiError(err?.message || '获取用户列表失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    const onPersonaChange = () => {
      setActivePersonaState(getActivePersona());
    };
    window.addEventListener(PERSONA_CHANGE_EVENT, onPersonaChange);
    return () => window.removeEventListener(PERSONA_CHANGE_EVENT, onPersonaChange);
  }, []);

  const stats = useMemo(() => {
    const totalCount = users.length;
    const seatGovernedCount = users.filter((u) =>
      ['root', 'admin', 'developer', 'builder'].includes(String(u.role || '').toLowerCase()),
    ).length;
    const freeCollaboratorCount = totalCount - seatGovernedCount;
    const activeCount = users.filter((u) => (u.status || 'active') === 'active').length;
    return { totalCount, seatGovernedCount, freeCollaboratorCount, activeCount };
  }, [users]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const roleVal = String(u.role || 'member').toLowerCase();
      if (roleFilter !== 'all' && roleVal !== roleFilter) return false;
      if (searchKeyword) {
        const kw = searchKeyword.toLowerCase();
        return (
          String(u.username || '').toLowerCase().includes(kw) ||
          String(u.nickname || '').toLowerCase().includes(kw) ||
          String(u.email || '').toLowerCase().includes(kw) ||
          roleVal.includes(kw)
        );
      }
      return true;
    });
  }, [users, roleFilter, searchKeyword]);

  const handleRegisterUser = async (values: any) => {
    setRegistering(true);
    try {
      await fusionFetch('/api/users/register', {
        method: 'POST',
        body: JSON.stringify({
          values: {
            username: values.username,
            nickname: values.nickname || values.username,
            email: values.email || undefined,
            phone: values.phone || undefined,
            password: values.password,
            role: values.role || 'member',
            status: 'active',
          },
        }),
      });
      message.success(`成员 [${values.nickname || values.username}] 注册成功`);
      setIsRegisterOpen(false);
      form.resetFields();
      await loadUsers();
    } catch (err: any) {
      message.error(`注册失败: ${err?.message || '未知错误'}`);
    } finally {
      setRegistering(false);
    }
  };

  const cardBg = isDark ? '#19191c' : '#ffffff';
  const borderColor = isDark ? '#27272a' : '#e4e4e7';
  const textPrimary = isDark ? '#f4f4f5' : '#18181b';
  const textSecondary = isDark ? '#a1a1aa' : '#71717a';

  const columns = [
    {
      title: '成员账号 / 身份',
      key: 'user',
      render: (_: any, r: UserAccountItem) => {
        const displayName = r.nickname || r.username;
        const role = String(r.role || 'member').toLowerCase();
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Avatar
              size={32}
              icon={<UserOutlined />}
              style={{
                background:
                  role === 'root'
                    ? '#8b5cf6'
                    : role === 'admin'
                      ? '#2563eb'
                      : role === 'developer' || role === 'builder'
                        ? '#0891b2'
                        : '#10b981',
                color: '#ffffff',
                fontSize: 14,
                fontWeight: 600,
              }}
            >
              {displayName[0]?.toUpperCase()}
            </Avatar>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontWeight: 600, fontSize: 13.5, color: textPrimary }}>
                  {displayName}
                </span>
                <code style={{ fontSize: 11, color: textSecondary }}>@{r.username}</code>
              </div>
              <div style={{ fontSize: 11.5, color: textSecondary, display: 'flex', alignItems: 'center', gap: 4 }}>
                <MailOutlined style={{ fontSize: 11 }} />
                <span>{r.email || '未绑定邮箱'}</span>
              </div>
            </div>
          </div>
        );
      },
    },
    {
      title: '平台角色与席位类型',
      dataIndex: 'role',
      key: 'role',
      width: 240,
      render: (role: string) => {
        const key = String(role || 'member').toLowerCase();
        const roleMap: Record<string, { label: string; color: string; seatType: string }> = {
          root: { label: 'Root Admin', color: 'purple', seatType: '组织治理席位' },
          admin: { label: 'Admin (管理员)', color: 'blue', seatType: '组织治理席位' },
          developer: { label: 'Builder (构建者)', color: 'cyan', seatType: '组织治理席位' },
          builder: { label: 'Builder (构建者)', color: 'cyan', seatType: '组织治理席位' },
          approver: { label: 'Approver (业务审批人)', color: 'green', seatType: '免费不限人数' },
          member: { label: 'Member / Approver', color: 'green', seatType: '免费不限人数' },
          viewer: { label: 'Viewer (只读查看者)', color: 'default', seatType: '免费不限人数' },
          auditor: { label: 'Auditor (只读审计)', color: 'gold', seatType: '免费不限人数' },
        };
        const cfg = roleMap[key] || { label: role || 'member', color: 'default', seatType: '免费不限人数' };
        return (
          <Space size={6} wrap>
            <Tag color={cfg.color} style={{ borderRadius: 4, fontWeight: 500, margin: 0 }}>
              {cfg.label}
            </Tag>
            <span style={{ fontSize: 11, color: textSecondary }}>{cfg.seatType}</span>
          </Space>
        );
      },
    },
    {
      title: '账号状态',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (st: string) => {
        const active = (st || 'active') === 'active';
        return (
          <Badge
            status={active ? 'success' : 'error'}
            text={
              <span style={{ fontSize: 12, color: active ? '#10b981' : '#ef4444' }}>
                {st || 'active'}
              </span>
            }
          />
        );
      },
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (ts: string) => (
        <span style={{ fontSize: 12, color: textSecondary }}>
          {ts ? new Date(ts).toLocaleString() : '-'}
        </span>
      ),
    },
  ];

  const personaTag = PERSONA_META[activePersona];

  return (
    <div className="openarp-page-container" style={{ minHeight: '100%' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 24 }}>👥</span>
            <Title level={3} style={{ margin: 0, fontWeight: 700, letterSpacing: '-0.02em', color: textPrimary }}>
              组织成员与 ABAC 权限治理
            </Title>
            <Tag color="purple" style={{ borderRadius: 6, fontWeight: 500, fontSize: 11 }}>
              ABAC Fine-Grained Governance
            </Tag>
            <Tag color={personaTag.color} style={{ borderRadius: 6, fontWeight: 500, fontSize: 11 }}>
              当前演示视角：{personaTag.label}
            </Tag>
          </div>
          <Paragraph style={{ color: textSecondary, margin: '6px 0 0', fontSize: 13, maxWidth: 900 }}>
            直连服务端真实用户存储（<code>GET /api/users</code> 与 <code>POST /api/users/register</code>），
            结合 ABAC 属性权限矩阵与组织席位策略，统一治理构建者、管理员、审批人与查看者身份。
          </Paragraph>
        </div>

        <Space>
          <Button icon={<ReloadOutlined />} loading={loading} onClick={loadUsers}>
            刷新列表
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              form.resetFields();
              form.setFieldsValue({ role: 'member' });
              setIsRegisterOpen(true);
            }}
          >
            注册新成员
          </Button>
        </Space>
      </div>

      {/* OpenARP v2.0 Commercial Licensing Banner */}
      <Alert
        type="info"
        showIcon
        icon={<CrownOutlined />}
        style={{
          marginBottom: 18,
          borderRadius: 8,
          background: isDark ? 'rgba(139, 92, 246, 0.12)' : '#f5f3ff',
          borderColor: isDark ? 'rgba(139, 92, 246, 0.35)' : '#ddd6fe',
        }}
        message={
          <span style={{ fontWeight: 600, color: textPrimary }}>
            OpenARP v2.0 商业授权与席位策略
          </span>
        }
        description={
          <span style={{ fontSize: 13, color: textPrimary }}>
            构建者（Builder）与管理员受组织席位治理，业务审批人（Approver）与只读查看者全员免费不限人数
          </span>
        }
      />

      {apiError && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 18, borderRadius: 8 }}
          message="用户接口访问受限或返回错误（GET /api/users?pageSize=100）"
          description={apiError}
          action={
            <Button size="small" onClick={loadUsers}>
              重试
            </Button>
          }
        />
      )}

      {/* KPI Cards */}
      <Row gutter={[14, 14]} style={{ marginBottom: 18 }}>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>真实已注册成员</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: textPrimary }}>{stats.totalCount}</span>
              <span style={{ fontSize: 12, color: '#10b981' }}>{stats.activeCount} Active</span>
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>Builder / 管理员席位</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: '#8b5cf6' }}>{stats.seatGovernedCount}</span>
              <span style={{ fontSize: 12, color: textSecondary }}>受组织席位治理</span>
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>审批人 / 只读查看者</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: '#10b981' }}>{stats.freeCollaboratorCount}</span>
              <span style={{ fontSize: 12, color: textSecondary }}>全员免费不限人数</span>
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: cardBg, borderColor }}>
            <div style={{ fontSize: 12, color: textSecondary, marginBottom: 4 }}>ABAC 运行态视角</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 16, fontWeight: 700, color: isDark ? '#60a5fa' : '#2563eb' }}>
                {personaTag.label}
              </span>
            </div>
          </Card>
        </Col>
      </Row>

      {/* ABAC Persona Role Guide */}
      <Row gutter={[14, 14]} style={{ marginBottom: 18 }}>
        <Col xs={24} md={8}>
          <Card
            size="small"
            style={{
              borderRadius: 8,
              background: cardBg,
              borderColor: activePersona === 'cfo' ? '#8b5cf6' : borderColor,
              height: '100%',
            }}
          >
            <Space style={{ marginBottom: 6 }}>
              <SafetyCertificateOutlined style={{ color: '#8b5cf6' }} />
              <Text strong style={{ color: textPrimary }}>CFO / Admin</Text>
              <Tag color="purple" style={{ margin: 0, fontSize: 10 }}>全量明文权限</Tag>
            </Space>
            <div style={{ fontSize: 12, color: textSecondary, lineHeight: 1.5 }}>
              查看完整 <code>costFloor</code> 成本底价与全组织利润敞口，具备 HITL 审批签发及 RFC 8785 存证落库权限。
            </div>
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card
            size="small"
            style={{
              borderRadius: 8,
              background: cardBg,
              borderColor: activePersona === 'sales' ? '#06b6d4' : borderColor,
              height: '100%',
            }}
          >
            <Space style={{ marginBottom: 6 }}>
              <EyeInvisibleOutlined style={{ color: '#06b6d4' }} />
              <Text strong style={{ color: textPrimary }}>华东销售 / 区域脱敏</Text>
              <Tag color="cyan" style={{ margin: 0, fontSize: 10 }}>ABAC 行/列脱敏</Tag>
            </Space>
            <div style={{ fontSize: 12, color: textSecondary, lineHeight: 1.5 }}>
              按所属区域执行行级数据隔离，<code>costFloor</code> 等核心财务敏感列自动脱敏为 <code>*** (ABAC 已脱敏)</code>。
            </div>
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card
            size="small"
            style={{
              borderRadius: 8,
              background: cardBg,
              borderColor: activePersona === 'mcp' ? '#f59e0b' : borderColor,
              height: '100%',
            }}
          >
            <Space style={{ marginBottom: 6 }}>
              <ApiOutlined style={{ color: '#f59e0b' }} />
              <Text strong style={{ color: textPrimary }}>WorkBuddy MCP / 受限网关</Text>
              <Tag color="orange" style={{ margin: 0, fontSize: 10 }}>5 级权限管道</Tag>
            </Space>
            <div style={{ fontSize: 12, color: textSecondary, lineHeight: 1.5 }}>
              外部 AI Agent / MCP 客户端接入视角，所有工具与资源读取均经过 5 级安全管道审查并写入不可篡改审计流。
            </div>
          </Card>
        </Col>
      </Row>

      {/* Filter Toolbar */}
      <Card
        size="small"
        style={{
          marginBottom: 16,
          borderRadius: 8,
          background: cardBg,
          borderColor,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 10, flex: 1, minWidth: 260 }}>
            <Input
              prefix={<SearchOutlined style={{ color: textSecondary }} />}
              placeholder="搜索用户名、昵称、邮箱或角色..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              allowClear
              style={{ maxWidth: 340 }}
            />
            <Select
              value={roleFilter}
              onChange={setRoleFilter}
              style={{ width: 180 }}
              options={[
                { value: 'all', label: '全部角色' },
                { value: 'root', label: 'Root Admin' },
                { value: 'admin', label: 'Admin (管理员)' },
                { value: 'developer', label: 'Builder (构建者)' },
                { value: 'member', label: 'Member / Approver' },
                { value: 'auditor', label: 'Auditor (审计员)' },
              ]}
            />
          </div>
          <div style={{ fontSize: 12, color: textSecondary }}>
            当前匹配：<strong style={{ color: textPrimary }}>{filteredUsers.length}</strong> 位真实成员
          </div>
        </div>
      </Card>

      {/* Users Table */}
      <Card
        style={{
          borderRadius: 8,
          background: cardBg,
          borderColor,
          overflow: 'hidden',
        }}
      >
        <Table
          dataSource={filteredUsers}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 15, showSizeChanger: true }}
          size="middle"
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  apiError
                    ? `无法展示用户列表：${apiError}`
                    : '服务端暂未返回成员数据，请先登录或点击右上角「注册新成员」'
                }
              />
            ),
          }}
        />
      </Card>

      {/* Register User Modal */}
      <Modal
        title="注册新成员 (POST /api/users/register)"
        open={isRegisterOpen}
        onCancel={() => setIsRegisterOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={registering}
        okText="提交注册"
        cancelText="取消"
        width={520}
      >
        <Form form={form} layout="vertical" onFinish={handleRegisterUser}>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                label="用户名 (username)"
                name="username"
                rules={[{ required: true, message: '请输入用户名' }]}
              >
                <Input placeholder="例如：analyst_01" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="显示名称 (nickname)" name="nickname">
                <Input placeholder="例如：张明" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={14}>
              <Form.Item
                label="工作邮箱 (email)"
                name="email"
                rules={[{ type: 'email', message: '请输入有效的邮箱格式' }]}
              >
                <Input placeholder="user@corp.com" />
              </Form.Item>
            </Col>
            <Col span={10}>
              <Form.Item label="角色 (role)" name="role" initialValue="member">
                <Select
                  options={[
                    { value: 'member', label: 'Approver / Member (免费)' },
                    { value: 'developer', label: 'Builder (席位治理)' },
                    { value: 'admin', label: 'Admin (席位治理)' },
                    { value: 'auditor', label: 'Auditor (免费只读)' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            label="初始密码 (password)"
            name="password"
            rules={[{ required: true, message: '请输入初始密码' }]}
          >
            <Input.Password placeholder="请输入登录密码" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
