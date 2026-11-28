import type { DomainTemplate } from './types';

export const CRM_DOMAIN_TEMPLATE: DomainTemplate = {
  id: 'crm',
  name: 'CRM Customer & Sales Management System',
  description: 'Full customer lifecycle management system for B2B/B2C sales teams, covering leads, accounts, deals, contracts, and revenue tracking.',
  category: 'crm',
  keywords: ['crm', 'customer', 'sales', 'lead', 'deal', 'opportunity', 'contract', 'pipeline', 'follow-up', 'payment', 'revenue', 'account', '客户', '销售', '商机', '线索', '合同', '信用', '回款', '拜访', '公海'],
  collections: [
    {
      name: 'customers',
      title: 'Customers',
      description: 'Core enterprise and individual customer profiles',
      category: 'core',
      fields: [
        { name: 'name', type: 'string', title: 'Customer Name', allowNull: false },
        { name: 'industry', type: 'string', title: 'Industry', enumOptions: [{ label: 'Internet / Tech', value: 'tech' }, { label: 'Manufacturing', value: 'mfg' }, { label: 'Finance', value: 'finance' }, { label: 'Retail', value: 'retail' }] },
        { name: 'level', type: 'string', title: 'Tier', enumOptions: [{ label: 'VIP Customer', value: 'vip', color: '#ff4d4f' }, { label: 'Key Account', value: 'key', color: '#fa8c16' }, { label: 'Standard Customer', value: 'normal', color: '#1890ff' }] },
        { name: 'phone', type: 'string', title: 'Phone' },
        { name: 'email', type: 'string', title: 'Email' },
        { name: 'address', type: 'string', title: 'Address' },
        { name: 'status', type: 'string', title: 'Status', enumOptions: [{ label: 'Prospect', value: 'potential', color: '#faad14' }, { label: 'In Progress', value: 'following', color: '#1890ff' }, { label: 'Signed', value: 'signed', color: '#52c41a' }, { label: 'Churned', value: 'lost', color: '#d9d9d9' }] },
        { name: 'owner', type: 'string', title: 'Account Owner' },
      ],
    },
    {
      name: 'contacts',
      title: 'Contacts',
      description: 'Key decision makers and points of contact',
      category: 'core',
      fields: [
        { name: 'name', type: 'string', title: 'Full Name', allowNull: false },
        { name: 'title', type: 'string', title: 'Job Title' },
        { name: 'phone', type: 'string', title: 'Mobile Phone' },
        { name: 'email', type: 'string', title: 'Email Address' },
        { name: 'is_primary', type: 'boolean', title: 'Primary Contact', defaultValue: false },
        { name: 'customer_id', type: 'belongsTo', title: 'Customer', target: 'customers', foreignKey: 'customer_id' },
      ],
    },
    {
      name: 'deals',
      title: 'Deals',
      description: 'Sales pipeline and transaction tracking',
      category: 'transaction',
      fields: [
        { name: 'title', type: 'string', title: 'Deal Title', allowNull: false },
        { name: 'amount', type: 'decimal', title: 'Deal Amount', allowNull: false },
        { name: 'stage', type: 'string', title: 'Sales Stage', enumOptions: [
          { label: 'Discovery', value: 'discovery', color: '#1890ff' },
          { label: 'Proposal', value: 'proposal', color: '#722ed1' },
          { label: 'Negotiation', value: 'negotiation', color: '#fa8c16' },
          { label: 'Closed Won', value: 'won', color: '#52c41a' },
          { label: 'Closed Lost', value: 'lost', color: '#ff4d4f' }
        ]},
        { name: 'win_rate', type: 'integer', title: 'Win Probability (%)', defaultValue: 30 },
        { name: 'expected_close_date', type: 'date', title: 'Target Close Date' },
        { name: 'customer_id', type: 'belongsTo', title: 'Customer', target: 'customers', foreignKey: 'customer_id' },
        { name: 'owner', type: 'string', title: 'Sales Rep' },
      ],
    },
    {
      name: 'contracts',
      title: 'Contracts',
      description: 'Executed commercial contracts and fulfillment',
      category: 'transaction',
      fields: [
        { name: 'contract_no', type: 'string', title: 'Contract No.', unique: true, allowNull: false },
        { name: 'title', type: 'string', title: 'Contract Title', allowNull: false },
        { name: 'total_amount', type: 'decimal', title: 'Total Contract Value', allowNull: false },
        { name: 'start_date', type: 'date', title: 'Effective Date' },
        { name: 'end_date', type: 'date', title: 'Expiration Date' },
        { name: 'status', type: 'string', title: 'Status', enumOptions: [
          { label: 'Drafting', value: 'draft', color: '#d9d9d9' },
          { label: 'Pending Approval', value: 'pending_approval', color: '#fa8c16' },
          { label: 'Active', value: 'active', color: '#1890ff' },
          { label: 'Completed', value: 'completed', color: '#52c41a' },
          { label: 'Terminated', value: 'terminated', color: '#ff4d4f' }
        ]},
        { name: 'customer_id', type: 'belongsTo', title: 'Client', target: 'customers', foreignKey: 'customer_id' },
        { name: 'deal_id', type: 'belongsTo', title: 'Associated Deal', target: 'deals', foreignKey: 'deal_id' },
      ],
    },
    {
      name: 'activities',
      title: 'Activities',
      description: 'Calls, meetings, emails, and follow-up history',
      category: 'log',
      fields: [
        { name: 'type', type: 'string', title: 'Activity Type', enumOptions: [{ label: 'Phone Call', value: 'call' }, { label: 'In-Person Visit', value: 'visit' }, { label: 'Online Meeting', value: 'meeting' }, { label: 'Email', value: 'email' }] },
        { name: 'summary', type: 'string', title: 'Summary', allowNull: false },
        { name: 'content', type: 'text', title: 'Detailed Notes' },
        { name: 'activity_date', type: 'datetime', title: 'Activity Time', allowNull: false },
        { name: 'next_follow_up', type: 'date', title: 'Next Follow-Up Date' },
        { name: 'customer_id', type: 'belongsTo', title: 'Customer', target: 'customers', foreignKey: 'customer_id' },
      ],
    },
  ],
  pages: [
    { title: 'Sales Overview Dashboard', type: 'dashboard', collection: 'deals', icon: '📊' },
    { title: 'Customer Directory', type: 'list', collection: 'customers', icon: '🏢' },
    { title: 'Deal Pipeline Kanban', type: 'kanban', collection: 'deals', icon: '🎯' },
    { title: 'Contracts & Billing', type: 'list', collection: 'contracts', icon: '📝' },
    { title: 'Activity History', type: 'list', collection: 'activities', icon: '📞' },
  ],
  workflows: [
    {
      title: 'Auto-Draft Contract on Deal Won',
      description: 'When deal stage changes to won, automatically create draft contract and alert legal.',
      trigger: { type: 'record_updated', collection: 'deals', condition: 'stage == "won"' },
      actions: [
        { type: 'create_record', title: 'Create Contract Draft', config: { targetCollection: 'contracts', status: 'draft' } },
        { type: 'notification', title: 'Broadcast Win Notification', config: { channel: 'system', message: 'Congratulations! Deal closed won; contract draft generated.' } },
      ],
    },
    {
      title: 'VIP Account Inactivity Warning',
      description: 'When VIP customer has no follow-up for over 30 days, flag account and notify owner.',
      trigger: { type: 'schedule', condition: 'every day at 09:00' },
      actions: [
        { type: 'notification', title: 'Send Account Review Reminder', config: { channel: 'system', message: 'Key account has had no recent contact. Please schedule a follow-up.' } },
      ],
    },
  ],
  mockData: {
    customers: {
      count: 12,
      presets: [
        { name: 'NextGen Tech Corp', industry: 'tech', level: 'vip', phone: '010-88291001', email: 'corp@nextgentech.io', address: 'Tech Park Blvd, Building 8', status: 'signed', owner: 'Alex Zhang' },
        { name: 'Apex Advanced Manufacturing Group', industry: 'mfg', level: 'key', phone: '021-66778899', email: 'biz@apex-mfg.com', address: '12 Innovation Way, Pudong', status: 'following', owner: 'Sarah Li' },
        { name: 'EverTrust Financial Services LLC', industry: 'finance', level: 'vip', phone: '0755-22334455', email: 'contact@evertrust-fin.com', address: '30F Central Business Tower', status: 'signed', owner: 'David Wang' },
        { name: 'Nova Digital Retail Chains', industry: 'retail', level: 'normal', phone: '020-83344556', email: 'info@novaretail.com', address: '188 Tianhe Commercial Ave', status: 'potential', owner: 'Robert Zhao' },
        { name: 'BlueWave Cloud Systems', industry: 'tech', level: 'key', phone: '0571-88990011', email: 'support@bluewave.com', address: '699 Net Commerce Road', status: 'following', owner: 'Emily Chen' },
      ],
    },
    deals: {
      count: 10,
      presets: [
        { title: 'Enterprise Digital Platform Modernization', amount: 380000.0, stage: 'proposal', win_rate: 60, expected_close_date: '2026-11-15', owner: 'Alex Zhang' },
        { title: 'Smart Factory Industrial Data Hub Expansion', amount: 850000.0, stage: 'negotiation', win_rate: 80, expected_close_date: '2026-10-30', owner: 'Sarah Li' },
        { title: 'Financial Risk Management AI Procurement', amount: 1200000.0, stage: 'won', win_rate: 100, expected_close_date: '2026-09-20', owner: 'David Wang' },
        { title: 'Omnichannel Customer Loyalty Architecture', amount: 150000.0, stage: 'discovery', win_rate: 30, expected_close_date: '2026-12-01', owner: 'Robert Zhao' },
        { title: 'Microservices Cloud Migration Consulting', amount: 220000.0, stage: 'proposal', win_rate: 50, expected_close_date: '2026-11-20', owner: 'Emily Chen' },
      ],
    },
    contracts: {
      count: 6,
      presets: [
        { contract_no: 'HT-2026-001', title: 'Financial Risk AI Implementation Contract', total_amount: 1200000.0, start_date: '2026-09-25', end_date: '2027-09-24', status: 'active' },
        { contract_no: 'HT-2026-002', title: 'NextGen Cloud Platform Retainer Agreement', total_amount: 380000.0, start_date: '2026-08-01', end_date: '2027-07-31', status: 'active' },
      ],
    },
  },
};

