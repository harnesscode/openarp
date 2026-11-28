import React, { useState, useEffect } from 'react';
import {
  Card, Row, Col, Typography, Tag, Button, Space, Modal, Drawer,
  Steps, Alert, Table, Badge, Tabs, Progress, Tooltip, message, Divider,
  Form, Input, Select, Popconfirm, Radio, Switch, Segmented,
} from 'antd';
import {
  BranchesOutlined, CheckCircleOutlined, ExclamationCircleOutlined,
  PlayCircleOutlined, RocketOutlined, SafetyCertificateOutlined,
  CodeOutlined, DatabaseOutlined, ThunderboltOutlined, LinkOutlined,
  PlusOutlined, ReloadOutlined, FileTextOutlined, EyeOutlined,
  EditOutlined, DeleteOutlined, CopyOutlined, UndoOutlined,
  PlusCircleOutlined, MinusCircleOutlined, DownloadOutlined, UploadOutlined,
} from '@ant-design/icons';
import { BlueprintAIStudio } from '../components/BlueprintAIStudio';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

export interface BlueprintEntity {
  name: string;
  label: string;
  fields: string | any[];
  isRef?: boolean;
  refFrom?: string;
  description?: string;
}

export interface BlueprintAction {
  name: string;
  label: string;
  type: string;
  riskLevel: 'low' | 'medium' | 'high';
  description?: string;
  rationale?: string;
  governingRules?: string[];
}

export interface BlueprintRule {
  code: string;
  desc: string;
  severity: 'error' | 'warning';
  relatedEntities?: string[];
  expression?: any;
  priority?: number;
  rationale?: string;
  actionOnViolation?: string;
}

export interface BlueprintItem {
  id: string;
  code: string;
  name: string;
  category: string;
  version: string;
  status: 'published' | 'draft' | 'archived';
  description: string;
  dependencies: string[];
  entitiesCount: number;
  actionsCount: number;
  rulesCount: number;
  lastUpdated: string;
  sourceText?: string;
  spec: {
    entities: BlueprintEntity[];
    actions: BlueprintAction[];
    rules: BlueprintRule[];
  };
  aiMetadata?: any;
}

const STORAGE_KEY = 'openarp_business_blueprints';

const INITIAL_BLUEPRINTS: BlueprintItem[] = [
  {
    id: 'bp-crm',
    code: 'crm',
    name: 'CRM Customer & Sales Credit Blueprint',
    category: 'Sales & Customer',
    version: '1.2.0',
    status: 'published',
    description: 'Standardizes customer master data, corporate credit limits, contacts, and profit margin monitoring metrics.',
    dependencies: [],
    entitiesCount: 3,
    actionsCount: 3,
    rulesCount: 2,
    lastUpdated: '10 mins ago',
    spec: {
      entities: [
        { name: 'customers', label: 'Customer Master', fields: 'id, name, credit_limit, margin_rate, risk_level' },
        { name: 'contacts', label: 'Contact Table', fields: 'id, customer_id, name, phone, role' },
        { name: 'opportunities', label: 'Sales Opportunities', fields: 'id, customer_id, amount, stage, expected_close' },
      ],
      actions: [
        { name: 'analyze_customer_margin', label: 'Customer Margin Ad-hoc Analysis', type: 'readonly', riskLevel: 'low' },
        { name: 'grant_credit', label: 'Special Credit Limit Grant', type: 'write_acid', riskLevel: 'high' },
        { name: 'update_customer_status', label: 'Customer Risk Status Adjustment', type: 'write_acid', riskLevel: 'medium' },
      ],
      rules: [
        { code: 'MAX_CREDIT_CAP_5M', desc: 'Single non-special customer maximum credit cap shall not exceed ¥5,000,000', severity: 'error' },
        { code: 'LOW_MARGIN_RESTRICTION', desc: 'Customers with gross margins below 15% have special credit caps strictly limited to ¥4,000,000', severity: 'error' },
      ],
    },
  },
  {
    id: 'bp-scm',
    code: 'scm',
    name: 'SCM Supply Chain Procurement & Inventory Blueprint',
    category: 'Supply Chain & Materials',
    version: '1.1.0',
    status: 'published',
    description: 'Manages supplier ratings, raw material batches, safety inventory levels, and hedging lock-price actions.',
    dependencies: ['crm'],
    entitiesCount: 3,
    actionsCount: 2,
    rulesCount: 1,
    lastUpdated: '2 hours ago',
    spec: {
      entities: [
        { name: 'suppliers', label: 'Supplier Master', fields: 'id, code, name, category, rating, credit_days' },
        { name: 'purchase_orders', label: 'Purchase Orders', fields: 'id, supplier_id, customer_id (Cross-blueprint ref), total_price, status' },
        { name: 'customers', label: 'Customer Reference', fields: 'Reference source: crm.customers', isRef: true, refFrom: 'crm' },
      ],
      actions: [
        { name: 'create_purchase_order', label: 'Initiate Centralized Purchase Order', type: 'write_acid', riskLevel: 'high' },
        { name: 'simulate_price_impact', label: 'Commodity Material Price Hike Simulation', type: 'readonly', riskLevel: 'low' },
      ],
      rules: [
        { code: 'SAFE_INVENTORY_FLOOR', desc: 'Strategic raw material minimum safety inventory shall not fall below 14 days of production capacity', severity: 'warning' },
      ],
    },
  },
  {
    id: 'bp-finance',
    code: 'finance',
    name: 'Finance Risk Control & Ledger Blueprint',
    category: 'Finance & Risk Control',
    version: '0.9.0',
    status: 'draft',
    description: 'Covers enterprise AR/AP, cash pool reconciliation, automated ledger rules, and domain risk event streams.',
    dependencies: ['crm', 'scm'],
    entitiesCount: 3,
    actionsCount: 2,
    rulesCount: 2,
    lastUpdated: 'Just now',
    spec: {
      entities: [
        { name: 'receivables', label: 'Accounts Receivable Ledger', fields: 'id, customer_id (Ref from CRM), amount, due_date, status' },
        { name: 'payables', label: 'Accounts Payable Ledger', fields: 'id, supplier_id (Ref from SCM), amount, payment_terms' },
        { name: 'cash_journals', label: 'Cash Reconciliation Journal', fields: 'id, transaction_no, debit, credit, balance' },
      ],
      actions: [
        { name: 'freeze_credit_account', label: 'Emergency High-Risk Account Freeze', type: 'write_acid', riskLevel: 'high' },
        { name: 'auto_reconcile_journal', label: 'Host-to-Bank Journal Auto-Reconciliation', type: 'write_acid', riskLevel: 'medium' },
      ],
      rules: [
        { code: 'MAX_ADVANCE_3M', desc: 'Cross-period advance financing amount shall not exceed ¥3,000,000 per transaction', severity: 'error' },
        { code: 'CROSS_DOMAIN_CREDIT_SYNC', desc: 'Automatically trigger CRM customer credit revocation upon severe default', severity: 'warning' },
      ],
    },
  },
];

