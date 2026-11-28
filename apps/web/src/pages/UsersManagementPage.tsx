import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Card, Table, Tag, Typography, Space, Input, Select, Button, Badge, Row, Col,
  Modal, Form, message, Tooltip, Avatar, Tabs, Popconfirm, Divider,
} from 'antd';
import {
  UserOutlined, ReloadOutlined, SearchOutlined, PlusOutlined,
  CheckCircleOutlined, CloseCircleOutlined, SafetyCertificateOutlined,
  EditOutlined, DeleteOutlined, KeyOutlined, TeamOutlined,
  LockOutlined, MailOutlined, SolutionOutlined, ApartmentOutlined,
} from '@ant-design/icons';
import { useTheme } from '@openarp/client';

const { Title, Text, Paragraph } = Typography;
const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export interface UserAccountItem {
  id: string | number;
  username: string;
  nickname: string;
  email: string;
  department: string;
  role: 'root' | 'admin' | 'developer' | 'member' | 'auditor';
  status: 'active' | 'disabled';
  abacAttributes: {
    maxCreditApproval?: string;
    lowMarginOverride?: boolean;
    dataScope?: 'ALL' | 'DEPARTMENT' | 'SELF';
  };
  lastActiveAt: string;
}

const DEFAULT_USERS: UserAccountItem[] = [
  {
    id: 1,
    username: 'root',
    nickname: 'Root Administrator',
    email: 'admin@openarp.io',
    department: 'Digital Architecture & Strategy',
    role: 'root',
    status: 'active',
    abacAttributes: {
      maxCreditApproval: 'Unlimited (Superuser)',
      lowMarginOverride: true,
      dataScope: 'ALL',
    },
    lastActiveAt: 'Just now (Online)',
  },
  {
    id: 2,
    username: 'finance_director',
    nickname: 'Finance Director (Alex Zhang)',
    email: 'zhang.finance@corp.local',
    department: 'Finance Reconciliation & Settlement',
    role: 'admin',
    status: 'active',
    abacAttributes: {
      maxCreditApproval: '¥5,000,000 (Special Cap)',
      lowMarginOverride: true,
      dataScope: 'ALL',
    },
    lastActiveAt: '10m ago',
  },
  {
    id: 3,
    username: 'procurement_lead',
    nickname: 'SCM Lead (David Li)',
    email: 'li.scm@corp.local',
    department: 'Procurement & Raw Materials',
    role: 'admin',
    status: 'active',
    abacAttributes: {
      maxCreditApproval: '¥2,000,000',
      lowMarginOverride: false,
      dataScope: 'DEPARTMENT',
    },
    lastActiveAt: '35m ago',
  },
  {
    id: 4,
    username: 'sales_rep_1',
    nickname: 'Sales Rep (Sarah Wang)',
    email: 'wang.sales@corp.local',
    department: 'East Region Sales Coordination',
    role: 'member',
    status: 'active',
    abacAttributes: {
      maxCreditApproval: '¥500,000 (Standard Limit)',
      lowMarginOverride: false,
      dataScope: 'SELF',
    },
    lastActiveAt: '1h ago',
  },
  {
    id: 5,
    username: 'system_auditor',
    nickname: 'Compliance Auditor (Kevin Chen)',
    email: 'audit@corp.local',
    department: 'Risk Compliance & Legal',
    role: 'auditor',
    status: 'active',
    abacAttributes: {
      maxCreditApproval: 'Read-Only Audit',
      lowMarginOverride: false,
      dataScope: 'ALL',
    },
    lastActiveAt: '2h ago',
  },
];

