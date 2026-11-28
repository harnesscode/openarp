import React, { useState, useCallback, useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';
import {
  ClientApplication,
  SchemaComponentProvider,
  createAPIClient,
  APIClientProvider,
  DesignModeProvider,
  ThemeProvider,
  useTheme,
} from '@openarp/client';
import {
  ConfigProvider,
  theme,
  Spin,
  Form,
  Input,
  Button,
  Card,
  Typography,
  message,
  Row,
  Col,
  Statistic,
  Space,
  Tag,
  Table,
  Modal,
  Avatar,
  Select,
  Popconfirm,
  Upload,
} from 'antd';
import {
  UserOutlined,
  LockOutlined,
  ThunderboltOutlined,
  ApiOutlined,
  DeleteOutlined,
  FolderOpenOutlined,
  CloudUploadOutlined,
  FileOutlined,
  CopyOutlined,
  DownloadOutlined,
  EyeOutlined,
} from '@ant-design/icons';

// Local layout and page components
import { PlatformLayout } from './layouts/PlatformLayout';
import { AdminGuard } from './guards/AdminGuard';
import { BlueprintStudioPage } from './pages/BlueprintStudioPage';
import { ExecutiveCockpitPage } from './pages/ExecutiveCockpitPage';
import { DualGraphMeshPage } from './pages/DualGraphMeshPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { BusinessOperationsPage } from './pages/BusinessOperationsPage';
import { SkillsPage } from './pages/SkillsPage';
import { McpManagementPage } from './pages/McpManagementPage';
import { DataSourcesPage } from './pages/DataSourcesPage';
import { ModelManagementPage } from './pages/ModelManagementPage';
import { UsersManagementPage } from './pages/UsersManagementPage';

const { Title, Text, Paragraph } = Typography;
const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

// ─── Application setup ────────────────────────────────────────────────────────

const app = new ClientApplication({ apiBaseURL: API_BASE, registerCoreComponents: true });
const apiClient = createAPIClient(API_BASE);

// ─── Auth helpers ─────────────────────────────────────────────────────────────

function getToken() { return localStorage.getItem('openarp_token'); }
function setToken(t: string) { localStorage.setItem('openarp_token', t); }
function clearToken() {
  localStorage.removeItem('openarp_token');
  localStorage.removeItem('openarp_refresh_token');
}

async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers as any),
    },
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.errors?.[0]?.message ?? `HTTP ${res.status}`);
  return json;
}

// ─── Login Page ───────────────────────────────────────────────────────────────