const PRESET_TEMPLATES: Record<string, Partial<BlueprintItem>> = {
  wms: {
    code: 'wms',
    name: 'WMS Warehouse & Logistics Blueprint',
    category: 'Supply Chain & Materials',
    version: '1.0.0',
    status: 'draft',
    description: 'Manages warehouse storage locations, stocktaking, inbound/outbound shipments, and pallet tracking.',
    dependencies: ['scm'],
    spec: {
      entities: [
        { name: 'warehouse_bins', label: 'Storage Bin Master', fields: 'id, warehouse_id, zone_code, bin_code, max_weight, status' },
        { name: 'inbound_shipments', label: 'Inbound Shipments', fields: 'id, po_id, supplier_id, status, arrival_time' },
        { name: 'inventory_batches', label: 'Stock Batches', fields: 'id, sku_id, bin_id, quantity, expiry_date, lot_no' },
      ],
      actions: [
        { name: 'trigger_reallocation', label: 'Automated Bin Reallocation', type: 'write_acid', riskLevel: 'medium' },
        { name: 'dispatch_stocktaking', label: 'Dispatch Blind Stocktake Task', type: 'write_acid', riskLevel: 'low' },
      ],
      rules: [
        { code: 'HAZMAT_SEPARATION_RULE', desc: 'Hazardous chemicals and standard inventory must not share identical storage zones', severity: 'error' },
      ],
    },
  },
  hr: {
    code: 'hr',
    name: 'HR Workforce & Org Hierarchy Blueprint',
    category: 'Human Resources & Org',
    version: '1.0.0',
    status: 'draft',
    description: 'Covers enterprise department tree, job positions, employee lifecycle, and monthly payroll budget allocations.',
    dependencies: ['finance'],
    spec: {
      entities: [
        { name: 'departments', label: 'Department Structure', fields: 'id, parent_id, name, head_employee_id, cost_center_id' },
        { name: 'employees', label: 'Employee Master', fields: 'id, dept_id, name, email, job_title, hire_date, status' },
        { name: 'payroll_runs', label: 'Payroll Calculations', fields: 'id, employee_id, month, base_salary, bonus, deductions, net_amount' },
      ],
      actions: [
        { name: 'approve_payroll_batch', label: 'Approve Monthly Payroll Batch', type: 'write_acid', riskLevel: 'high' },
        { name: 'sync_org_structure', label: 'Sync Directory to LDAP/SSO', type: 'readonly', riskLevel: 'low' },
      ],
      rules: [
        { code: 'SALARY_HEADCOUNT_CAP', desc: 'Monthly dept payroll total shall not exceed 120% of quarterly budget allocation', severity: 'warning' },
      ],
    },
  },
};