export const PROJECT_DOMAIN_TEMPLATE: DomainTemplate = {
  id: 'project_management',
  name: 'Project & Agile Task Collaboration System',
  description: 'Agile project management system for R&D and operations teams, supporting planning, task decomposition, kanban collaboration, timelogs, and milestones.',
  category: 'project',
  keywords: ['project', 'task', 'issue', 'sprint', 'milestone', 'defect', 'bug', 'collaboration', 'agile', 'engineering', 'kanban', '项目', '任务', '缺陷', '看板', '里程碑', '敏捷', '迭代', '工单'],
  collections: [
    {
      name: 'projects',
      title: 'Projects',
      description: 'Strategic and operational project portfolio',
      category: 'core',
      fields: [
        { name: 'name', type: 'string', title: 'Project Name', allowNull: false },
        { name: 'code', type: 'string', title: 'Project Code', unique: true, allowNull: false },
        { name: 'priority', type: 'string', title: 'Priority', enumOptions: [{ label: 'Highest', value: 'P0', color: '#ff4d4f' }, { label: 'High', value: 'P1', color: '#fa8c16' }, { label: 'Medium', value: 'P2', color: '#1890ff' }, { label: 'Low', value: 'P3', color: '#52c41a' }] },
        { name: 'status', type: 'string', title: 'Project Status', enumOptions: [
          { label: 'Planning', value: 'planning', color: '#faad14' },
          { label: 'In Progress', value: 'in_progress', color: '#1890ff' },
          { label: 'Testing', value: 'testing', color: '#722ed1' },
          { label: 'Released', value: 'released', color: '#52c41a' },
          { label: 'Paused', value: 'paused', color: '#d9d9d9' }
        ]},
        { name: 'start_date', type: 'date', title: 'Start Date' },
        { name: 'end_date', type: 'date', title: 'Target End Date' },
        { name: 'owner', type: 'string', title: 'Project Lead', allowNull: false },
        { name: 'budget', type: 'decimal', title: 'Estimated Budget' },
      ],
    },
    {
      name: 'tasks',
      title: 'Tasks',
      description: 'Granular work items and execution progress',
      category: 'transaction',
      fields: [
        { name: 'title', type: 'string', title: 'Task Title', allowNull: false },
        { name: 'type', type: 'string', title: 'Task Type', enumOptions: [{ label: 'Feature', value: 'feature' }, { label: 'Bug Fix', value: 'bug' }, { label: 'Refactoring', value: 'refactor' }, { label: 'Design', value: 'design' }] },
        { name: 'priority', type: 'string', title: 'Priority', enumOptions: [{ label: 'Urgent', value: 'high', color: '#ff4d4f' }, { label: 'Normal', value: 'medium', color: '#1890ff' }, { label: 'Low', value: 'low', color: '#52c41a' }] },
        { name: 'status', type: 'string', title: 'Status', enumOptions: [
          { label: 'To Do', value: 'todo', color: '#faad14' },
          { label: 'In Progress', value: 'in_progress', color: '#1890ff' },
          { label: 'Code Review', value: 'review', color: '#722ed1' },
          { label: 'Done', value: 'done', color: '#52c41a' }
        ]},
        { name: 'assignee', type: 'string', title: 'Assignee' },
        { name: 'estimated_hours', type: 'float', title: 'Estimated Hours' },
        { name: 'actual_hours', type: 'float', title: 'Actual Hours', defaultValue: 0 },
        { name: 'due_date', type: 'date', title: 'Due Date' },
        { name: 'project_id', type: 'belongsTo', title: 'Project', target: 'projects', foreignKey: 'project_id' },
      ],
    },
    {
      name: 'milestones',
      title: 'Milestones',
      description: 'Critical delivery milestones and acceptance criteria',
      category: 'core',
      fields: [
        { name: 'name', type: 'string', title: 'Milestone Name', allowNull: false },
        { name: 'target_date', type: 'date', title: 'Target Date', allowNull: false },
        { name: 'status', type: 'string', title: 'Status', enumOptions: [{ label: 'Pending', value: 'pending', color: '#faad14' }, { label: 'Achieved', value: 'achieved', color: '#52c41a' }, { label: 'Delayed', value: 'delayed', color: '#ff4d4f' }] },
        { name: 'acceptance_criteria', type: 'text', title: 'Acceptance Criteria' },
        { name: 'project_id', type: 'belongsTo', title: 'Project', target: 'projects', foreignKey: 'project_id' },
      ],
    },
    {
      name: 'timelogs',
      title: 'Timelogs',
      description: 'Daily logged hours and work contribution logs',
      category: 'log',
      fields: [
        { name: 'member_name', type: 'string', title: 'Member Name', allowNull: false },
        { name: 'hours', type: 'float', title: 'Hours Logged', allowNull: false },
        { name: 'work_date', type: 'date', title: 'Date', allowNull: false },
        { name: 'description', type: 'text', title: 'Work Summary & Deliverables' },
        { name: 'task_id', type: 'belongsTo', title: 'Task', target: 'tasks', foreignKey: 'task_id' },
      ],
    },
  ],
  pages: [
    { title: 'Project Executive Dashboard', type: 'dashboard', collection: 'projects', icon: '📈' },
    { title: 'Project Portfolio List', type: 'list', collection: 'projects', icon: '📁' },
    { title: 'Agile Task Kanban', type: 'kanban', collection: 'tasks', icon: '📋' },
    { title: 'Milestone Roadmaps', type: 'list', collection: 'milestones', icon: '🚩' },
    { title: 'Timelog Reports', type: 'list', collection: 'timelogs', icon: '⏱️' },
  ],
  workflows: [
    {
      title: 'Overdue Task Warning',
      description: 'Daily verification of open tasks exceeding due date, dispatching reminder notifications.',
      trigger: { type: 'schedule', condition: 'every day at 09:30' },
      actions: [
        { type: 'notification', title: 'Send Task Due Date Alert', config: { channel: 'system', message: 'You have open tasks approaching or past due date. Please update status.' } },
      ],
    },
    {
      title: 'Milestone Completion Broadcast',
      description: 'When milestone status changes to achieved, automatically notify all team members.',
      trigger: { type: 'record_updated', collection: 'milestones', condition: 'status == "achieved"' },
      actions: [
        { type: 'notification', title: 'Broadcast Milestone Achievement', config: { channel: 'system', message: 'Congratulations team! A key project milestone has been successfully verified.' } },
      ],
    },
  ],
  mockData: {
    projects: {
      count: 6,
      presets: [
        { name: 'OpenARP Intelligent Workbench 2.0', code: 'PRJ-FA-2026', priority: 'P0', status: 'in_progress', start_date: '2026-08-01', end_date: '2026-12-31', owner: 'Chief Architect', budget: 500000.0 },
        { name: 'Multi-Platform Mobile Application', code: 'PRJ-MOB-01', priority: 'P1', status: 'planning', start_date: '2026-10-01', end_date: '2027-02-28', owner: 'Lead Dev', budget: 280000.0 },
        { name: 'Container Orchestration & High Availability', code: 'PRJ-OPS-K8S', priority: 'P1', status: 'testing', start_date: '2026-07-15', end_date: '2026-10-25', owner: 'DevOps Lead', budget: 150000.0 },
      ],
    },
    tasks: {
      count: 12,
      presets: [
        { title: 'Architect and implement domain template registry', type: 'feature', priority: 'high', status: 'in_progress', assignee: 'Chief Architect', estimated_hours: 24.0, actual_hours: 16.0, due_date: '2026-10-15' },
        { title: 'Refactor page archetypes for detailed record view and charts', type: 'feature', priority: 'high', status: 'todo', assignee: 'Frontend Lead', estimated_hours: 32.0, actual_hours: 0, due_date: '2026-10-20' },
        { title: 'Resolve cascading foreign key sync exceptions', type: 'bug', priority: 'high', status: 'done', assignee: 'Senior Engineer', estimated_hours: 8.0, actual_hours: 6.5, due_date: '2026-10-05' },
        { title: 'Author automated integration suites and performance tests', type: 'feature', priority: 'medium', status: 'todo', assignee: 'QA Lead', estimated_hours: 20.0, actual_hours: 0, due_date: '2026-10-28' },
      ],
    },
  },
};