function LoginPage({ onLogin }: { onLogin: (user: any, role: string) => void }) {
  const { isDark } = useTheme();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (values: { username: string; password: string }) => {
    setLoading(true);
    try {
      const res = await apiFetch<any>('/api/auth/signIn', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setToken(res.data.token);
      localStorage.setItem('openarp_refresh_token', res.data.refreshToken || '');
      onLogin(res.data.user, res.data.user?.role || res.data.user?.roles?.[0] || 'member');
      // Store role in localStorage for child components without prop access
      localStorage.setItem('openarp_current_role', res.data.user?.role || res.data.user?.roles?.[0] || 'member');
      message.success('Signed in successfully');
    } catch (err: any) {
      message.error(err.message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: isDark ? '#111113' : '#fbfbfb' }}>
      <Card style={{ width: 380, borderRadius: 10, border: isDark ? '1px solid #27272a' : '1px solid #e4e4e7', background: isDark ? '#19191c' : '#ffffff', boxShadow: isDark ? '0 20px 40px rgba(0, 0, 0, 0.45)' : '0 10px 30px rgba(0, 0, 0, 0.08)' }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 8,
              background: isDark ? '#202024' : '#f4f4f5',
              border: isDark ? '1px solid #2e2e33' : '1px solid #e4e4e7',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: isDark ? '#3b82f6' : '#2563eb',
              marginBottom: 14,
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.08)',
            }}
          >
            <ThunderboltOutlined style={{ fontSize: 24 }} />
          </div>
          <Title level={3} style={{ margin: '0 0 6px', color: isDark ? '#f4f4f5' : '#18181b', fontWeight: 600, letterSpacing: '-0.02em' }}>
            OpenARP
          </Title>
          <Text style={{ color: isDark ? '#9ca3af' : '#71717a', fontSize: 13 }}>
            Sign in to your enterprise workspace
          </Text>
        </div>
        <Form layout="vertical" onFinish={handleSubmit}>
          <Form.Item label={<span style={{ color: isDark ? '#e4e4e7' : '#374151', fontSize: 13, fontWeight: 500 }}>Username</span>} name="username" rules={[{ required: true }]}>
            <Input prefix={<UserOutlined style={{ color: isDark ? '#71717a' : '#9ca3af' }} />} placeholder="root" size="large" style={{ background: isDark ? '#151518' : '#f7f7f8', borderColor: isDark ? '#27272a' : '#e4e4e7', color: isDark ? '#f4f4f5' : '#18181b' }} />
          </Form.Item>
          <Form.Item label={<span style={{ color: isDark ? '#e4e4e7' : '#374151', fontSize: 13, fontWeight: 500 }}>Password</span>} name="password" rules={[{ required: true }]}>
            <Input.Password prefix={<LockOutlined style={{ color: isDark ? '#71717a' : '#9ca3af' }} />} placeholder="password" size="large" style={{ background: isDark ? '#151518' : '#f7f7f8', borderColor: isDark ? '#27272a' : '#e4e4e7', color: isDark ? '#f4f4f5' : '#18181b' }} />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0, marginTop: 24 }}>
            <Button type="primary" htmlType="submit" block size="large" loading={loading} style={{ background: isDark ? '#3b82f6' : '#2563eb', borderColor: isDark ? '#3b82f6' : '#2563eb', fontWeight: 500, borderRadius: 6 }}>
              Continue
            </Button>
          </Form.Item>
        </Form>
        <div style={{ marginTop: 20, textAlign: 'center' }}>
          <Text style={{ fontSize: 12, color: isDark ? '#71717a' : '#9ca3af' }}>Default credentials: root / admin123</Text>
        </div>
      </Card>
    </div>
  );
}

// ─── Platform admin pages ───────────────────────────────────────────────────