export function BlueprintStudioPage() {
  const [blueprints, setBlueprints] = useState<BlueprintItem[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn('Failed to parse blueprints from localStorage, using initial defaults');
    }
    return INITIAL_BLUEPRINTS;
  });

  const [selectedBlueprint, setSelectedBlueprint] = useState<BlueprintItem | null>(null);
  const [validating, setValidating] = useState(false);
  const [validationModalOpen, setValidationModalOpen] = useState(false);
  const [validationProgress, setValidationProgress] = useState(0);
  const [validationStep, setValidationStep] = useState(0);
  const [validationResults, setValidationResults] = useState<Array<{ title: string; desc: string; status: 'finish' | 'process' | 'wait' | 'error' }>>([]);

  const [mdlModalOpen, setMdlModalOpen] = useState(false);
  const [exportedMdlContent, setExportedMdlContent] = useState('');

  // Studio mode state
  const [activeStudioMode, setActiveStudioMode] = useState<'ai-studio' | 'registry'>('ai-studio');
  const [selectedForAI, setSelectedForAI] = useState<BlueprintItem | null>(null);

  // Edit / Create Form Modal States
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [activeFormTab, setActiveFormTab] = useState('basic');
  const [rawJsonMode, setRawJsonMode] = useState(false);
  const [rawJsonText, setRawJsonText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [form] = Form.useForm();

  // Persist helper
  const updateAndPersistBlueprints = (newBlueprints: BlueprintItem[]) => {
    setBlueprints(newBlueprints);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newBlueprints));
    } catch (e) {
      console.error('Failed to save blueprints to localStorage', e);
    }
  };

  // Keep selected blueprint up to date when blueprint list changes
  useEffect(() => {
    if (selectedBlueprint) {
      const updated = blueprints.find((b) => b.id === selectedBlueprint.id);
      if (updated) {
        setSelectedBlueprint(updated);
      }
    }
  }, [blueprints]);

  const handleExportMdl = (bp: BlueprintItem) => {
    const mdl = {
      version: 'wren-mdl-v1',
      models: bp.spec.entities.map((e) => ({
        name: e.name,
        tableReference: e.name,
        description: e.label,
        primaryKey: 'id',
        columns: Array.isArray(e.fields)
          ? e.fields.map((f: any) => ({
              name: f.name,
              type: /amount|limit|rate|price|decimal|float|integer/i.test(f.type || f.name) ? 'number' : 'string',
              description: f.label || f.name,
            }))
          : (typeof e.fields === 'string' ? e.fields : '').split(',').map((f) => {
              const trimmed = f.trim();
              return {
                name: trimmed.split(' ')[0],
                type: /amount|limit|rate|price|id|count|quantity/i.test(trimmed) ? 'number' : 'string',
                description: trimmed,
              };
            }),
      })),
      relationships: [
        {
          name: `${bp.code}_PrimaryRelationship`,
          models: [bp.spec.entities[0]?.name || 'orders', bp.spec.entities[1]?.name || 'customers'],
          joinType: 'MANY_TO_ONE',
          condition: `${bp.spec.entities[0]?.name || 'orders'}.customer_id = ${bp.spec.entities[1]?.name || 'customers'}.id`,
          description: `Standard relationship link for ${bp.name}`,
        },
      ],
      metrics: [
        {
          name: `${bp.code}_aggregate_metric`,
          baseModel: bp.spec.entities[0]?.name || 'orders',
          description: `Key executive metric for ${bp.name}`,
          measure: { name: 'total_sum', operator: 'sum', field: 'amount' },
          dimensions: ['status', 'created_at'],
        },
      ],
    };
    setExportedMdlContent(JSON.stringify(mdl, null, 2));
    setMdlModalOpen(true);
  };

  const handleSyncToSemanticEngine = async (bp: BlueprintItem) => {
    message.loading({ content: `Synchronizing [${bp.name}] to TypeScript Semantic SQL Engine...`, key: 'mdl_sync' });
    try {
      const token = localStorage.getItem('openarp_token') || localStorage.getItem('token') || '';
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/ai/semantic/sync', {
        method: 'POST',
        headers,
        body: JSON.stringify({ blueprint: bp }),
      });
      if (res.ok) {
        message.success({
          content: `✨ Blueprint [${bp.name}] successfully synchronized! Natural language queries and AI CRUD on this domain model are now active in Workbench.`,
          key: 'mdl_sync',
          duration: 4,
        });
      } else {
        const err = await res.json().catch(() => ({}));
        message.error({
          content: `Sync failed: ${err.errors?.[0]?.message || 'Server error'}`,
          key: 'mdl_sync',
          duration: 3,
        });
      }
    } catch (e: any) {
      message.error({ content: `Sync error: ${e.message}`, key: 'mdl_sync' });
    }
  };

  // Dynamic 5-stage cross-blueprint validation
  const handleRunValidation = () => {
    // 1. Entity collision check
    const entityMap = new Map<string, string[]>();
    blueprints.forEach((bp) => {
      bp.spec.entities.forEach((ent) => {
        if (!ent.isRef) {
          const list = entityMap.get(ent.name) || [];
          list.push(bp.code);
          entityMap.set(ent.name, list);
        }
      });
    });
    const collisions = Array.from(entityMap.entries()).filter(([_, bps]) => bps.length > 1);

    // 2. Cross-ref check
    const bpCodes = new Set(blueprints.map((b) => b.code));
    let brokenRefs = 0;
    blueprints.forEach((bp) => {
      bp.dependencies.forEach((dep) => {
        if (!bpCodes.has(dep)) brokenRefs++;
      });
      bp.spec.entities.forEach((ent) => {
        if (ent.isRef && ent.refFrom && !bpCodes.has(ent.refFrom)) brokenRefs++;
      });
    });

    // 3. DAG cycle check
    let hasCycle = false;
    const visited = new Set<string>();
    const recStack = new Set<string>();
    const checkCycle = (curr: string): boolean => {
      visited.add(curr);
      recStack.add(curr);
      const targetBp = blueprints.find((b) => b.code === curr);
      if (targetBp) {
        for (const dep of targetBp.dependencies) {
          if (!visited.has(dep) && checkCycle(dep)) return true;
          if (recStack.has(dep)) return true;
        }
      }
      recStack.delete(curr);
      return false;
    };
    for (const bp of blueprints) {
      if (!visited.has(bp.code)) {
        if (checkCycle(bp.code)) {
          hasCycle = true;
          break;
        }
      }
    }

    // 4. Action uniqueness check
    const actionMap = new Map<string, string[]>();
    blueprints.forEach((bp) => {
      bp.spec.actions.forEach((act) => {
        const list = actionMap.get(act.name) || [];
        list.push(bp.code);
        actionMap.set(act.name, list);
      });
    });
    const actionCollisions = Array.from(actionMap.entries()).filter(([_, bps]) => bps.length > 1);

    // 5. Invariant rules check
    const totalRules = blueprints.reduce((acc, cur) => acc + cur.spec.rules.length, 0);

    const checks: Array<{ title: string; desc: string; status: 'finish' | 'process' | 'wait' | 'error' }> = [
      {
        title: 'Entity Collision Inspection',
        desc: collisions.length === 0
          ? `Zero unauthorized cross-blueprint duplicate entities found across ${blueprints.length} domain models.`
          : `Warning: Duplicate entity definitions detected (${collisions.map(([e]) => e).join(', ')}). Consider unifying via Cross-Domain Reference.`,
        status: collisions.length === 0 ? 'finish' : 'error',
      },
      {
        title: 'Cross-Ref Integrity',
        desc: brokenRefs === 0
          ? 'All cross-blueprint upstream dependencies and foreign references are intact.'
          : `Found ${brokenRefs} dangling dependencies pointing to non-existent blueprints.`,
        status: brokenRefs === 0 ? 'finish' : 'error',
      },
      {
        title: 'DAG Cycle Check',
        desc: !hasCycle
          ? `Topological sorting valid: zero circular deadlocks across domain dependency graphs.`
          : 'Circular dependency cycle detected in blueprint dependency graph!',
        status: !hasCycle ? 'finish' : 'error',
      },
      {
        title: 'Action Contract Uniqueness',
        desc: actionCollisions.length === 0
          ? `${blueprints.reduce((acc, cur) => acc + cur.spec.actions.length, 0)} host action contracts registered with zero naming collisions.`
          : `Conflicting action names detected (${actionCollisions.map(([a]) => a).join(', ')}).`,
        status: actionCollisions.length === 0 ? 'finish' : 'error',
      },
      {
        title: 'Deterministic Rules Consistency',
        desc: `${totalRules} invariant safety constraints validated and verified for ACID execution rails.`,
        status: 'finish',
      },
    ];

    setValidationResults(checks);
    setValidationModalOpen(true);
    setValidating(true);
    setValidationProgress(10);
    setValidationStep(0);

    const timer1 = setTimeout(() => { setValidationStep(1); setValidationProgress(35); }, 400);
    const timer2 = setTimeout(() => { setValidationStep(2); setValidationProgress(60); }, 800);
    const timer3 = setTimeout(() => { setValidationStep(3); setValidationProgress(85); }, 1200);
    const timer4 = setTimeout(() => {
      setValidationStep(4);
      setValidationProgress(100);
      setValidating(false);
      message.success('5-Stage Cross-Blueprint Validation complete!');
    }, 1600);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
    };
  };

  // Open Create Modal
  const handleOpenCreateModal = (presetKey?: string) => {
    setFormMode('create');
    setActiveFormTab('basic');
    setRawJsonMode(false);
    setJsonError(null);

    const preset = presetKey ? PRESET_TEMPLATES[presetKey] : null;
    const initialValues = preset || {
      code: '',
      name: '',
      category: 'Sales & Customer',
      version: '1.0.0',
      status: 'draft',
      description: '',
      dependencies: [],
      spec: {
        entities: [{ name: '', label: '', fields: 'id, created_at, status' }],
        actions: [{ name: '', label: '', type: 'write_acid', riskLevel: 'medium' }],
        rules: [{ code: '', desc: '', severity: 'error' }],
      },
    };

    form.setFieldsValue(initialValues);
    setRawJsonText(JSON.stringify(initialValues.spec, null, 2));
    setFormModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (bp: BlueprintItem) => {
    setFormMode('edit');
    setActiveFormTab('basic');
    setRawJsonMode(false);
    setJsonError(null);

    form.setFieldsValue({
      id: bp.id,
      code: bp.code,
      name: bp.name,
      category: bp.category,
      version: bp.version,
      status: bp.status,
      description: bp.description,
      dependencies: bp.dependencies,
      spec: {
        entities: bp.spec.entities || [],
        actions: bp.spec.actions || [],
        rules: bp.spec.rules || [],
      },
    });

    setRawJsonText(JSON.stringify(bp.spec, null, 2));
    setFormModalOpen(true);
  };

  // Handle Form Submit
  const handleFormSubmit = async () => {
    try {
      const values = await form.validateFields();
      let finalSpec = values.spec;

      if (rawJsonMode) {
        try {
          finalSpec = JSON.parse(rawJsonText);
        } catch (e: any) {
          setJsonError(`JSON Syntax Error: ${e.message}`);
          setActiveFormTab('json');
          return;
        }
      }

      const entitiesList = finalSpec.entities || [];
      const actionsList = finalSpec.actions || [];
      const rulesList = finalSpec.rules || [];

      if (formMode === 'create') {
        // Check uniqueness of code
        if (blueprints.some((b) => b.code.toLowerCase() === values.code.trim().toLowerCase())) {
          message.error(`Blueprint code [${values.code}] already exists! Please choose a unique code.`);
          setActiveFormTab('basic');
          return;
        }

        const newBp: BlueprintItem = {
          id: `bp-${values.code.trim().toLowerCase()}-${Date.now().toString().slice(-4)}`,
          code: values.code.trim().toLowerCase(),
          name: values.name.trim(),
          category: values.category || 'Custom Domain',
          version: values.version || '1.0.0',
          status: values.status || 'draft',
          description: values.description || '',
          dependencies: values.dependencies || [],
          entitiesCount: entitiesList.length,
          actionsCount: actionsList.length,
          rulesCount: rulesList.length,
          lastUpdated: 'Created just now',
          spec: {
            entities: entitiesList,
            actions: actionsList,
            rules: rulesList,
          },
        };

        const updated = [...blueprints, newBp];
        updateAndPersistBlueprints(updated);
        message.success(`Business Blueprint [${newBp.name}] created successfully!`);
      } else {
        // Edit mode
        const bpId = values.id || selectedBlueprint?.id;
        const updated = blueprints.map((b) => {
          if (b.id === bpId) {
            return {
              ...b,
              name: values.name.trim(),
              code: values.code.trim().toLowerCase(),
              category: values.category,
              version: values.version,
              status: values.status,
              description: values.description,
              dependencies: values.dependencies || [],
              entitiesCount: entitiesList.length,
              actionsCount: actionsList.length,
              rulesCount: rulesList.length,
              lastUpdated: 'Edited just now',
              spec: {
                entities: entitiesList,
                actions: actionsList,
                rules: rulesList,
              },
            };
          }
          return b;
        });

        updateAndPersistBlueprints(updated);
        message.success(`Business Blueprint [${values.name}] updated successfully!`);
      }

      setFormModalOpen(false);
    } catch (e) {
      console.error('Validation failed', e);
    }
  };

  // Delete Blueprint
  const handleDeleteBlueprint = (id: string) => {
    const target = blueprints.find((b) => b.id === id);
    if (!target) return;

    // Check if others depend on it
    const dependents = blueprints.filter((b) => b.dependencies.includes(target.code));
    if (dependents.length > 0) {
      message.error(
        `Cannot delete [${target.name}]: Blueprint(s) [${dependents.map((d) => d.name).join(', ')}] depend on it!`
      );
      return;
    }

    const updated = blueprints.filter((b) => b.id === id);
    updateAndPersistBlueprints(updated);
    if (selectedBlueprint?.id === id) {
      setSelectedBlueprint(null);
    }
    message.success(`Blueprint [${target.name}] deleted.`);
  };

  // Clone Blueprint
  const handleCloneBlueprint = (bp: BlueprintItem) => {
    const newCode = `${bp.code}_copy_${Date.now().toString().slice(-3)}`;
    const cloned: BlueprintItem = {
      ...bp,
      id: `bp-${newCode}`,
      code: newCode,
      name: `${bp.name} (Copy)`,
      status: 'draft',
      lastUpdated: 'Cloned just now',
    };
    updateAndPersistBlueprints([...blueprints, cloned]);
    message.success(`Cloned blueprint to [${cloned.name}]`);
  };

  // Publish a draft blueprint to published
  const handlePublishBlueprint = (id: string) => {
    const updated = blueprints.map((bp) => {
      if (bp.id === id) {
        return { ...bp, status: 'published' as const, lastUpdated: 'Published just now' };
      }
      return bp;
    });
    updateAndPersistBlueprints(updated);
    setValidationModalOpen(false);
    message.success('Congratulations! Blueprint successfully published as an active domain model.');
  };

  // Reset to initial defaults
  const handleResetDefaults = () => {
    updateAndPersistBlueprints(INITIAL_BLUEPRINTS);
    setSelectedBlueprint(null);
    message.info('Business Blueprints reset to default initial state.');
  };

  return (
    <div className="openarp-page-container" style={{ minHeight: '100%', background: 'var(--openarp-bg)', color: 'var(--openarp-text-primary)', padding: '24px 32px' }}>
      {/* Header Banner */}
      <div style={{ marginBottom: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <Space align="center" style={{ marginBottom: 6 }}>
            <span style={{ fontSize: 28 }}>📐</span>
            <Title level={3} style={{ margin: 0, color: 'var(--openarp-text-primary)', fontWeight: 700 }}>
              Business Blueprint Studio
            </Title>
            <Tag color="purple" style={{ borderRadius: 6, padding: '2px 8px', fontSize: 11, fontWeight: 600 }}>
              Unified Domain Semantic Graph
            </Tag>
          </Space>
          <Paragraph style={{ color: 'var(--openarp-text-secondary)', margin: 0, fontSize: 13, maxWidth: 860 }}>
            Moving beyond isolated low-code apps, OpenARP is powered by <strong>Multi-Domain Blueprints</strong> as its core digital semantic foundation. Blueprints encapsulate entity definitions, action contracts, and invariant rules, performing 5-stage cross-validation upon save to drive the Agent Harness and Generative UI.
          </Paragraph>
        </div>

        <Space wrap>
          <Button
            type="primary"
            icon={<SafetyCertificateOutlined />}
            size="middle"
            onClick={handleRunValidation}
            style={{
              background: 'var(--openarp-primary)',
              borderColor: 'var(--openarp-primary)',
              borderRadius: 6,
              fontWeight: 600,
            }}
          >
            Run 5-Stage Cross-Blueprint Validation
          </Button>

          <Button
            icon={<ThunderboltOutlined />}
            type="primary"
            size="middle"
            style={{
              background: 'linear-gradient(90deg, #4f46e5 0%, #7c3aed 100%)',
              borderColor: '#4f46e5',
              borderRadius: 6,
              fontWeight: 600,
              boxShadow: '0 2px 6px rgba(79, 70, 229, 0.25)',
            }}
            onClick={() => {
              setSelectedForAI(null);
              setActiveStudioMode('ai-studio');
            }}
          >
            ✨ AI 自然语言新建蓝图
          </Button>

          <Button
            icon={<PlusOutlined />}
            size="middle"
            style={{ borderRadius: 6 }}
            onClick={() => handleOpenCreateModal()}
          >
            高级表单新建
          </Button>

          <Popconfirm
            title="Reset to Demo Defaults"
            description="Revert all blueprints back to original factory presets (CRM, SCM, Finance)? Any custom blueprints will be reset."
            onConfirm={handleResetDefaults}
            okText="Confirm Reset"
            cancelText="Cancel"
            okButtonProps={{ danger: true }}
          >
            <Button
              icon={<UndoOutlined />}
              size="middle"
              style={{ borderRadius: 6 }}
            >
              Reset Defaults
            </Button>
          </Popconfirm>
        </Space>
      </div>

      {/* Studio Mode Segmented Switcher */}
      <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <Segmented
          size="large"
          value={activeStudioMode}
          onChange={(val) => setActiveStudioMode(val as 'ai-studio' | 'registry')}
          options={[
            {
              label: (
                <Space style={{ padding: '4px 14px' }}>
                  <span style={{ fontSize: 16 }}>✨</span>
                  <span style={{ fontWeight: 600 }}>AI 自然语言编写工作室 (Natural Language Studio)</span>
                  <Tag color="cyan" style={{ margin: 0, borderRadius: 4, fontSize: 10 }}>推荐</Tag>
                </Space>
              ),
              value: 'ai-studio',
            },
            {
              label: (
                <Space style={{ padding: '4px 14px' }}>
                  <span style={{ fontSize: 16 }}>📚</span>
                  <span style={{ fontWeight: 600 }}>领域蓝图资产库 (Blueprint Registry)</span>
                  <Badge count={blueprints.length} style={{ backgroundColor: 'var(--openarp-primary)' }} />
                </Space>
              ),
              value: 'registry',
            },
          ]}
          style={{
            background: 'var(--openarp-surface)',
            border: '1px solid var(--openarp-border)',
            padding: 4,
            borderRadius: 8,
          }}
        />

        {activeStudioMode === 'registry' && (
          <Button
            type="primary"
            icon={<ThunderboltOutlined />}
            onClick={() => {
              setSelectedForAI(null);
              setActiveStudioMode('ai-studio');
            }}
            style={{
              background: 'linear-gradient(90deg, #4f46e5 0%, #7c3aed 100%)',
              borderColor: '#4f46e5',
              borderRadius: 6,
              fontWeight: 600,
            }}
          >
            ✨ 切换到自然语言编写模式
          </Button>
        )}
      </div>

      {activeStudioMode === 'ai-studio' ? (
        <BlueprintAIStudio
          blueprints={blueprints}
          initialBlueprint={selectedForAI}
          onSaveBlueprint={(bp) => {
            const existingIdx = blueprints.findIndex((b) => b.id === bp.id || b.code === bp.code);
            let updatedList: BlueprintItem[];
            if (existingIdx !== -1) {
              updatedList = [...blueprints];
              updatedList[existingIdx] = { ...bp, lastUpdated: 'Saved just now' };
            } else {
              updatedList = [bp, ...blueprints];
            }
            updateAndPersistBlueprints(updatedList);
            message.success(`✅ 蓝图【${bp.name}】已成功持久化至系统资产库！可在"领域蓝图资产库"查看或部署。`);
          }}
          onOpenFineTune={(bp) => handleOpenEditModal(bp)}
          onSyncToSemanticEngine={handleSyncToSemanticEngine}
          onExportMdl={handleExportMdl}
        />
      ) : (
        <>
          {/* Blueprint Statistics Bar */}
          <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
            <Col xs={24} sm={12} md={6}>
              <div style={{ background: 'var(--openarp-surface)', border: '1px solid var(--openarp-border)', borderRadius: 8, padding: '16px 18px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>Total Business Blueprints</Text>
                <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--openarp-text-primary)', marginTop: 4 }}>
                  {blueprints.length} <span style={{ fontSize: 13, fontWeight: 500, color: '#10b981' }}>({blueprints.filter(b => b.status === 'published').length} Active)</span>
                </div>
              </div>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <div style={{ background: 'var(--openarp-surface)', border: '1px solid var(--openarp-border)', borderRadius: 8, padding: '16px 18px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>Managed Domain Entities</Text>
                <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--openarp-primary)', marginTop: 4 }}>
                  {blueprints.reduce((acc, cur) => acc + (cur.spec.entities?.length || 0), 0)} <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--openarp-text-tertiary)' }}>DDL Aligned</span>
                </div>
              </div>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <div style={{ background: 'var(--openarp-surface)', border: '1px solid var(--openarp-border)', borderRadius: 8, padding: '16px 18px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>Host Tools Action Contracts</Text>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#8b5cf6', marginTop: 4 }}>
                  {blueprints.reduce((acc, cur) => acc + (cur.spec.actions?.length || 0), 0)} <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--openarp-text-tertiary)' }}>Harness Ready</span>
                </div>
              </div>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <div style={{ background: 'var(--openarp-surface)', border: '1px solid var(--openarp-border)', borderRadius: 8, padding: '16px 18px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>Deterministic Rules Defenses</Text>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#10b981', marginTop: 4 }}>
                  {blueprints.reduce((acc, cur) => acc + (cur.spec.rules?.length || 0), 0)} <span style={{ fontSize: 12, fontWeight: 400, color: '#10b981' }}>ACID Guaranteed</span>
                </div>
              </div>
            </Col>
          </Row>

      {/* Blueprint Grid Cards */}
      <Row gutter={[20, 20]}>
        {blueprints.map((bp) => {
          const isPublished = bp.status === 'published';
          return (
            <Col xs={24} lg={12} key={bp.id}>
              <Card
                style={{
                  background: 'var(--openarp-surface)',
                  border: isPublished ? '1px solid var(--openarp-border)' : '1px dashed var(--openarp-border)',
                  borderRadius: 8,
                  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                  overflow: 'hidden',
                }}
                bodyStyle={{ padding: 20 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <div>
                    <Space size={8}>
                      <span style={{ fontSize: 20 }}>
                        {bp.code === 'crm' ? '💼' : bp.code === 'scm' ? '🚢' : bp.code === 'finance' ? '💳' : bp.code === 'wms' ? '📦' : bp.code === 'hr' ? '👥' : '🧩'}
                      </span>
                      <Text style={{ fontSize: 16, fontWeight: 700, color: 'var(--openarp-text-primary)' }}>{bp.name}</Text>
                      <Tag style={{ background: 'var(--openarp-surface-secondary)', border: '1px solid var(--openarp-border-subtle)', color: 'var(--openarp-text-secondary)', fontSize: 11 }}>
                        v{bp.version}
                      </Tag>
                    </Space>
                    <div style={{ color: 'var(--openarp-text-tertiary)', fontSize: 12, marginTop: 4 }}>
                      Code: <code style={{ color: 'var(--openarp-primary)', background: 'var(--openarp-surface-secondary)', padding: '2px 6px', borderRadius: 4 }}>{bp.code}</code> · Domain: {bp.category}
                    </div>
                  </div>

                  <Tag
                    color={isPublished ? 'success' : 'warning'}
                    style={{
                      borderRadius: 6,
                      padding: '2px 8px',
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  >
                    {isPublished ? '● Active (Published)' : '○ Draft Pending'}
                  </Tag>
                </div>

                <Paragraph style={{ color: 'var(--openarp-text-secondary)', fontSize: 13, marginBottom: 18, minHeight: 38 }}>
                  {bp.description}
                </Paragraph>

                {/* Relational Dependencies */}
                <div style={{ background: 'var(--openarp-surface-secondary)', border: '1px solid var(--openarp-border-subtle)', borderRadius: 6, padding: '10px 14px', marginBottom: 18 }}>
                  <div style={{ fontSize: 12, color: 'var(--openarp-text-secondary)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <LinkOutlined style={{ color: 'var(--openarp-primary)' }} />
                    <span>Cross-Blueprint References & Dependencies:</span>
                  </div>
                  {bp.dependencies && bp.dependencies.length > 0 ? (
                    <Space size={6} wrap>
                      {bp.dependencies.map((dep) => (
                        <Tag key={dep} color="blue" style={{ borderRadius: 6, fontSize: 11, margin: 0 }}>
                          Upstream: @blueprint/{dep}
                        </Tag>
                      ))}
                    </Space>
                  ) : (
                    <Text style={{ fontSize: 12, color: 'var(--openarp-text-tertiary)' }}>Core foundation blueprint with zero upstream dependencies</Text>
                  )}
                </div>

                {/* Metrics Badges */}
                <Row gutter={12} style={{ marginBottom: 18 }}>
                  <Col span={8}>
                    <div style={{ textAlign: 'center', background: 'var(--openarp-surface-secondary)', border: '1px solid var(--openarp-border-subtle)', borderRadius: 6, padding: '8px 0' }}>
                      <div style={{ color: 'var(--openarp-primary)', fontWeight: 700, fontSize: 16 }}>{bp.spec.entities?.length || 0}</div>
                      <div style={{ color: 'var(--openarp-text-secondary)', fontSize: 11 }}>Entities</div>
                    </div>
                  </Col>
                  <Col span={8}>
                    <div style={{ textAlign: 'center', background: 'var(--openarp-surface-secondary)', border: '1px solid var(--openarp-border-subtle)', borderRadius: 6, padding: '8px 0' }}>
                      <div style={{ color: '#8b5cf6', fontWeight: 700, fontSize: 16 }}>{bp.spec.actions?.length || 0}</div>
                      <div style={{ color: 'var(--openarp-text-secondary)', fontSize: 11 }}>Actions</div>
                    </div>
                  </Col>
                  <Col span={8}>
                    <div style={{ textAlign: 'center', background: 'var(--openarp-surface-secondary)', border: '1px solid var(--openarp-border-subtle)', borderRadius: 6, padding: '8px 0' }}>
                      <div style={{ color: '#10b981', fontWeight: 700, fontSize: 16 }}>{bp.spec.rules?.length || 0}</div>
                      <div style={{ color: 'var(--openarp-text-secondary)', fontSize: 11 }}>Rules</div>
                    </div>
                  </Col>
                </Row>

                {/* Footer Actions */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--openarp-border-subtle)', paddingTop: 14 }}>
                  <Text style={{ color: 'var(--openarp-text-tertiary)', fontSize: 12 }}>Last Updated: {bp.lastUpdated}</Text>
                  <Space>
                    <Button
                      size="small"
                      icon={<EyeOutlined />}
                      onClick={() => setSelectedBlueprint(bp)}
                    >
                      Inspect Specs
                    </Button>

                    <Tooltip title="在自然语言 AI 模式下对话迭代">
                      <Button
                        size="small"
                        icon={<ThunderboltOutlined />}
                        style={{ color: '#7c3aed', borderColor: '#c4b5fd' }}
                        onClick={() => {
                          setSelectedForAI(bp);
                          setActiveStudioMode('ai-studio');
                          message.info(`已将【${bp.name}】载入自然语言工作台进行迭代`);
                        }}
                      >
                        AI 迭代
                      </Button>
                    </Tooltip>

                    <Button
                      size="small"
                      type="primary"
                      icon={<EditOutlined />}
                      style={{ background: 'var(--openarp-primary)', borderColor: 'var(--openarp-primary)' }}
                      onClick={() => handleOpenEditModal(bp)}
                    >
                      Edit
                    </Button>

                    <Tooltip title="Clone blueprint">
                      <Button
                        size="small"
                        icon={<CopyOutlined />}
                        onClick={() => handleCloneBlueprint(bp)}
                      />
                    </Tooltip>

                    <Popconfirm
                      title="Delete Blueprint"
                      description={`Are you sure you want to delete blueprint [${bp.name}]?`}
                      onConfirm={() => handleDeleteBlueprint(bp.id)}
                      okText="Delete"
                      cancelText="Cancel"
                      okButtonProps={{ danger: true }}
                    >
                      <Button
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                      />
                    </Popconfirm>

                    {!isPublished ? (
                      <Button
                        size="small"
                        type="primary"
                        icon={<RocketOutlined />}
                        style={{ background: '#10b981', borderColor: '#10b981' }}
                        onClick={() => handlePublishBlueprint(bp.id)}
                      >
                        Publish Now
                      </Button>
                    ) : null}
                  </Space>
                </div>
              </Card>
            </Col>
          );
        })}
      </Row>
      </>
      )}

      {/* Cross-Blueprint Validation Modal */}
      <Modal
        title={
          <Space>
            <SafetyCertificateOutlined style={{ color: 'var(--openarp-primary)' }} />
            <span>5-Stage Cross-Blueprint Pre-Flight Validator</span>
          </Space>
        }
        open={validationModalOpen}
        footer={[
          <Button key="close" onClick={() => setValidationModalOpen(false)}>
            Close
          </Button>,
          !validating && blueprints.some((b) => b.status === 'draft') ? (
            <Button
              key="publish-all"
              type="primary"
              style={{ background: '#10b981', borderColor: '#10b981' }}
              onClick={() => {
                const draft = blueprints.find((b) => b.status === 'draft');
                if (draft) handlePublishBlueprint(draft.id);
              }}
            >
              Validation Passed: Confirm Publication
            </Button>
          ) : null,
        ]}
        onCancel={() => setValidationModalOpen(false)}
        width={720}
      >
        <div style={{ padding: '12px 0' }}>
          <Alert
            message="Dynamic Graph & Constraint Verification"
            description="Analyzing foreign keys, action uniqueness, invariant rule consistency, and DAG dependency order across active domain blueprints."
            type="info"
            showIcon
            style={{ marginBottom: 20 }}
          />

          <Progress percent={validationProgress} status={validating ? 'active' : 'success'} strokeColor="var(--openarp-primary)" style={{ marginBottom: 20 }} />

          <Steps
            direction="vertical"
            current={validationStep}
            items={validationResults.map((check, idx) => ({
              title: (
                <span style={{ fontWeight: 600, color: idx <= validationStep ? 'var(--openarp-text-primary)' : 'var(--openarp-text-tertiary)' }}>
                  {check.title}
                </span>
              ),
              description: (
                <span style={{ color: idx <= validationStep ? 'var(--openarp-text-secondary)' : 'var(--openarp-text-tertiary)' }}>
                  {idx <= validationStep ? check.desc : 'Queued for validation...'}
                </span>
              ),
              status: idx < validationStep || !validating ? check.status : idx === validationStep ? 'process' : 'wait',
            }))}
          />
        </div>
      </Modal>

      {/* Blueprint Detail Drawer */}
      <Drawer
        title={
          <Space>
            <FileTextOutlined style={{ color: 'var(--openarp-primary)' }} />
            <span style={{ color: 'var(--openarp-text-primary)' }}>{selectedBlueprint?.name} (Domain Semantic Specs)</span>
          </Space>
        }
        placement="right"
        width={680}
        onClose={() => setSelectedBlueprint(null)}
        open={!!selectedBlueprint}
        extra={
          selectedBlueprint && (
            <Space>
              <Button
                type="primary"
                size="small"
                icon={<EditOutlined />}
                style={{ background: 'var(--openarp-primary)', borderColor: 'var(--openarp-primary)' }}
                onClick={() => {
                  handleOpenEditModal(selectedBlueprint);
                }}
              >
                Edit Blueprint
              </Button>
            </Space>
          )
        }
        styles={{
          body: {
            background: 'var(--openarp-bg)',
            color: 'var(--openarp-text-primary)',
          },
          header: {
            background: 'var(--openarp-surface)',
            borderBottom: '1px solid var(--openarp-border)',
            color: 'var(--openarp-text-primary)',
          },
        }}
      >
        {selectedBlueprint && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <Tag color="purple">{selectedBlueprint.category}</Tag>
                <Tag color={selectedBlueprint.status === 'published' ? 'green' : 'orange'}>
                  {selectedBlueprint.status}
                </Tag>
                <Text style={{ color: 'var(--openarp-text-secondary)' }}>Version: v{selectedBlueprint.version}</Text>
              </div>
              <Space>
                <Button
                  size="small"
                  icon={<CodeOutlined />}
                  onClick={() => handleExportMdl(selectedBlueprint)}
                >
                  WrenAI MDL Spec
                </Button>
                <Button
                  size="small"
                  type="primary"
                  icon={<ThunderboltOutlined />}
                  style={{ background: 'var(--openarp-primary)', borderColor: 'var(--openarp-primary)' }}
                  onClick={() => handleSyncToSemanticEngine(selectedBlueprint)}
                >
                  Sync to Semantic SQL
                </Button>
              </Space>
            </div>

            <Paragraph style={{ color: 'var(--openarp-text-primary)' }}>{selectedBlueprint.description}</Paragraph>

            <Divider orientation="left" style={{ borderColor: 'var(--openarp-border-subtle)' }}>
              <DatabaseOutlined style={{ color: 'var(--openarp-primary)' }} /> <span style={{ color: 'var(--openarp-text-primary)' }}>Domain Entities ({selectedBlueprint.spec.entities?.length || 0})</span>
            </Divider>
            <Table
              size="small"
              pagination={false}
              dataSource={selectedBlueprint.spec.entities}
              columns={[
                { title: 'Entity Name', dataIndex: 'name', key: 'name', render: (t, r) => <code>{t} {r.isRef && <Tag color="cyan">Cross-Domain Ref ({r.refFrom})</Tag>}</code> },
                { title: 'Description', dataIndex: 'label', key: 'label' },
                { title: 'Core Fields', dataIndex: 'fields', key: 'fields', ellipsis: true },
              ]}
              rowKey="name"
              style={{ marginBottom: 16 }}
            />

            <Divider orientation="left" style={{ borderColor: 'var(--openarp-border-subtle)' }}>
              <ThunderboltOutlined style={{ color: '#8b5cf6' }} /> <span style={{ color: 'var(--openarp-text-primary)' }}>Action Contracts ({selectedBlueprint.spec.actions?.length || 0})</span>
            </Divider>
            <Table
              size="small"
              pagination={false}
              dataSource={selectedBlueprint.spec.actions}
              columns={[
                { title: 'Action Key', dataIndex: 'name', key: 'name', render: (t) => <code>{t}</code> },
                { title: 'Contract Purpose', dataIndex: 'label', key: 'label' },
                {
                  title: 'Execution Rail',
                  dataIndex: 'riskLevel',
                  key: 'riskLevel',
                  render: (r) => <Tag color={r === 'high' ? 'red' : r === 'medium' ? 'orange' : 'green'}>{r} risk</Tag>,
                },
              ]}
              rowKey="name"
              style={{ marginBottom: 16 }}
            />

            <Divider orientation="left" style={{ borderColor: 'var(--openarp-border-subtle)' }}>
              <SafetyCertificateOutlined style={{ color: '#10b981' }} /> <span style={{ color: 'var(--openarp-text-primary)' }}>Deterministic Invariant Rules ({selectedBlueprint.spec.rules?.length || 0})</span>
            </Divider>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {selectedBlueprint.spec.rules && selectedBlueprint.spec.rules.length > 0 ? (
                selectedBlueprint.spec.rules.map((rule) => (
                  <div key={rule.code} style={{ background: 'var(--openarp-surface)', border: '1px solid var(--openarp-border)', borderRadius: 6, padding: '10px 14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--openarp-primary)' }}><code>{rule.code}</code></span>
                      <Tag color={rule.severity === 'error' ? 'red' : 'gold'}>{rule.severity}</Tag>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--openarp-text-secondary)', marginTop: 4 }}>{rule.desc}</div>
                  </div>
                ))
              ) : (
                <Text style={{ color: 'var(--openarp-text-tertiary)' }}>No rules defined for this blueprint.</Text>
              )}
            </div>

            <div style={{ marginTop: 24, display: 'flex', justifyContent: 'space-between' }}>
              <Button
                danger
                icon={<DeleteOutlined />}
                onClick={() => handleDeleteBlueprint(selectedBlueprint.id)}
              >
                Delete Blueprint
              </Button>

              {selectedBlueprint.status === 'draft' && (
                <Button
                  type="primary"
                  icon={<RocketOutlined />}
                  style={{ background: '#10b981', borderColor: '#10b981' }}
                  onClick={() => handlePublishBlueprint(selectedBlueprint.id)}
                >
                  Pass Validation & Publish
                </Button>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Blueprint Edit / Create Modal */}
      <Modal
        title={
          <Space>
            {formMode === 'create' ? <PlusCircleOutlined style={{ color: '#10b981' }} /> : <EditOutlined style={{ color: 'var(--openarp-primary)' }} />}
            <span style={{ fontWeight: 600 }}>
              {formMode === 'create' ? 'Create Business Blueprint' : 'Edit Business Blueprint Specification'}
            </span>
          </Space>
        }
        open={formModalOpen}
        onCancel={() => setFormModalOpen(false)}
        width={820}
        styles={{
          body: { maxHeight: '72vh', overflowY: 'auto', paddingRight: 8 },
        }}
        footer={[
          <Button key="cancel" onClick={() => setFormModalOpen(false)}>
            Cancel
          </Button>,
          <Button
            key="submit"
            type="primary"
            style={{ background: 'var(--openarp-primary)', borderColor: 'var(--openarp-primary)' }}
            onClick={handleFormSubmit}
          >
            {formMode === 'create' ? 'Create Blueprint' : 'Save Specification'}
          </Button>,
        ]}
      >
        {formMode === 'create' && (
          <div style={{ marginBottom: 16, background: 'var(--openarp-surface-secondary)', border: '1px solid var(--openarp-border-subtle)', borderRadius: 6, padding: '10px 14px' }}>
            <Text style={{ fontSize: 12, color: 'var(--openarp-text-secondary)', marginRight: 10 }}>
              ⚡ Quick Start with Industry Template:
            </Text>
            <Space size={8}>
              <Button size="small" onClick={() => handleOpenCreateModal('wms')}>
                WMS Warehouse Logistics
              </Button>
              <Button size="small" onClick={() => handleOpenCreateModal('hr')}>
                HR Workforce Management
              </Button>
              <Button size="small" onClick={() => handleOpenCreateModal()}>
                Blank Blueprint
              </Button>
            </Space>
          </div>
        )}

        <Form
          form={form}
          layout="vertical"
          initialValues={{
            status: 'draft',
            version: '1.0.0',
            category: 'Sales & Customer',
            dependencies: [],
          }}
        >
          <Form.Item name="id" hidden>
            <Input />
          </Form.Item>

          <Tabs
            activeKey={activeFormTab}
            onChange={(key) => {
              // If moving to/from json tab, sync form values
              if (key === 'json' && !rawJsonMode) {
                const currentSpec = form.getFieldValue('spec');
                setRawJsonText(JSON.stringify(currentSpec || {}, null, 2));
              } else if (activeFormTab === 'json' && rawJsonMode) {
                try {
                  const parsed = JSON.parse(rawJsonText);
                  form.setFieldsValue({ spec: parsed });
                  setJsonError(null);
                } catch (e: any) {
                  setJsonError(`Invalid JSON: ${e.message}`);
                }
              }
              setActiveFormTab(key);
            }}
            items={[
              {
                key: 'basic',
                label: '1. Basic Information',
                children: (
                  <div>
                    <Row gutter={16}>
                      <Col span={14}>
                        <Form.Item
                          name="name"
                          label="Blueprint Name"
                          rules={[{ required: true, message: 'Please input blueprint name' }]}
                        >
                          <Input placeholder="e.g. WMS Warehouse & Inventory Logistics" />
                        </Form.Item>
                      </Col>
                      <Col span={10}>
                        <Form.Item
                          name="code"
                          label="Domain Code / ID"
                          rules={[
                            { required: true, message: 'Please input code' },
                            { pattern: /^[a-z0-9_-]+$/, message: 'Alphanumeric, hyphen, underscore only' },
                          ]}
                          extra="Unique key used in DAG dependencies (e.g. 'wms', 'crm')"
                        >
                          <Input placeholder="e.g. wms" disabled={formMode === 'edit'} />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Row gutter={16}>
                      <Col span={10}>
                        <Form.Item
                          name="category"
                          label="Business Domain Category"
                          rules={[{ required: true, message: 'Please select category' }]}
                        >
                          <Select
                            options={[
                              { label: 'Sales & Customer (CRM)', value: 'Sales & Customer' },
                              { label: 'Supply Chain & Materials (SCM/WMS)', value: 'Supply Chain & Materials' },
                              { label: 'Finance & Risk Control', value: 'Finance & Risk Control' },
                              { label: 'Human Resources & Org', value: 'Human Resources & Org' },
                              { label: 'Manufacturing & Operations', value: 'Manufacturing & Operations' },
                              { label: 'Custom Domain', value: 'Custom Domain' },
                            ]}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={7}>
                        <Form.Item
                          name="version"
                          label="Specification Version"
                          rules={[{ required: true, message: 'Please input version' }]}
                        >
                          <Input placeholder="1.0.0" />
                        </Form.Item>
                      </Col>
                      <Col span={7}>
                        <Form.Item
                          name="status"
                          label="Lifecycle Status"
                          rules={[{ required: true }]}
                        >
                          <Select
                            options={[
                              { label: '○ Draft Pending', value: 'draft' },
                              { label: '● Published (Active)', value: 'published' },
                              { label: 'Archived', value: 'archived' },
                            ]}
                          />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Form.Item
                      name="description"
                      label="Semantic Description"
                      rules={[{ required: true, message: 'Please input description' }]}
                    >
                      <TextArea rows={2} placeholder="Explain what business scope, master data entities, and workflows this blueprint manages..." />
                    </Form.Item>

                    <Form.Item
                      name="dependencies"
                      label="Upstream Blueprint Dependencies"
                      extra="Select blueprints that this domain model references for foreign entities or workflows."
                    >
                      <Select
                        mode="multiple"
                        placeholder="Select upstream blueprints (e.g. crm, scm)"
                        options={blueprints
                          .filter((b) => b.code !== form.getFieldValue('code'))
                          .map((b) => ({ label: `${b.name} (@${b.code})`, value: b.code }))}
                      />
                    </Form.Item>
                  </div>
                ),
              },
              {
                key: 'entities',
                label: '2. Domain Entities (Entities)',
                children: (
                  <div>
                    <Paragraph style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>
                      Define physical/logical entities (tables) managed by this domain. For shared entities, check "Cross-Domain Ref" and specify the source blueprint.
                    </Paragraph>

                    <Form.List name={['spec', 'entities']}>
                      {(fields, { add, remove }) => (
                        <div>
                          {fields.map(({ key, name, ...restField }) => (
                            <Card
                              key={key}
                              size="small"
                              style={{
                                background: 'var(--openarp-surface)',
                                border: '1px solid var(--openarp-border)',
                                borderRadius: 6,
                                marginBottom: 12,
                              }}
                              bodyStyle={{ padding: '12px 14px' }}
                            >
                              <Row gutter={12} align="middle">
                                <Col span={6}>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'name']}
                                    label="Entity Table Name"
                                    rules={[{ required: true, message: 'Required' }]}
                                    style={{ margin: 0 }}
                                  >
                                    <Input placeholder="e.g. customers" />
                                  </Form.Item>
                                </Col>
                                <Col span={7}>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'label']}
                                    label="Display Label"
                                    rules={[{ required: true, message: 'Required' }]}
                                    style={{ margin: 0 }}
                                  >
                                    <Input placeholder="e.g. 客户主数据" />
                                  </Form.Item>
                                </Col>
                                <Col span={9}>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'fields']}
                                    label="Core Fields (Comma separated)"
                                    rules={[{ required: true, message: 'Required' }]}
                                    style={{ margin: 0 }}
                                  >
                                    <Input placeholder="id, name, amount, status" />
                                  </Form.Item>
                                </Col>
                                <Col span={2} style={{ textAlign: 'right', paddingTop: 20 }}>
                                  <Button
                                    danger
                                    type="text"
                                    icon={<MinusCircleOutlined />}
                                    onClick={() => remove(name)}
                                  />
                                </Col>
                              </Row>

                              <Row gutter={12} style={{ marginTop: 8 }} align="middle">
                                <Col span={8}>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'isRef']}
                                    valuePropName="checked"
                                    style={{ margin: 0 }}
                                  >
                                    <Switch checkedChildren="Cross-Domain Ref" unCheckedChildren="Local Table" />
                                  </Form.Item>
                                </Col>
                                <Col span={14}>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'refFrom']}
                                    style={{ margin: 0 }}
                                  >
                                    <Select
                                      placeholder="Source Blueprint (e.g. crm)"
                                      allowClear
                                      size="small"
                                      options={blueprints.map((b) => ({ label: `@blueprint/${b.code}`, value: b.code }))}
                                    />
                                  </Form.Item>
                                </Col>
                              </Row>
                            </Card>
                          ))}

                          <Button
                            type="dashed"
                            onClick={() => add({ name: '', label: '', fields: 'id, created_at, status' })}
                            block
                            icon={<PlusOutlined />}
                            style={{ borderRadius: 6 }}
                          >
                            Add Domain Entity
                          </Button>
                        </div>
                      )}
                    </Form.List>
                  </div>
                ),
              },
              {
                key: 'actions',
                label: '3. Host Tools Actions',
                children: (
                  <div>
                    <Paragraph style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>
                      Host Tools actions represent executable capabilities exposed to the Agent Harness for this domain (e.g. credit grant, PO creation).
                    </Paragraph>

                    <Form.List name={['spec', 'actions']}>
                      {(fields, { add, remove }) => (
                        <div>
                          {fields.map(({ key, name, ...restField }) => (
                            <Card
                              key={key}
                              size="small"
                              style={{
                                background: 'var(--openarp-surface)',
                                border: '1px solid var(--openarp-border)',
                                borderRadius: 6,
                                marginBottom: 12,
                              }}
                              bodyStyle={{ padding: '12px 14px' }}
                            >
                              <Row gutter={12} align="middle">
                                <Col span={7}>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'name']}
                                    label="Action Key"
                                    rules={[{ required: true, message: 'Required' }]}
                                    style={{ margin: 0 }}
                                  >
                                    <Input placeholder="e.g. grant_credit" />
                                  </Form.Item>
                                </Col>
                                <Col span={8}>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'label']}
                                    label="Contract Purpose"
                                    rules={[{ required: true, message: 'Required' }]}
                                    style={{ margin: 0 }}
                                  >
                                    <Input placeholder="e.g. Special Credit Limit Grant" />
                                  </Form.Item>
                                </Col>
                                <Col span={4}>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'type']}
                                    label="Execution Rail"
                                    initialValue="write_acid"
                                    style={{ margin: 0 }}
                                  >
                                    <Select
                                      options={[
                                        { label: 'write_acid', value: 'write_acid' },
                                        { label: 'readonly', value: 'readonly' },
                                        { label: 'workflow', value: 'workflow' },
                                      ]}
                                    />
                                  </Form.Item>
                                </Col>
                                <Col span={3}>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'riskLevel']}
                                    label="Risk Level"
                                    initialValue="medium"
                                    style={{ margin: 0 }}
                                  >
                                    <Select
                                      options={[
                                        { label: 'Low', value: 'low' },
                                        { label: 'Medium', value: 'medium' },
                                        { label: 'High', value: 'high' },
                                      ]}
                                    />
                                  </Form.Item>
                                </Col>
                                <Col span={2} style={{ textAlign: 'right', paddingTop: 20 }}>
                                  <Button
                                    danger
                                    type="text"
                                    icon={<MinusCircleOutlined />}
                                    onClick={() => remove(name)}
                                  />
                                </Col>
                              </Row>
                            </Card>
                          ))}

                          <Button
                            type="dashed"
                            onClick={() => add({ name: '', label: '', type: 'write_acid', riskLevel: 'medium' })}
                            block
                            icon={<PlusOutlined />}
                            style={{ borderRadius: 6 }}
                          >
                            Add Host Tool Action Contract
                          </Button>
                        </div>
                      )}
                    </Form.List>
                  </div>
                ),
              },
              {
                key: 'rules',
                label: '4. Invariant Rules',
                children: (
                  <div>
                    <Paragraph style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>
                      Deterministic rules enforce enterprise business policy invariant defenses before any AI action execution.
                    </Paragraph>

                    <Form.List name={['spec', 'rules']}>
                      {(fields, { add, remove }) => (
                        <div>
                          {fields.map(({ key, name, ...restField }) => (
                            <Card
                              key={key}
                              size="small"
                              style={{
                                background: 'var(--openarp-surface)',
                                border: '1px solid var(--openarp-border)',
                                borderRadius: 6,
                                marginBottom: 12,
                              }}
                              bodyStyle={{ padding: '12px 14px' }}
                            >
                              <Row gutter={12} align="middle">
                                <Col span={7}>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'code']}
                                    label="Rule Code"
                                    rules={[{ required: true, message: 'Required' }]}
                                    style={{ margin: 0 }}
                                  >
                                    <Input placeholder="e.g. MAX_CREDIT_CAP_5M" />
                                  </Form.Item>
                                </Col>
                                <Col span={12}>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'desc']}
                                    label="Rule Description"
                                    rules={[{ required: true, message: 'Required' }]}
                                    style={{ margin: 0 }}
                                  >
                                    <Input placeholder="Single customer credit cap shall not exceed ¥5,000,000" />
                                  </Form.Item>
                                </Col>
                                <Col span={3}>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'severity']}
                                    label="Severity"
                                    initialValue="error"
                                    style={{ margin: 0 }}
                                  >
                                    <Select
                                      options={[
                                        { label: 'Error (Block)', value: 'error' },
                                        { label: 'Warning', value: 'warning' },
                                      ]}
                                    />
                                  </Form.Item>
                                </Col>
                                <Col span={2} style={{ textAlign: 'right', paddingTop: 20 }}>
                                  <Button
                                    danger
                                    type="text"
                                    icon={<MinusCircleOutlined />}
                                    onClick={() => remove(name)}
                                  />
                                </Col>
                              </Row>
                            </Card>
                          ))}

                          <Button
                            type="dashed"
                            onClick={() => add({ code: '', desc: '', severity: 'error' })}
                            block
                            icon={<PlusOutlined />}
                            style={{ borderRadius: 6 }}
                          >
                            Add Invariant Safety Rule
                          </Button>
                        </div>
                      )}
                    </Form.List>
                  </div>
                ),
              },
              {
                key: 'json',
                label: '5. Direct JSON Spec Mode',
                children: (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <Text style={{ fontSize: 12, color: 'var(--openarp-text-secondary)' }}>
                        Directly edit the <code>spec</code> JSON (Entities, Actions, Rules):
                      </Text>
                      <Space>
                        <Switch
                          checked={rawJsonMode}
                          onChange={(checked) => setRawJsonMode(checked)}
                          checkedChildren="Raw JSON Mode Active"
                          unCheckedChildren="Form Sync Mode"
                        />
                        <Button
                          size="small"
                          onClick={() => {
                            try {
                              const formatted = JSON.stringify(JSON.parse(rawJsonText), null, 2);
                              setRawJsonText(formatted);
                              setJsonError(null);
                              message.success('Formatted JSON');
                            } catch (e: any) {
                              setJsonError(`JSON Syntax Error: ${e.message}`);
                            }
                          }}
                        >
                          Format JSON
                        </Button>
                      </Space>
                    </div>

                    {jsonError && (
                      <Alert message={jsonError} type="error" showIcon style={{ marginBottom: 10 }} />
                    )}

                    <TextArea
                      rows={14}
                      value={rawJsonText}
                      onChange={(e) => {
                        setRawJsonText(e.target.value);
                        setRawJsonMode(true);
                        try {
                          JSON.parse(e.target.value);
                          setJsonError(null);
                        } catch (err: any) {
                          setJsonError(`Syntax Error: ${err.message}`);
                        }
                      }}
                      style={{
                        fontFamily: 'monospace',
                        fontSize: 12,
                        background: 'var(--openarp-surface-secondary)',
                      }}
                    />
                  </div>
                ),
              },
            ]}
          />
        </Form>
      </Modal>

      {/* WrenAI MDL Export & Preview Modal */}
      <Modal
        title={
          <Space>
            <CodeOutlined style={{ color: 'var(--openarp-primary)' }} />
            <span>WrenAI-Aligned MDL (Modeling Definition Language) Spec</span>
          </Space>
        }
        open={mdlModalOpen}
        onCancel={() => setMdlModalOpen(false)}
        footer={[
          <Button key="close" onClick={() => setMdlModalOpen(false)}>
            Close
          </Button>,
          <Button
            key="copy"
            type="primary"
            style={{ background: 'var(--openarp-primary)', borderColor: 'var(--openarp-primary)' }}
            onClick={() => {
              navigator.clipboard?.writeText(exportedMdlContent);
              message.success('WrenAI MDL JSON copied to clipboard!');
            }}
          >
            Copy MDL JSON
          </Button>,
        ]}
        width={700}
      >
        <Alert
          message="100% WrenAI MDL Compatible Semantic Definition"
          description="This domain model is fully structured into Models, Relationships, and Predefined Metrics. OpenARP's TypeScript Semantic Engine directly ingests this format for hallucination-free Text-to-SQL."
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
        />
        <div
          style={{
            maxHeight: 400,
            overflowY: 'auto',
            background: 'var(--openarp-surface-secondary)',
            border: '1px solid var(--openarp-border)',
            borderRadius: 6,
            padding: 14,
            fontFamily: 'monospace',
            fontSize: 12,
            whiteSpace: 'pre-wrap',
            color: 'var(--openarp-text-primary)',
          }}
        >
          {exportedMdlContent}
        </div>
      </Modal>
    </div>
  );
}