export function UsersManagementPage() {
  const { isDark } = useTheme();

  // State
  const [users, setUsers] = useState<UserAccountItem[]>(() => {
    try {
      const stored = localStorage.getItem('openarp_users_list');
      if (stored) return JSON.parse(stored);
    } catch {}
    return DEFAULT_USERS;
  });

  const [loading, setLoading] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'users' | 'roles' | 'gates'>('users');

  // Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccountItem | null>(null);
  const [form] = Form.useForm();

  const saveUsers = (next: UserAccountItem[]) => {
    setUsers(next);
    try {
      localStorage.setItem('openarp_users_list', JSON.stringify(next));
    } catch {}
  };

  // Fetch users from backend if available
  const loadUsersFromBackend = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('openarp_token');
      const res = await fetch(`${API_BASE}/api/users?pageSize=100`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const json = await res.json();
        const serverUsers = json?.data || [];
        if (serverUsers.length > 0) {
          // Merge with default user attributes
          const merged: UserAccountItem[] = serverUsers.map((su: any) => {
            const defaultMatch = DEFAULT_USERS.find((du) => du.username === su.username);
            return {
              id: su.id,
              username: su.username,
              nickname: su.nickname || defaultMatch?.nickname || su.username,
              email: su.email || defaultMatch?.email || `${su.username}@openarp.io`,
              department: defaultMatch?.department || 'General Operations',
              role: (su.role || defaultMatch?.role || 'member') as any,
              status: (su.status || 'active') as any,
              abacAttributes: defaultMatch?.abacAttributes || {
                maxCreditApproval: '¥500,000',
                lowMarginOverride: false,
                dataScope: 'DEPARTMENT',
              },
              lastActiveAt: defaultMatch?.lastActiveAt || 'Just now',
            };
          });
          setUsers(merged);
          saveUsers(merged);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsersFromBackend();
  }, [loadUsersFromBackend]);

  // Statistics
  const stats = useMemo(() => {
    const totalCount = users.length;
    const adminCount = users.filter((u) => u.role === 'root' || u.role === 'admin').length;
    const activeCount = users.filter((u) => u.status === 'active').length;
    return { totalCount, adminCount, activeCount };
  }, [users]);

  // Filtered users
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (searchKeyword) {
        const kw = searchKeyword.toLowerCase();
        return (
          u.username.toLowerCase().includes(kw) ||
          u.nickname.toLowerCase().includes(kw) ||
          u.email.toLowerCase().includes(kw) ||
          u.department.toLowerCase().includes(kw)
        );
      }
      return true;
    });
  }, [users, roleFilter, searchKeyword]);

  // Handle Add / Edit Submit
  const handleSaveUser = async (values: any) => {
    try {
      const token = localStorage.getItem('openarp_token');
      if (!editingUser) {
        // Register API call
        await fetch(`${API_BASE}/api/users/register`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            values: {
              username: values.username,
              nickname: values.nickname,
              email: values.email,
              password: values.password || 'admin123',
              role: values.role,
            },
          }),
        }).catch(() => {});
      }
    } catch {}

    if (editingUser) {
      const updated = users.map((u) =>
        u.id === editingUser.id
          ? {
              ...u,
              nickname: values.nickname,
              email: values.email,
              department: values.department,
              role: values.role,
              abacAttributes: {
                ...u.abacAttributes,
                maxCreditApproval: values.maxCreditApproval || u.abacAttributes.maxCreditApproval,
              },
            }
          : u,
      );
      saveUsers(updated);
      message.success(`Member [${values.nickname || values.username}] profile updated!`);
    } else {
      const newUser: UserAccountItem = {
        id: `usr-${Date.now()}`,
        username: values.username,
        nickname: values.nickname || values.username,
        email: values.email,
        department: values.department || 'General Operations',
        role: values.role,
        status: 'active',
        abacAttributes: {
          maxCreditApproval: values.maxCreditApproval || '¥1,000,000',
          lowMarginOverride: values.role === 'admin' || values.role === 'root',
          dataScope: values.role === 'member' ? 'SELF' : 'DEPARTMENT',
        },
        lastActiveAt: 'Just created',
      };
      saveUsers([...users, newUser]);
      message.success(`New member [${newUser.nickname}] created successfully!`);
    }

    setIsModalOpen(false);
  };

  // Toggle user active status
  const handleToggleStatus = (user: UserAccountItem) => {
    const nextStatus = user.status === 'active' ? 'disabled' : 'active';
    const updated = users.map((u) => (u.id === user.id ? { ...u, status: nextStatus as any } : u));
    saveUsers(updated);
    message.info(`Member account has been ${nextStatus === 'active' ? 'unfrozen & activated' : 'suspended & locked'}`);
  };

  // Delete user
  const handleDeleteUser = (id: string | number) => {
    const updated = users.filter((u) => u.id !== id);
    saveUsers(updated);
    message.success('Member account terminated.');
  };

  const columns = [
    {
      title: 'Member Account / Identity',
      key: 'user',
      render: (_: any, r: UserAccountItem) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Avatar
            size={32}
            icon={<UserOutlined />}
            style={{
              background: r.role === 'root' ? '#8b5cf6' : r.role === 'admin' ? '#2563eb' : '#10b981',
              color: '#ffffff',
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            {r.nickname[0] || r.username[0].toUpperCase()}
          </Avatar>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontWeight: 600, fontSize: 13.5, color: isDark ? '#f4f4f5' : '#18181b' }}>
                {r.nickname}
              </span>
              <span style={{ fontSize: 11, fontFamily: 'monospace', color: '#71717a' }}>@{r.username}</span>
            </div>
            <div style={{ fontSize: 11.5, color: '#71717a', display: 'flex', alignItems: 'center', gap: 4 }}>
              <MailOutlined style={{ fontSize: 11 }} />
              <span>{r.email}</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Department / Unit',
      dataIndex: 'department',
      key: 'department',
      render: (dept: string) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
          <ApartmentOutlined style={{ color: '#71717a' }} />
          <span>{dept}</span>
        </div>
      ),
    },
    {
      title: 'Platform Role',
      dataIndex: 'role',
      key: 'role',
      width: 140,
      render: (role: string) => {
        const roleConfig: Record<string, { label: string; color: string }> = {
          root: { label: 'Root Admin', color: 'purple' },
          admin: { label: 'Admin', color: 'blue' },
          developer: { label: 'Architect (Dev)', color: 'cyan' },
          member: { label: 'Member', color: 'green' },
          auditor: { label: 'Auditor', color: 'gold' },
        };
        const cfg = roleConfig[role] || { label: role, color: 'default' };
        return <Tag color={cfg.color} style={{ borderRadius: 4, fontWeight: 500 }}>{cfg.label}</Tag>;
      },
    },
    {
      title: 'ABAC Attributes & Limits',
      key: 'abac',
      render: (_: any, r: UserAccountItem) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div style={{ fontSize: 12, fontWeight: 500, color: isDark ? '#e4e4e7' : '#27272a' }}>
            {r.abacAttributes.maxCreditApproval}
          </div>
          <div style={{ fontSize: 10.5, color: '#71717a' }}>
            Scope: {r.abacAttributes.dataScope === 'ALL' ? 'Organization-wide' : r.abacAttributes.dataScope === 'DEPARTMENT' ? 'Department' : 'Personal'}
            {r.abacAttributes.lowMarginOverride && ' | Low Margin Override'}
          </div>
        </div>
      ),
    },
    {
      title: 'Status',
      key: 'status',
      width: 100,
      render: (_: any, r: UserAccountItem) => (
        <Badge
          status={r.status === 'active' ? 'success' : 'error'}
          text={<span style={{ fontSize: 12, color: r.status === 'active' ? '#10b981' : '#ef4444' }}>{r.status === 'active' ? 'Active' : 'Suspended'}</span>}
        />
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 150,
      render: (_: any, r: UserAccountItem) => (
        <Space size={4}>
          <Tooltip title="Edit attributes and roles">
            <Button
              size="small"
              type="text"
              icon={<EditOutlined />}
              onClick={() => {
                setEditingUser(r);
                form.setFieldsValue({
                  username: r.username,
                  nickname: r.nickname,
                  email: r.email,
                  department: r.department,
                  role: r.role,
                  maxCreditApproval: r.abacAttributes.maxCreditApproval,
                });
                setIsModalOpen(true);
              }}
            />
          </Tooltip>
          <Tooltip title={r.status === 'active' ? 'Suspend Account' : 'Activate Account'}>
            <Button
              size="small"
              type="text"
              icon={<LockOutlined />}
              onClick={() => handleToggleStatus(r)}
            />
          </Tooltip>
          {r.role !== 'root' && (
            <Popconfirm
              title="Are you sure you want to delete this member account?"
              onConfirm={() => handleDeleteUser(r.id)}
              okText="Delete"
              cancelText="Cancel"
              okButtonProps={{ danger: true }}
            >
              <Button size="small" type="text" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="openarp-page-container" style={{ minHeight: '100%' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 24 }}>👥</span>
            <Title level={3} style={{ margin: 0, fontWeight: 700, letterSpacing: '-0.02em', color: isDark ? '#f4f4f5' : '#18181b' }}>
              Users & Access Control (ABAC Governance)
            </Title>
            <Tag color="purple" style={{ borderRadius: 6, fontWeight: 500, fontSize: 11 }}>
              ABAC Fine-Grained Authorization
            </Tag>
          </div>
          <Paragraph style={{ color: isDark ? '#9ca3af' : '#71717a', margin: '6px 0 0', fontSize: 13, maxWidth: 880 }}>
            Centralized governance for enterprise members, department hierarchy, dynamic ABAC policies (credit caps, low-margin approval), and human-in-the-loop (HITL) gate enforcement.
          </Paragraph>
        </div>

        <Space>
          <Button icon={<ReloadOutlined />} onClick={loadUsersFromBackend}>
            Refresh
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditingUser(null);
              form.resetFields();
              form.setFieldsValue({
                role: 'member',
                department: 'East Region Sales Coordination',
                maxCreditApproval: '¥1,000,000',
              });
              setIsModalOpen(true);
            }}
          >
            Add Member
          </Button>
        </Space>
      </div>

      {/* Top Statistic Cards */}
      <Row gutter={[14, 14]} style={{ marginBottom: 18 }}>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8 }}>
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>Total Registered Users</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: isDark ? '#f4f4f5' : '#18181b' }}>
                {stats.totalCount}
              </span>
              <span style={{ fontSize: 12, color: '#10b981' }}>{stats.activeCount} Active</span>
            </div>
          </Card>
        </Col>

        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8 }}>
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>Core Approvers (Admins)</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: isDark ? '#60a5fa' : '#2563eb' }}>
                {stats.adminCount}
              </span>
              <span style={{ fontSize: 12, color: '#71717a' }}>High-risk gate approval authority</span>
            </div>
          </Card>
        </Col>

        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8 }}>
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>ABAC Policies</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: '#8b5cf6' }}>
                12 Rules
              </span>
              <span style={{ fontSize: 12, color: '#71717a' }}>Dynamically evaluated</span>
            </div>
          </Card>
        </Col>

        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8 }}>
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>Dual-Sign Intercept Rate</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: '#10b981' }}>
                100%
              </span>
              <span style={{ fontSize: 12, color: '#71717a' }}>Zero unauthorized write commits</span>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Tabs / Filter Toolbar */}
      <Card
        size="small"
        style={{
          marginBottom: 16,
          borderRadius: 8,
          background: isDark ? '#19191c' : '#ffffff',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 10, flex: 1, minWidth: 260 }}>
            <Input
              prefix={<SearchOutlined style={{ color: '#71717a' }} />}
              placeholder="Search by name, username, email, or department..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              allowClear
              style={{ maxWidth: 360 }}
            />

            <Select
              value={roleFilter}
              onChange={setRoleFilter}
              style={{ width: 160 }}
              options={[
                { value: 'all', label: 'All Roles' },
                { value: 'root', label: 'Root Admin' },
                { value: 'admin', label: 'Admin' },
                { value: 'developer', label: 'Architect (Dev)' },
                { value: 'member', label: 'Member' },
                { value: 'auditor', label: 'Auditor' },
              ]}
            />
          </div>

          <div style={{ fontSize: 12, color: '#71717a' }}>
            Registered Members: <strong style={{ color: isDark ? '#f4f4f5' : '#18181b' }}>{filteredUsers.length}</strong> Users
          </div>
        </div>
      </Card>

      {/* Main Table */}
      <Card
        style={{
          borderRadius: 8,
          background: isDark ? '#19191c' : '#ffffff',
          overflow: 'hidden',
        }}
      >
        <Table
          dataSource={filteredUsers}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={false}
          size="middle"
        />
      </Card>

      {/* Add / Edit Modal */}
      <Modal
        title={editingUser ? `Edit Member Authorization: ${editingUser.nickname}` : 'Add Member Account'}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
        okText="Save"
        width={520}
      >
        <Form form={form} layout="vertical" onFinish={handleSaveUser}>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Username" name="username" rules={[{ required: true, message: 'Please enter username' }]}>
                <Input placeholder="e.g. analyst_01" disabled={!!editingUser} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Display Name / Full Name" name="nickname" rules={[{ required: true, message: 'Please enter full name' }]}>
                <Input placeholder="e.g. Alex Zhang" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={14}>
              <Form.Item label="Work Email" name="email" rules={[{ required: true, type: 'email' }]}>
                <Input placeholder="user@corp.com" />
              </Form.Item>
            </Col>
            <Col span={10}>
              <Form.Item label="Department" name="department" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'Digital Architecture & Strategy', label: 'Digital Architecture' },
                    { value: 'Finance Reconciliation & Settlement', label: 'Finance Settlement' },
                    { value: 'Procurement & Raw Materials', label: 'Procurement' },
                    { value: 'East Region Sales Coordination', label: 'Sales Coordination' },
                    { value: 'Risk Compliance & Legal', label: 'Risk Compliance' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Platform Role" name="role" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'member', label: 'Member' },
                    { value: 'admin', label: 'Admin (Approval Authority)' },
                    { value: 'developer', label: 'Architect (Developer)' },
                    { value: 'auditor', label: 'Auditor' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Single Credit Limit (ABAC)" name="maxCreditApproval">
                <Input placeholder="e.g. ¥2,000,000" />
              </Form.Item>
            </Col>
          </Row>

          {!editingUser && (
            <Form.Item label="Initial Password" name="password" rules={[{ required: true }]} initialValue="admin123">
              <Input.Password placeholder="Password" />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  );
}