function SettingsPage() {
  const { token } = theme.useToken();
  const [providers, setProviders] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();
  
  // Storage settings state
  const [storageForm] = Form.useForm();
  const [storageSettings, setStorageSettings] = useState<{ maxUploadSize: number }>({ maxUploadSize: 50 });
  const [storageLoading, setStorageLoading] = useState(false);

  const loadProviders = useCallback(async () => {
    try { const res = await apiFetch<any>('/api/ai/providers'); setProviders(res?.data ?? []); }
    catch { setProviders([]); }
  }, []);

  const loadStorageSettings = useCallback(async () => {
    setStorageLoading(true);
    try {
      const res = await apiFetch<any>('/api/system-settings?group=storage');
      const maxUpload = res?.data?.find((s: any) => s.key === 'maxUploadSize');
      if (maxUpload) {
        const val = Number(maxUpload.value);
        setStorageSettings({ maxUploadSize: val });
        storageForm.setFieldsValue({ maxUploadSize: val });
      }
    } catch {
      // ignore
    } finally {
      setStorageLoading(false);
    }
  }, [storageForm]);

  useEffect(() => {
    loadProviders();
    loadStorageSettings();
  }, [loadProviders, loadStorageSettings]);

  const handleAdd = async (values: any) => {
    try {
      await apiFetch('/api/ai/providers', { method: 'POST', body: JSON.stringify(values) });
      message.success('Provider added'); setOpen(false); form.resetFields(); loadProviders();
    } catch (err: any) { message.error(err.message); }
  };

  const handleSetDefault = async (name: string) => {
    try {
      await apiFetch(`/api/ai/providers/${encodeURIComponent(name)}/default`, { method: 'POST' });
      message.success(`Switched active provider to ${name}`);
      loadProviders();
    } catch (err: any) {
      message.error(err.message || 'Failed to switch provider');
    }
  };

  const handleSaveStorage = async (values: any) => {
    setStorageLoading(true);
    try {
      await apiFetch('/api/system-settings', {
        method: 'POST',
        body: JSON.stringify([{ key: 'maxUploadSize', value: Number(values.maxUploadSize), group: 'storage' }]),
      });
      message.success('Storage settings saved successfully');
      loadStorageSettings();
    } catch (err: any) {
      message.error(err.message || 'Failed to save storage settings');
    } finally {
      setStorageLoading(false);
    }
  };

  return (
    <div className="openarp-page-container" style={{ minHeight: '100%' }}>
      <div style={{ marginBottom: 20 }}>
        <Space align="center">
          <span style={{ fontSize: 24 }}>⚙️</span>
          <Title level={3} style={{ margin: 0, color: '#f8fafc', fontWeight: 700 }}>Platform Infrastructure Settings</Title>
        </Space>
        <Paragraph style={{ color: '#94a3b8', margin: '4px 0 0', fontSize: 13 }}>
          Configure LLM inference providers, object storage services, and embedded database persistence parameters.
        </Paragraph>
      </div>
      
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} md={12}>
          <Card 
            title={<Space><ApiOutlined style={{ color: '#818cf8' }} /><span style={{ color: '#f8fafc' }}>AI Cognitive Reasoning Engine (LLM Engine)</span></Space>} 
            size="small" 
            extra={<Button size="small" type="link" onClick={() => window.location.href = '/admin/models'} style={{ color: '#818cf8' }}>Open Model Management Center →</Button>}
            style={{ height: '100%', borderRadius: 12, background: '#0f172a', border: '1px solid #1e293b' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ padding: '12px 14px', borderRadius: 8, background: 'rgba(99, 102, 241, 0.1)', border: '1px solid rgba(99, 102, 241, 0.25)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 600, color: '#a5b4fc', fontSize: 13.5 }}>Multi-Provider LLM Inference Pool Ready</span>
                  <Tag color="purple">6 Providers Supported</Tag>
                </div>
                <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 4 }}>
                  Supports OpenAI, Anthropic Claude, DeepSeek, Qwen, local private Ollama clusters, and intelligent tier-based routing.
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <Button size="small" onClick={() => window.location.href = '/admin/models'} style={{ background: '#162032', borderColor: '#1e293b', color: '#cbd5e1' }}>
                  Configure API Keys & Routing
                </Button>
                <Button size="small" onClick={() => window.location.href = '/admin/models'} style={{ background: '#162032', borderColor: '#1e293b', color: '#cbd5e1' }}>
                  Inference Playground
                </Button>
              </div>
            </div>
          </Card>
        </Col>

        <Col xs={24} md={12}>
          <Card 
            title={<Space><FolderOpenOutlined style={{ color: '#10b981' }} /><span style={{ color: '#f8fafc' }}>Storage Engine Settings</span></Space>} 
            size="small"
            style={{ height: '100%', borderRadius: 12, background: '#0f172a', border: '1px solid #1e293b' }}
          >
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.25)', borderRadius: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ fontWeight: 600, fontSize: 14, color: '#34d399' }}>High-Availability Local Storage</span>
                  <Tag color="success" style={{ borderRadius: 6, fontWeight: 500, margin: 0 }}>● Running</Tag>
                </div>
              </div>
            </div>
            
            <Form form={storageForm} layout="vertical" onFinish={handleSaveStorage} initialValues={storageSettings}>
              <Form.Item label="Persistence Disk Path" tooltip="Physical server directory for file persistence">
                <Input value="./storage/uploads" disabled style={{ background: '#162032', color: '#94a3b8', border: '1px solid #1e293b' }} />
              </Form.Item>
              <Form.Item 
                label="Max Upload File Size (MB)" 
                name="maxUploadSize" 
                rules={[{ required: true, message: 'Please enter maximum upload file size' }]}
              >
                <Input type="number" min={1} suffix="MB" style={{ background: '#162032', border: '1px solid #1e293b', color: '#f8fafc' }} />
              </Form.Item>
              <Form.Item style={{ marginBottom: 0 }}>
                <Button type="primary" htmlType="submit" loading={storageLoading} style={{ borderRadius: 6, background: '#10b981', borderColor: '#10b981' }}>
                  Save Storage Configuration
                </Button>
              </Form.Item>
            </Form>
          </Card>
        </Col>
      </Row>

      <Card title={<span style={{ color: '#f8fafc' }}>Core System Version & Runtime Details</span>} size="small" style={{ borderRadius: 12, background: '#0f172a', border: '1px solid #1e293b' }}>
        <Space direction="vertical" size={4}>
          <Text style={{ color: '#cbd5e1' }}>System Version: OpenARP v0.2.0-ai-native (Open Source Edition)</Text>
          <Text style={{ color: '#cbd5e1' }}>Storage Driver: PGlite Embedded Engine (Zero-Config Port 5433)</Text>
          <Text style={{ color: '#cbd5e1' }}>Decision Paradigm: Autonomous Operations Cockpit + Multi-Blueprint Mesh</Text>
        </Space>
      </Card>

      <Modal title="Add LLM Provider" open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()} okText="Save">
        <Form form={form} layout="vertical" onFinish={handleAdd}>
          <Form.Item label="Provider Type" name="type" rules={[{ required: true }]} initialValue="openai">
            <Select options={[
              { value: 'openai', label: 'OpenAI (GPT-4o)' },
              { value: 'anthropic', label: 'Anthropic (Claude)' },
              { value: 'qwen', label: 'Qwen (Tongyi Qianwen)' }
            ]} />
          </Form.Item>
          <Form.Item label="API Key" name={['config', 'apiKey']} rules={[{ required: true }]}><Input.Password placeholder="API Key" /></Form.Item>
          <Form.Item label="Base URL (optional)" name={['config', 'baseURL']}><Input placeholder="Base URL" /></Form.Item>
          <Form.Item label="Model (optional)" name={['config', 'model']}><Input placeholder="Model name (e.g., gpt-4o or qwen-plus)" /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