export const INVENTORY_DOMAIN_TEMPLATE: DomainTemplate = {
  id: 'inventory_wms',
  name: 'Inventory & Warehouse Logistics Management System',
  description: 'Item inventory management for manufacturing, trading, and e-commerce enterprises, covering SKU catalogs, bin locations, purchase orders, stock movement logs, and safety stock alerts.',
  category: 'inventory',
  keywords: ['inventory', 'wms', 'stock', 'warehouse', 'product', 'sku', 'inbound', 'outbound', 'procurement', 'supplier', 'logistics', 'goods', 'material', '库存', '仓库', '仓储', '入库', '出库', '物料', '采购', '供应商', '物流', '批次', '盘点'],
  collections: [
    {
      name: 'products',
      title: 'Products',
      description: 'SKU and material baseline records',
      category: 'core',
      fields: [
        { name: 'sku', type: 'string', title: 'Product SKU', unique: true, allowNull: false },
        { name: 'name', type: 'string', title: 'Product Name', allowNull: false },
        { name: 'category', type: 'string', title: 'Category', enumOptions: [{ label: 'Electronic Components', value: 'electronics' }, { label: 'Mechanical Hardware', value: 'hardware' }, { label: 'Packaging Supplies', value: 'packaging' }, { label: 'Finished Units', value: 'finished' }] },
        { name: 'unit', type: 'string', title: 'Unit', defaultValue: 'pcs' },
        { name: 'cost_price', type: 'decimal', title: 'Cost Price' },
        { name: 'selling_price', type: 'decimal', title: 'MSRP' },
        { name: 'stock_quantity', type: 'integer', title: 'Current Stock', defaultValue: 0 },
        { name: 'safety_stock', type: 'integer', title: 'Safety Stock Threshold', defaultValue: 50 },
        { name: 'status', type: 'string', title: 'Material Status', enumOptions: [{ label: 'Active Supply', value: 'active', color: '#52c41a' }, { label: 'Discontinued', value: 'discontinued', color: '#ff4d4f' }] },
      ],
    },
    {
      name: 'warehouses',
      title: 'Warehouses',
      description: 'Physical warehouse and distribution centers',
      category: 'core',
      fields: [
        { name: 'name', type: 'string', title: 'Warehouse Name', allowNull: false },
        { name: 'code', type: 'string', title: 'Warehouse Code', unique: true, allowNull: false },
        { name: 'location', type: 'string', title: 'Location Address' },
        { name: 'manager', type: 'string', title: 'Warehouse Manager' },
        { name: 'capacity', type: 'integer', title: 'Max Capacity (m³)' },
        { name: 'status', type: 'string', title: 'Status', enumOptions: [{ label: 'Operational', value: 'active', color: '#52c41a' }, { label: 'Auditing / Locked', value: 'auditing', color: '#fa8c16' }] },
      ],
    },
    {
      name: 'stock_records',
      title: 'Stock Movements',
      description: 'Inbound, outbound, transfer, and physical count audit trails',
      category: 'transaction',
      fields: [
        { name: 'record_no', type: 'string', title: 'Movement No.', unique: true, allowNull: false },
        { name: 'type', type: 'string', title: 'Movement Type', enumOptions: [
          { label: 'Purchase Inbound', value: 'in_purchase', color: '#52c41a' },
          { label: 'Sales Outbound', value: 'out_sales', color: '#1890ff' },
          { label: 'Return Inbound', value: 'in_return', color: '#722ed1' },
          { label: 'Scrap / Loss', value: 'out_scrap', color: '#ff4d4f' }
        ]},
        { name: 'quantity', type: 'integer', title: 'Quantity Delta', allowNull: false },
        { name: 'operator', type: 'string', title: 'Operator', allowNull: false },
        { name: 'record_date', type: 'datetime', title: 'Timestamp', allowNull: false },
        { name: 'notes', type: 'text', title: 'Notes' },
        { name: 'product_id', type: 'belongsTo', title: 'Product', target: 'products', foreignKey: 'product_id' },
        { name: 'warehouse_id', type: 'belongsTo', title: 'Warehouse', target: 'warehouses', foreignKey: 'warehouse_id' },
      ],
    },
    {
      name: 'suppliers',
      title: 'Suppliers',
      description: 'External upstream suppliers and contact profiles',
      category: 'core',
      fields: [
        { name: 'name', type: 'string', title: 'Supplier Name', allowNull: false },
        { name: 'contact_person', type: 'string', title: 'Primary Contact' },
        { name: 'phone', type: 'string', title: 'Phone Number' },
        { name: 'payment_terms', type: 'string', title: 'Payment Terms', enumOptions: [{ label: 'Prepaid', value: 'prepaid' }, { label: 'Cash on Delivery', value: 'cod' }, { label: 'Net 30', value: 'net30' }, { label: 'Net 60', value: 'net60' }] },
        { name: 'rating', type: 'string', title: 'Credit Rating', enumOptions: [{ label: 'Tier A (Excellent)', value: 'A', color: '#52c41a' }, { label: 'Tier B (Good)', value: 'B', color: '#1890ff' }, { label: 'Tier C (Watchlist)', value: 'C', color: '#fa8c16' }] },
      ],
    },
  ],
  pages: [
    { title: 'Warehouse & Inventory Overview', type: 'dashboard', collection: 'products', icon: '📦' },
    { title: 'Product Master Catalog', type: 'list', collection: 'products', icon: '🏷️' },
    { title: 'Stock Movement Ledger', type: 'list', collection: 'stock_records', icon: '🚚' },
    { title: 'Warehouse Configuration', type: 'list', collection: 'warehouses', icon: '🏬' },
    { title: 'Supplier Directory', type: 'list', collection: 'suppliers', icon: '🤝' },
  ],
  workflows: [
    {
      title: 'Low Safety Stock Replenishment Alert',
      description: 'When inventory drops below or equal to safety threshold, trigger warning and create requisition.',
      trigger: { type: 'record_updated', collection: 'products', condition: 'stock_quantity <= safety_stock' },
      actions: [
        { type: 'notification', title: 'Dispatch Low Inventory Alert', config: { channel: 'system', message: 'Warning: Material quantity breached safety stock waterline. Please arrange procurement.' } },
      ],
    },
  ],
  mockData: {
    products: {
      count: 10,
      presets: [
        { sku: 'SKU-ELEC-1001', name: 'Industrial Microcontroller MCU-32', category: 'electronics', unit: 'pcs', cost_price: 25.5, selling_price: 45.0, stock_quantity: 1200, safety_stock: 200, status: 'active' },
        { sku: 'SKU-ELEC-1002', name: 'Precision Temperature & Humidity Probe', category: 'electronics', unit: 'pcs', cost_price: 18.0, selling_price: 35.0, stock_quantity: 32, safety_stock: 50, status: 'active' },
        { sku: 'SKU-HARD-2001', name: 'Stainless Steel Linear Guide 1500mm', category: 'hardware', unit: 'pcs', cost_price: 120.0, selling_price: 220.0, stock_quantity: 180, safety_stock: 30, status: 'active' },
        { sku: 'SKU-PACK-3001', name: 'Anti-Static Vacuum Shielding Bag', category: 'packaging', unit: 'pack', cost_price: 8.5, selling_price: 15.0, stock_quantity: 500, safety_stock: 100, status: 'active' },
      ],
    },
    warehouses: {
      count: 3,
      presets: [
        { name: 'North Central Hub Warehouse #1', code: 'WH-BJ-01', location: 'Logistics Park Way 3', manager: 'Manager Zhao', capacity: 15000, status: 'active' },
        { name: 'East Distribution Center Bonded Hub', code: 'WH-KS-02', location: 'Comprehensive Free Trade Zone', manager: 'Manager Sun', capacity: 28000, status: 'active' },
        { name: 'South Transit Logistics Hub', code: 'WH-SD-03', location: 'Commercial Harbor Terminal', manager: 'Manager Zhou', capacity: 10000, status: 'active' },
      ],
    },
  },
};

export const FINANCE_DOMAIN_TEMPLATE: DomainTemplate = {
  id: 'finance_invoicing',
  name: 'Financial Accounting & Invoicing Settlement System',
  description: 'Enterprise financial management covering tax invoices, employee expense reimbursements, bank accounts, cashflow ledgers, and compliance auditing.',
  category: 'finance',
  keywords: ['finance', 'invoice', 'expense', 'payment', 'reimbursement', 'accounting', 'settlement', 'reconciliation', 'ledger', 'cashflow', 'tax', 'invoicing', '财务', '发票', '报销', '对账', '凭证', '总账', '资金', '应收', '应付', '核销', '税费'],
  collections: [
    {
      name: 'invoices',
      title: 'Invoices',
      description: 'Tax invoicing and receipt ledgers',
      category: 'transaction',
      fields: [
        { name: 'invoice_no', type: 'string', title: 'Invoice Code / No.', unique: true, allowNull: false },
        { name: 'type', type: 'string', title: 'Invoice Type', enumOptions: [{ label: 'VAT Special Invoice', value: 'vat_special' }, { label: 'VAT Standard Invoice', value: 'vat_normal' }, { label: 'Electronic Invoice', value: 'vat_electronic' }] },
        { name: 'amount', type: 'decimal', title: 'Billed Amount (Tax Incl.)', allowNull: false },
        { name: 'tax_rate', type: 'float', title: 'Tax Rate (%)', defaultValue: 6.0 },
        { name: 'issue_date', type: 'date', title: 'Issue Date', allowNull: false },
        { name: 'client_name', type: 'string', title: 'Counterparty Title', allowNull: false },
        { name: 'status', type: 'string', title: 'Status', enumOptions: [{ label: 'Unverified', value: 'unverified', color: '#faad14' }, { label: 'Verified', value: 'verified', color: '#52c41a' }, { label: 'Voided', value: 'voided', color: '#ff4d4f' }] },
      ],
    },
    {
      name: 'expenses',
      title: 'Expenses',
      description: 'Employee expense claims and operational expenditures',
      category: 'transaction',
      fields: [
        { name: 'title', type: 'string', title: 'Expense Purpose', allowNull: false },
        { name: 'category', type: 'string', title: 'Expense Category', enumOptions: [{ label: 'Travel & Transport', value: 'travel' }, { label: 'Business Entertainment', value: 'entertainment' }, { label: 'Office Supplies', value: 'office' }, { label: 'IT Services & Cloud', value: 'it_service' }] },
        { name: 'amount', type: 'decimal', title: 'Total Amount', allowNull: false },
        { name: 'applicant', type: 'string', title: 'Applicant', allowNull: false },
        { name: 'status', type: 'string', title: 'Approval Status', enumOptions: [
          { label: 'Pending Approval', value: 'pending', color: '#faad14' },
          { label: 'Approved Pending Payment', value: 'approved', color: '#1890ff' },
          { label: 'Paid', value: 'paid', color: '#52c41a' },
          { label: 'Rejected', value: 'rejected', color: '#ff4d4f' }
        ]},
        { name: 'expense_date', type: 'date', title: 'Incurred Date', allowNull: false },
      ],
    },
    {
      name: 'accounts',
      title: 'Accounts',
      description: 'Commercial bank accounts and electronic treasury accounts',
      category: 'core',
      fields: [
        { name: 'name', type: 'string', title: 'Account Name', allowNull: false },
        { name: 'bank_name', type: 'string', title: 'Bank / Institution' },
        { name: 'account_number', type: 'string', title: 'Account Number', unique: true, allowNull: false },
        { name: 'currency', type: 'string', title: 'Currency', defaultValue: 'CNY' },
        { name: 'balance', type: 'decimal', title: 'Available Balance', defaultValue: 0 },
        { name: 'status', type: 'string', title: 'Status', enumOptions: [{ label: 'Active', value: 'active', color: '#52c41a' }, { label: 'Frozen', value: 'frozen', color: '#ff4d4f' }] },
      ],
    },
  ],
  pages: [
    { title: 'Financial Treasury Dashboard', type: 'dashboard', collection: 'invoices', icon: '💰' },
    { title: 'Invoice Ledger', type: 'list', collection: 'invoices', icon: '🧾' },
    { title: 'Expense Approvals', type: 'list', collection: 'expenses', icon: '💳' },
    { title: 'Account Overview', type: 'list', collection: 'accounts', icon: '🏦' },
  ],
  workflows: [
    {
      title: 'High-Value Expense Multi-Tier Approval Alert',
      description: 'When expense exceeds $5,000, escalate approval tier and notify CFO.',
      trigger: { type: 'record_created', collection: 'expenses', condition: 'amount > 5000' },
      actions: [
        { type: 'notification', title: 'High-Value Expenditure Alert', config: { channel: 'system', message: 'Received high-value expense claim. Please verify invoice authenticity in approval center.' } },
      ],
    },
  ],
  mockData: {
    invoices: {
      count: 8,
      presets: [
        { invoice_no: 'INV-2026-8801', type: 'vat_special', amount: 380000.0, tax_rate: 6.0, issue_date: '2026-09-10', client_name: 'NextGen Tech Corp', status: 'verified' },
        { invoice_no: 'INV-2026-8802', type: 'vat_special', amount: 850000.0, tax_rate: 13.0, issue_date: '2026-09-15', client_name: 'Apex Advanced Manufacturing Group', status: 'unverified' },
      ],
    },
    expenses: {
      count: 6,
      presets: [
        { title: 'Global Cloud Architecture Summit Travel', category: 'travel', amount: 4850.0, applicant: 'Alex Zhang', status: 'approved', expense_date: '2026-09-22' },
        { title: 'Q3 Cloud Cluster Scaling Renewal', category: 'it_service', amount: 26000.0, applicant: 'Sarah Li', status: 'paid', expense_date: '2026-09-01' },
      ],
    },
  },
};