function FilesPage() {
  const { token } = theme.useToken();
  const [attachments, setAttachments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ count: 0, totalSize: 0, imageCount: 0 });

  const loadAttachments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<any>('/api/attachments?pageSize=100&sort=-createdAt');
      const data = res?.data ?? [];
      setAttachments(data);
      
      const totalSize = data.reduce((acc: number, curr: any) => acc + (curr.size || 0), 0);
      const imageCount = data.filter((f: any) => f.mimetype?.startsWith('image/')).length;
      setStats({
        count: data.length,
        totalSize,
        imageCount
      });
    } catch (err: any) {
      message.error(err.message || 'Failed to load files');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAttachments();
  }, [loadAttachments]);

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/attachments/${id}`, { method: 'DELETE' });
      message.success('File deleted successfully');
      loadAttachments();
    } catch (err: any) {
      message.error(err.message || 'Failed to delete file');
    }
  };

  const handleCopyUrl = (url: string) => {
    const fullUrl = `${window.location.origin}${url}`;
    navigator.clipboard.writeText(fullUrl);
    message.success('File URL copied to clipboard');
  };

  const formatBytes = (bytes: number, decimals = 2) => {
    if (!bytes) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  const uploadProps = {
    name: 'file',
    action: `${API_BASE}/api/attachments/upload`,
    headers: {
      Authorization: `Bearer ${getToken()}`,
    },
    showUploadList: false,
    onChange(info: any) {
      if (info.file.status === 'done') {
        message.success(`${info.file.name} uploaded successfully`);
        loadAttachments();
      } else if (info.file.status === 'error') {
        message.error(`${info.file.name} upload failed: ${info.file.response?.errors?.[0]?.message || 'Server error'}`);
      }
    },
  };

  const columns = [
    {
      title: 'File Name',
      key: 'name',
      render: (_: any, r: any) => {
        const isImage = r.mimetype?.startsWith('image/');
        return (
          <Space size="middle">
            {isImage ? (
              <div style={{ width: 44, height: 44, borderRadius: 6, overflow: 'hidden', border: '1px solid rgba(0,0,0,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fafafa' }}>
                <img src={r.url} alt={r.filename} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'cover' }} />
              </div>
            ) : (
              <Avatar shape="square" size={44} icon={<FileOutlined />} style={{ background: '#e6f7ff', color: '#1890ff', borderRadius: 6 }} />
            )}
            <div>
              <Text strong style={{ fontSize: 14 }}>{r.filename}</Text>
              <br />
              <Text type="secondary" style={{ fontSize: 11 }}>{r.mimetype}</Text>
            </div>
          </Space>
        );
      }
    },
    {
      title: 'Size',
      dataIndex: 'size',
      key: 'size',
      render: (v: number) => formatBytes(v)
    },
    {
      title: 'Provider',
      dataIndex: 'storageType',
      key: 'storageType',
      render: (v: string) => <Tag color="blue" style={{ textTransform: 'capitalize' }}>{v}</Tag>
    },
    {
      title: 'Upload Time',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (v: string) => new Date(v).toLocaleString()
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: any, r: any) => (
        <Space size="small">
          <Button 
            type="text" 
            icon={<CopyOutlined />} 
            onClick={() => handleCopyUrl(r.url)}
            title="Copy URL"
          />
          <Button 
            type="text" 
            icon={<DownloadOutlined />} 
            href={`${r.url}?download=1`}
            target="_blank"
            title="Download"
          />
          <Popconfirm 
            title="Delete File" 
            description="Are you sure you want to delete this file from disk and database?" 
            onConfirm={() => handleDelete(r.id)}
            okText="Delete" 
            cancelText="Cancel"
            okButtonProps={{ danger: true }}
          >
            <Button 
              type="text" 
              danger 
              icon={<DeleteOutlined />} 
              title="Delete"
            />
          </Popconfirm>
        </Space>
      )
    }
  ];

  return (
    <div className="openarp-page-container" style={{ minHeight: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0, color: '#f4f4f5', fontWeight: 600 }}>Attachments & Digital Assets (File Manager)</Title>
          <Paragraph style={{ color: '#9ca3af', margin: '4px 0 0', fontSize: 13 }}>Inventory of locally secured digital assets, order proofs, and business attachments</Paragraph>
        </div>
        <Upload.Dragger {...uploadProps} style={{ padding: '6px 16px', background: '#151518', borderColor: '#27272a', borderRadius: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CloudUploadOutlined style={{ fontSize: 18, color: '#3b82f6' }} />
            <Text style={{ color: '#e4e4e7', fontSize: 13 }}>Drag or click to upload assets</Text>
          </div>
        </Upload.Dragger>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={8}>
          <Card style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#94a3b8' }}>Archived Files</span>} value={stats.count} prefix={<FileOutlined style={{ color: '#818cf8' }} />} valueStyle={{ color: '#f8fafc' }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#94a3b8' }}>Disk Space Consumed</span>} value={formatBytes(stats.totalSize)} prefix={<FolderOpenOutlined style={{ color: '#10b981' }} />} valueStyle={{ color: '#10b981' }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#94a3b8' }}>Images & Receipts</span>} value={stats.imageCount} prefix={<EyeOutlined style={{ color: '#f59e0b' }} />} valueStyle={{ color: '#f59e0b' }} />
          </Card>
        </Col>
      </Row>

      <Card size="small" title={<span style={{ color: '#f8fafc' }}>All Attachment Records</span>} style={{ borderRadius: 12, background: '#0f172a', border: '1px solid #1e293b' }}>
        <Table 
          dataSource={attachments} 
          columns={columns} 
          rowKey="id" 
          loading={loading} 
          size="small" 
          pagination={{ pageSize: 10 }}
        />
      </Card>
    </div>
  );
}

// ─── Routed Root App ──────────────────────────────────────────────────────────

function AppRoutes({ currentUser, currentRole, onSignOut }: { currentUser: any; currentRole: string | null; onSignOut: () => void }) {
  const RootComponent = app.getRootComponent();

  return (
    <RootComponent>
      <Routes>
        {/* Login */}
        <Route path="/login" element={
          currentUser
            ? <Navigate to="/admin/dashboard" replace />
            : null
        } />

        {/* Platform Admin routes */}
        <Route path="/admin/*" element={
          <AdminGuard currentUser={currentUser} currentRole={currentRole}>
            <PlatformLayout currentUser={currentUser} onSignOut={onSignOut}>
              <Routes>
                <Route path="dashboard" element={<ExecutiveCockpitPage />} />
                <Route path="mesh" element={<DualGraphMeshPage />} />
                <Route path="topology" element={<DualGraphMeshPage />} />
                <Route path="operations" element={<BusinessOperationsPage />} />
                <Route path="skills" element={<SkillsPage />} />
                <Route path="blueprints" element={<BlueprintStudioPage />} />
                <Route path="audit" element={<AuditLogPage />} />
                <Route path="models" element={<ModelManagementPage />} />
                <Route path="mcp" element={<McpManagementPage />} />
                <Route path="data-sources" element={<DataSourcesPage />} />
                <Route path="users" element={<UsersManagementPage />} />
                <Route path="files" element={<FilesPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="*" element={<Navigate to="dashboard" replace />} />
              </Routes>
            </PlatformLayout>
          </AdminGuard>
        } />

        {/* Default redirect */}
        <Route path="/" element={
          currentUser
            ? <Navigate to="/admin/dashboard" replace />
            : <Navigate to="/login" replace />
        } />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </RootComponent>
  );
}

// ─── Root App ─────────────────────────────────────────────────────────────────

function App() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [currentRole, setCurrentRole] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  useEffect(() => {
    apiFetch<any>('/api/auth/me')
      .then((res) => {
        if (res?.data) {
          setCurrentUser(res.data);
          const role = res.data.role || res.data.roles?.[0] || 'admin';
          setCurrentRole(role);
          localStorage.setItem('openarp_current_role', role);
        } else {
          setCurrentUser(null);
        }
      })
      .catch(() => {
        clearToken();
        setCurrentUser(null);
      })
      .finally(() => setAuthChecking(false));
  }, []);

  const handleLogin = useCallback((user: any, role: string) => {
    setCurrentUser(user);
    setCurrentRole(role);
  }, []);

  const handleSignOut = useCallback(async () => {
    try { await apiFetch('/api/auth/signOut', { method: 'POST' }); } catch {}
    clearToken();
    setCurrentUser(null);
    setCurrentRole(null);
    localStorage.removeItem('openarp_current_role');
  }, []);

  return (
    <ThemeProvider>
      <AppContent
        authChecking={authChecking}
        currentUser={currentUser}
        currentRole={currentRole}
        handleLogin={handleLogin}
        handleSignOut={handleSignOut}
      />
    </ThemeProvider>
  );
}

function AppContent({
  authChecking,
  currentUser,
  currentRole,
  handleLogin,
  handleSignOut,
}: {
  authChecking: boolean;
  currentUser: any;
  currentRole: string | null;
  handleLogin: (user: any, role: string) => void;
  handleSignOut: () => void;
}) {
  const { isDark } = useTheme();

  if (authChecking) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: isDark ? '#3b82f6' : '#2563eb',
          colorInfo: isDark ? '#3b82f6' : '#2563eb',
          colorSuccess: '#10b981',
          colorWarning: '#f59e0b',
          colorError: '#ef4444',
          colorBgBase: isDark ? '#111113' : '#ffffff',
          colorBgContainer: isDark ? '#19191c' : '#ffffff',
          colorBgElevated: isDark ? '#202024' : '#ffffff',
          colorBgLayout: isDark ? '#111113' : '#fbfbfb',
          colorBorder: isDark ? '#27272a' : '#e4e4e7',
          colorBorderSecondary: isDark ? '#212124' : '#f1f1f4',
          colorText: isDark ? '#f4f4f5' : '#18181b',
          colorTextSecondary: isDark ? '#9ca3af' : '#71717a',
          colorTextTertiary: isDark ? '#71717a' : '#a1a1aa',
          borderRadius: 6,
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
        },
        components: {
          Layout: {
            bodyBg: isDark ? '#111113' : '#fbfbfb',
            headerBg: isDark ? '#151518' : '#f7f7f8',
            siderBg: isDark ? '#151518' : '#f7f7f8',
          },
          Menu: {
            itemBg: 'transparent',
            itemSelectedBg: isDark ? '#27272a' : '#ececee',
            itemSelectedColor: isDark ? '#f4f4f5' : '#18181b',
            itemHoverBg: isDark ? '#1f1f23' : '#f4f4f5',
            itemColor: isDark ? '#9ca3af' : '#71717a',
            subMenuItemBg: isDark ? '#151518' : '#f7f7f8',
          },
          Table: {
            headerBg: isDark ? '#151518' : '#f7f7f8',
            headerColor: isDark ? '#9ca3af' : '#71717a',
            rowHoverBg: isDark ? 'rgba(255, 255, 255, 0.035)' : '#f4f4f5',
            borderColor: isDark ? '#27272a' : '#e4e4e7',
            colorBgContainer: isDark ? '#19191c' : '#ffffff',
          },
          Card: {
            colorBgContainer: isDark ? '#19191c' : '#ffffff',
            colorBorderSecondary: isDark ? '#27272a' : '#e4e4e7',
          },
          Modal: {
            contentBg: isDark ? '#19191c' : '#ffffff',
            headerBg: isDark ? '#19191c' : '#ffffff',
          },
          Drawer: {
            colorBgElevated: isDark ? '#19191c' : '#ffffff',
          },
          Input: {
            colorBgContainer: isDark ? '#151518' : '#f7f7f8',
            colorBorder: isDark ? '#27272a' : '#e4e4e7',
            activeBorderColor: isDark ? '#3b82f6' : '#2563eb',
            hoverBorderColor: isDark ? '#3f3f46' : '#d4d4d8',
            colorText: isDark ? '#f4f4f5' : '#18181b',
            colorTextPlaceholder: isDark ? '#71717a' : '#a1a1aa',
          },
          Select: {
            colorBgContainer: isDark ? '#151518' : '#f7f7f8',
            colorBorder: isDark ? '#27272a' : '#e4e4e7',
            colorBgElevated: isDark ? '#202024' : '#ffffff',
            colorText: isDark ? '#f4f4f5' : '#18181b',
            colorTextPlaceholder: isDark ? '#71717a' : '#a1a1aa',
          },
          InputNumber: {
            colorBgContainer: isDark ? '#151518' : '#f7f7f8',
            colorBorder: isDark ? '#27272a' : '#e4e4e7',
            colorText: isDark ? '#f4f4f5' : '#18181b',
          },
          Button: {
            primaryShadow: '0 1px 2px rgba(0, 0, 0, 0.08)',
          },
          Tabs: {
            itemSelectedColor: isDark ? '#ffffff' : '#18181b',
            itemHoverColor: isDark ? '#e4e4e7' : '#2563eb',
            inkBarColor: isDark ? '#3b82f6' : '#2563eb',
          },
        },
      }}
    >
      <APIClientProvider client={apiClient}>
        <SchemaComponentProvider>
          <DesignModeProvider>
            <BrowserRouter>
              {!currentUser ? (
                <Routes>
                  <Route path="*" element={<LoginPage onLogin={handleLogin} />} />
                </Routes>
              ) : (
                <AppRoutes
                  currentUser={currentUser}
                  currentRole={currentRole}
                  onSignOut={handleSignOut}
                />
              )}
            </BrowserRouter>
          </DesignModeProvider>
        </SchemaComponentProvider>
      </APIClientProvider>
    </ConfigProvider>
  );
}

export default App;