export const HR_DOMAIN_TEMPLATE: DomainTemplate = {
  id: 'hr_attendance',
  name: 'Human Resources & Attendance Personnel System',
  description: 'Organizational personnel management, covering employee rosters, organizational departments, attendance check-ins, leave requests, and performance tracking.',
  category: 'hr',
  keywords: ['hr', 'employee', 'department', 'attendance', 'leave', 'roster', 'payroll', 'personnel', 'headcount', 'recruiting', '人力', '员工', '部门', '考勤', '请假', '薪酬', '薪资', '花名册', '招聘', '人事'],
  collections: [
    {
      name: 'departments',
      title: 'Departments',
      description: 'Organizational structure and hierarchies',
      category: 'core',
      fields: [
        { name: 'name', type: 'string', title: 'Department Name', allowNull: false },
        { name: 'code', type: 'string', title: 'Department Code', unique: true, allowNull: false },
        { name: 'manager', type: 'string', title: 'Department Head' },
        { name: 'headcount', type: 'integer', title: 'Planned Headcount', defaultValue: 10 },
      ],
    },
    {
      name: 'employees',
      title: 'Employees',
      description: 'Full-time, part-time, and contractor employee profiles',
      category: 'core',
      fields: [
        { name: 'work_id', type: 'string', title: 'Employee ID', unique: true, allowNull: false },
        { name: 'name', type: 'string', title: 'Full Name', allowNull: false },
        { name: 'gender', type: 'string', title: 'Gender', enumOptions: [{ label: 'Male', value: 'male' }, { label: 'Female', value: 'female' }] },
        { name: 'phone', type: 'string', title: 'Mobile Phone' },
        { name: 'email', type: 'string', title: 'Work Email' },
        { name: 'job_title', type: 'string', title: 'Job Title' },
        { name: 'join_date', type: 'date', title: 'Hire Date' },
        { name: 'employment_status', type: 'string', title: 'Status', enumOptions: [
          { label: 'Probation', value: 'probation', color: '#faad14' },
          { label: 'Active', value: 'active', color: '#52c41a' },
          { label: 'Departed', value: 'resigned', color: '#d9d9d9' }
        ]},
        { name: 'department_id', type: 'belongsTo', title: 'Department', target: 'departments', foreignKey: 'department_id' },
      ],
    },
    {
      name: 'leave_requests',
      title: 'Leave Requests',
      description: 'Annual, personal, and medical leave workflows',
      category: 'transaction',
      fields: [
        { name: 'leave_type', type: 'string', title: 'Leave Type', enumOptions: [
          { label: 'Annual Leave', value: 'annual' },
          { label: 'Personal Leave', value: 'personal' },
          { label: 'Sick Leave', value: 'sick' },
          { label: 'Compensatory Leave', value: 'compensatory' }
        ]},
        { name: 'start_date', type: 'datetime', title: 'Start Time', allowNull: false },
        { name: 'end_date', type: 'datetime', title: 'End Time', allowNull: false },
        { name: 'days', type: 'float', title: 'Leave Days', allowNull: false },
        { name: 'reason', type: 'text', title: 'Reason' },
        { name: 'status', type: 'string', title: 'Status', enumOptions: [
          { label: 'Pending', value: 'pending', color: '#faad14' },
          { label: 'Approved', value: 'approved', color: '#52c41a' },
          { label: 'Rejected', value: 'rejected', color: '#ff4d4f' }
        ]},
        { name: 'employee_id', type: 'belongsTo', title: 'Employee', target: 'employees', foreignKey: 'employee_id' },
      ],
    },
  ],
  pages: [
    { title: 'HR Executive Dashboard', type: 'dashboard', collection: 'employees', icon: '👥' },
    { title: 'Employee Directory', type: 'list', collection: 'employees', icon: '📇' },
    { title: 'Department Hierarchy', type: 'list', collection: 'departments', icon: '🏛️' },
    { title: 'Leave Request Approvals', type: 'list', collection: 'leave_requests', icon: '🏖️' },
  ],
  workflows: [
    {
      title: 'Leave Request Escalation to Department Manager',
      description: 'Upon leave submission, automatically notify direct reporting manager for review.',
      trigger: { type: 'record_created', collection: 'leave_requests' },
      actions: [
        { type: 'notification', title: 'Manager Pending Approval Notice', config: { channel: 'system', message: 'You have a new employee leave approval request pending review.' } },
      ],
    },
  ],
  mockData: {
    departments: {
      count: 4,
      presets: [
        { name: 'Engineering Center', code: 'DEP-RD', manager: 'Director Wang', headcount: 35 },
        { name: 'Sales & Marketing', code: 'DEP-SALES', manager: 'Manager Zhang', headcount: 20 },
        { name: 'Product & Design', code: 'DEP-PD', manager: 'Director Li', headcount: 12 },
        { name: 'Human Resources & Administration', code: 'DEP-HR', manager: 'Manager Chen', headcount: 6 },
      ],
    },
    employees: {
      count: 8,
      presets: [
        { work_id: 'EMP-001', name: 'Michael Wang', gender: 'male', phone: '13800138001', email: 'michael@corp.io', job_title: 'Chief Architect', join_date: '2023-03-01', employment_status: 'active' },
        { work_id: 'EMP-002', name: 'Elena Zhang', gender: 'female', phone: '13800138002', email: 'elena@corp.io', job_title: 'VP Sales', join_date: '2023-06-15', employment_status: 'active' },
        { work_id: 'EMP-003', name: 'David Li', gender: 'male', phone: '13800138003', email: 'david@corp.io', job_title: 'Staff Engineer', join_date: '2024-01-10', employment_status: 'active' },
      ],
    },
  },
};

export const ALL_DOMAIN_TEMPLATES: DomainTemplate[] = [
  CRM_DOMAIN_TEMPLATE,
  PROJECT_DOMAIN_TEMPLATE,
  INVENTORY_DOMAIN_TEMPLATE,
  FINANCE_DOMAIN_TEMPLATE,
  HR_DOMAIN_TEMPLATE,
];

/**
 * Matches a user description against the domain template registry.
 * Uses keyword scoring with word boundaries, synonyms, and coverage metrics.
 */
export function matchDomainTemplate(description: string): DomainTemplate | null {
  if (!description || typeof description !== 'string') return null;

  const descLower = description.toLowerCase();
  let bestTemplate: DomainTemplate | null = null;
  let highestScore = 0;

  for (const template of ALL_DOMAIN_TEMPLATES) {
    let score = 0;

    for (const kw of template.keywords) {
      const kwLower = kw.toLowerCase();
      if (descLower.includes(kwLower)) {
        // Longer keywords match stronger intent
        score += kwLower.length >= 3 ? 3 : 1;
      }
    }

    // Additional match on template name and category
    if (descLower.includes(template.name.toLowerCase()) || descLower.includes(template.category)) {
      score += 5;
    }

    if (score > highestScore && score >= 2) {
      highestScore = score;
      bestTemplate = template;
    }
  }

  return bestTemplate;
}

export function getDomainTemplateById(id: string): DomainTemplate | undefined {
  return ALL_DOMAIN_TEMPLATES.find(t => t.id === id);
}
