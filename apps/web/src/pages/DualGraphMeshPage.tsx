import React, { useState, useMemo, useCallback } from 'react';
import ReactFlow, {
  Background,
  Controls,
  Handle,
  Position,
  NodeProps,
  Edge,
  Node,
  MarkerType,
} from 'reactflow';
import 'reactflow/dist/style.css';
import {
  Row, Col, Typography, Tag, Button, Space, message, Input,
  Tooltip, Table, Tabs, Card, Badge, Empty, Modal, Segmented,
} from 'antd';
import {
  DatabaseOutlined,
  ApartmentOutlined,
  KeyOutlined,
  LinkOutlined,
  SafetyCertificateOutlined,
  ThunderboltOutlined,
  CodeOutlined,
  BranchesOutlined,
  CheckCircleOutlined,
  SearchOutlined,
  EyeOutlined,
  TableOutlined,
  FileTextOutlined,
  ReloadOutlined,
  ArrowRightOutlined,
  DownloadOutlined,
  RightOutlined,
  UserOutlined,
  ShopOutlined,
  FundProjectionScreenOutlined,
  DeploymentUnitOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '@openarp/client';

const { Title, Text, Paragraph } = Typography;

// ─── Data Types ──────────────────────────────────────────────────────────────

export interface EntityField {
  name: string;
  type: string;
  isPk?: boolean;
  isFk?: boolean;
  fkTarget?: string;
  nullable?: boolean;
  desc?: string;
}

export interface DomainEntityTable {
  tableName: string;
  displayName: string;
  description: string;
  recordCount: number;
  fields: EntityField[];
  businessRules: string[];
  actionContracts: string[];
  sampleData: Record<string, any>[];
}

export interface BusinessDomain {
  id: string;
  name: string;
  code: string;
  icon: string;
  category: 'CRM' | 'SALES' | 'MATERIAL' | 'INVENTORY' | 'SUPPLIER' | 'PROCUREMENT' | 'FINANCE' | 'RISK' | 'AUDIT';
  accentColor: string;
  description: string;
  boundedContext: string;
  ownerTeam: string;
  tables: DomainEntityTable[];
  metrics: {
    tableCount: number;
    ruleCount: number;
    activeActions: number;
  };
  relationships: Array<{
    targetDomainId: string;
    targetDomainName: string;
    relationType: string;
    description: string;
  }>;
}

// ─── Custom React Flow Business Domain Node (No fields on graph) ─────────────

function BusinessDomainNode({ data }: NodeProps<BusinessDomain & { isSelected?: boolean }>) {
  const isSelected = data.isSelected;
  const accentColor = data.accentColor || '#6366f1';

  return (
    <div
      style={{
        width: 250,
        background: isSelected
          ? 'var(--openarp-surface-secondary)'
          : 'var(--openarp-surface)',
        border: isSelected ? `2px solid ${accentColor}` : '1px solid var(--openarp-border)',
        borderRadius: 8,
        overflow: 'hidden',
        boxShadow: isSelected ? `0 0 16px ${accentColor}33` : '0 1px 3px rgba(0, 0, 0, 0.05)',
        cursor: 'pointer',
        transition: 'all 0.15s ease',
        position: 'relative',
      }}
    >
      {/* 4 Handles for clean directional edge connections */}
      <Handle
        type="target"
        position={Position.Left}
        id="target-left"
        style={{
          width: 8,
          height: 8,
          background: accentColor,
          border: '2px solid var(--openarp-surface)',
          left: -4,
        }}
      />
      <Handle
        type="target"
        position={Position.Top}
        id="target-top"
        style={{
          width: 8,
          height: 8,
          background: accentColor,
          border: '2px solid var(--openarp-surface)',
          top: -4,
        }}
      />
      <Handle
        type="source"
        position={Position.Right}
        id="source-right"
        style={{
          width: 8,
          height: 8,
          background: accentColor,
          border: '2px solid var(--openarp-surface)',
          right: -4,
        }}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="source-bottom"
        style={{
          width: 8,
          height: 8,
          background: accentColor,
          border: '2px solid var(--openarp-surface)',
          bottom: -4,
        }}
      />

      {/* Domain Card Header */}
      <div
        style={{
          background: 'var(--openarp-surface-secondary)',
          borderBottom: '1px solid var(--openarp-border-subtle)',
          padding: '10px 12px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 6,
              background: `${accentColor}18`,
              border: `1px solid ${accentColor}35`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 15,
            }}
          >
            {data.icon}
          </div>
          <div>
            <div style={{ color: 'var(--openarp-text-primary)', fontWeight: 700, fontSize: 13 }}>
              {data.name}
            </div>
            <div style={{ color: 'var(--openarp-text-tertiary)', fontSize: 10, fontFamily: 'monospace' }}>
              {data.code}
            </div>
          </div>
        </div>

        <Tag
          style={{
            margin: 0,
            fontSize: 9,
            borderRadius: 6,
            padding: '1px 5px',
            background: `${accentColor}15`,
            color: accentColor,
            border: `1px solid ${accentColor}35`,
            fontWeight: 600,
          }}
        >
          {data.category}
        </Tag>
      </div>

      {/* Domain Card Body (Summary Info & Entity Chips ONLY, NO Fields) */}
      <div style={{ padding: '10px 12px' }}>
        <Paragraph
          ellipsis={{ rows: 2 }}
          style={{ color: 'var(--openarp-text-secondary)', fontSize: 11, marginBottom: 8, minHeight: 32, lineHeight: '1.45' }}
        >
          {data.description}
        </Paragraph>

        {/* Entity Tables Chip Pills */}
        <div style={{ marginBottom: 8 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {data.tables.map((t) => (
              <span
                key={t.tableName}
                style={{
                  background: 'var(--openarp-surface-secondary)',
                  border: '1px solid var(--openarp-border-subtle)',
                  borderRadius: 4,
                  padding: '2px 6px',
                  fontSize: 10,
                  color: 'var(--openarp-text-primary)',
                  fontFamily: 'monospace',
                }}
              >
                {t.tableName}
              </span>
            ))}
          </div>
        </div>

        {/* Bottom Meta & Click Hint */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid var(--openarp-border-subtle)',
            paddingTop: 6,
            fontSize: 10,
          }}
        >
          <span style={{ color: 'var(--openarp-text-tertiary)' }}>
            {data.tables.length} Tables · {data.metrics.ruleCount} Rules
          </span>
          <span style={{ color: accentColor, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 2 }}>
            Inspect Details <RightOutlined style={{ fontSize: 8 }} />
          </span>
        </div>
      </div>
    </div>
  );
}

// ─── 9 Standalone Distinct Business Domains ──────────────────────────────────

const BUSINESS_DOMAINS: Record<string, BusinessDomain> = {
  // 1. Customer Domain
  customer: {
    id: 'customer',
    name: 'Customer Domain',
    code: 'domain_customer',
    icon: '👥',
    category: 'CRM',
    accentColor: '#38bdf8',
    description: 'Enterprise customer master data, commercial registration records, credit rating, special credit limits, and commercial account relationship management.',
    boundedContext: 'Customer Master & Relationship Context',
    ownerTeam: 'Customer Data & Commercial Operations',
    metrics: { tableCount: 1, ruleCount: 3, activeActions: 3 },
    relationships: [
      { targetDomainId: 'sales', targetDomainName: 'Sales Domain', relationType: 'Customer Purchasing Intent', description: 'Customer initiates sales contract orders and fulfillment schedules as the trading entity' },
      { targetDomainId: 'risk', targetDomainName: 'Risk Domain', relationType: 'Credit Evaluation & Interception', description: 'Periodically verify customer financial risk and historical overdue cycles, dynamically assessing credit rating' },
    ],
    tables: [
      {
        tableName: 'customers',
        displayName: 'Customer Master',
        description: 'Enterprise commercial customer profile recording business registration codes, unified credit limits, fulfillment rating history, and gross margin floors.',
        recordCount: 42,
        fields: [
          { name: 'id', type: 'UUID', isPk: true, desc: 'Unique customer primary key' },
          { name: 'code', type: 'VARCHAR(64)', desc: 'Customer code (CUST-00X)' },
          { name: 'name', type: 'VARCHAR(255)', desc: 'Full registered corporate name' },
          { name: 'contact_person', type: 'VARCHAR(64)', desc: 'Designated commercial contact person' },
          { name: 'phone', type: 'VARCHAR(32)', desc: 'Contact telephone number' },
          { name: 'credit_limit', type: 'DECIMAL(14,2)', desc: 'Active approved credit limit ($)' },
          { name: 'margin_rate', type: 'DECIMAL(5,4)', desc: 'Contract minimum gross margin line' },
          { name: 'rating', type: 'VARCHAR(10)', desc: 'Corporate credit rating (AAA/AA/A)' },
          { name: 'status', type: 'VARCHAR(20)', desc: 'Account risk status (active/warning/frozen)' },
        ],
        businessRules: [
          'RULE_CRM_01: Single special credit authorization exceeding $4,000,000 requires CFO approval',
          'RULE_CRM_02: Customers with gross margin below 15% have credit limit capped at 4M',
          'RULE_CRM_03: Customers downgraded to rating C automatically freeze new order placement',
        ],
        actionContracts: [
          'grant_credit (Credit review & limit allocation workflow)',
          'analyze_customer_margin (Customer margin penetration & fulfillment simulation)',
          'freeze_customer_account (Customer account risk freeze)',
        ],
        sampleData: [
          { id: 'c-101', code: 'CUST-001', name: 'Blue Ocean Industrial Co., Ltd.', contact_person: 'Jianjun Zhang', phone: '+1-555-011-8899', credit_limit: 5000000, margin_rate: 0.245, rating: 'AAA', status: 'active' },
          { id: 'c-102', code: 'CUST-002', name: 'Grand Technology Corp.', contact_person: 'Yating Li', phone: '+1-555-112-3344', credit_limit: 4000000, margin_rate: 0.182, rating: 'AA', status: 'active' },
          { id: 'c-103', code: 'CUST-003', name: 'Huatai Manufacturing Group', contact_person: 'Zhiguo Wang', phone: '+1-555-778-9900', credit_limit: 1500000, margin_rate: 0.141, rating: 'B', status: 'warning' },
          { id: 'c-104', code: 'CUST-004', name: 'Sino-German Precision Machinery', contact_person: 'Ming Liu', phone: '+1-555-554-2211', credit_limit: 3000000, margin_rate: 0.218, rating: 'A', status: 'active' },
        ],
      },
    ],
  },

  // 2. Sales Domain
  sales: {
    id: 'sales',
    name: 'Sales Domain',
    code: 'domain_sales',
    icon: '💼',
    category: 'SALES',
    accentColor: '#0284c7',
    description: 'Sales intent capture, bulk commodity contract execution, line-item BOM breakdown, delivery scheduling, and ex-ante margin calculation.',
    boundedContext: 'Sales Order & Commercial Contracting Context',
    ownerTeam: 'Commodity Trading & Commercial Execution',
    metrics: { tableCount: 2, ruleCount: 3, activeActions: 3 },
    relationships: [
      { targetDomainId: 'material', targetDomainName: 'Material Domain', relationType: 'Spec & BOM Matching', description: 'Order line items validate raw material specification standards and unit price benchmarks' },
      { targetDomainId: 'inventory', targetDomainName: 'Inventory Domain', relationType: 'Physical Stock Allocation', description: 'Upon order confirmation, automatically reserve spot tonnage and schedule delivery plans' },
      { targetDomainId: 'finance', targetDomainName: 'Finance Domain', relationType: 'Receivables Booking', description: 'Dispatch billing requests and accounts receivable line items to finance domain upon order signing' },
      { targetDomainId: 'audit', targetDomainName: 'Audit Domain', relationType: 'Order Blockchain Notarization', description: 'Transaction signing hash, contract deliverables, and approval trails committed to irreversible audit rail' },
    ],
    tables: [
      {
        tableName: 'sales_orders',
        displayName: 'Sales Orders',
        description: 'Customer purchasing contracts recording order amount, fulfillment lifecycle stage, and credit utilization.',
        recordCount: 158,
        fields: [
          { name: 'id', type: 'UUID', isPk: true, desc: 'Sales order primary key' },
          { name: 'order_no', type: 'VARCHAR(64)', desc: 'Business serial number (SO-...)' },
          { name: 'customer_id', type: 'UUID', isFk: true, fkTarget: 'customers.id', desc: 'Associated customer ID' },
          { name: 'customer_name', type: 'VARCHAR(255)', desc: 'Customer company name' },
          { name: 'material_name', type: 'VARCHAR(255)', desc: 'Material specification' },
          { name: 'quantity', type: 'DECIMAL(12,2)', desc: 'Order quantity (tons)' },
          { name: 'unit_price', type: 'DECIMAL(12,2)', desc: 'Agreed unit price ($/ton)' },
          { name: 'total_amount', type: 'DECIMAL(14,2)', desc: 'Order total amount (tax incl.)' },
          { name: 'margin_rate', type: 'DECIMAL(5,4)', desc: 'Pre-calculated gross margin' },
          { name: 'delivery_date', type: 'VARCHAR(64)', desc: 'Agreed delivery date' },
          { name: 'status', type: 'VARCHAR(20)', desc: 'Fulfillment stage (draft/approved/delivered)' },
          { name: 'tx_hash', type: 'VARCHAR(66)', desc: 'Irreversible notarization hash' },
        ],
        businessRules: [
          'RULE_SO_01: Single order amount must not exceed customer current available credit limit',
          'RULE_SO_02: Physical quality inspection cert and weighbridge ticket required before dispatch',
        ],
        actionContracts: [
          'create_sales_order (Natural language order creation and credit hold)',
          'approve_sales_order (Final approval, signing, and audit commitment)',
        ],
        sampleData: [
          { id: 'so-1', order_no: 'SO-202610-8812', customer_name: 'Grand Technology Corp.', material_name: 'Grade 1 Cathode Copper (Cu-ETP 99.99%)', quantity: 20, unit_price: 48000, total_amount: 960000, margin_rate: 0.182, delivery_date: '2026-10-23', status: 'approved', tx_hash: '0x8f2a...98e4' },
          { id: 'so-2', order_no: 'SO-202610-8799', customer_name: 'Blue Ocean Industrial Co., Ltd.', material_name: 'Cold-Rolled Stainless Coil (304L / 2.0mm)', quantity: 35, unit_price: 16500, total_amount: 577500, margin_rate: 0.245, delivery_date: '2026-10-28', status: 'delivered', tx_hash: '0x3c11...22bb' },
        ],
      },
      {
        tableName: 'order_items',
        displayName: 'Order Line Items',
        description: 'Sales contract line items breakdown, linking order headers with production BOM materials.',
        recordCount: 380,
        fields: [
          { name: 'id', type: 'UUID', isPk: true },
          { name: 'order_id', type: 'UUID', isFk: true, fkTarget: 'sales_orders.id' },
          { name: 'material_code', type: 'VARCHAR(64)', desc: 'Material code' },
          { name: 'material_name', type: 'VARCHAR(255)' },
          { name: 'quantity', type: 'DECIMAL(12,2)' },
          { name: 'unit_price', type: 'DECIMAL(12,2)' },
          { name: 'tax_rate', type: 'DECIMAL(4,2)', desc: 'Applicable tax rate (0.13)' },
        ],
        businessRules: ['RULE_ITEM_01: Line item unit price cannot fall below BOM cost threshold'],
        actionContracts: ['recalculate_order_items (Recalculate margin based on market raw prices)'],
        sampleData: [
          { id: 'oi-1', order_id: 'so-1', material_code: 'COPPER_GRADE_A', material_name: 'Grade 1 Cathode Copper (Cu-ETP)', quantity: 20, unit_price: 48000, tax_rate: 0.13 },
          { id: 'oi-2', order_id: 'so-2', material_code: 'STEEL_304L', material_name: 'Cold-Rolled Stainless Coil (304L)', quantity: 35, unit_price: 16500, tax_rate: 0.13 },
        ],
      },
    ],
  },

  // 3. Material Domain
  material: {
    id: 'material',
    name: 'Material Domain',
    code: 'domain_material',
    icon: '🧬',
    category: 'MATERIAL',
    accentColor: '#10b981',
    description: 'Bulk raw material codes, standard specification definitions, production BOM bill of materials, and industry cost benchmarks.',
    boundedContext: 'Material Specification & Product BOM Context',
    ownerTeam: 'Engineering Technology & Material Standards',
    metrics: { tableCount: 1, ruleCount: 2, activeActions: 2 },
    relationships: [
      { targetDomainId: 'inventory', targetDomainName: 'Inventory Domain', relationType: 'Spec & Bin Mapping', description: 'Define quality inspection criteria and packaging specifications for inbound materials' },
      { targetDomainId: 'procurement', targetDomainName: 'Procurement Domain', relationType: 'Sourcing Material Specs', description: 'Provide precise chemical composition standards for supplier bidding' },
    ],
    tables: [
      {
        tableName: 'materials',
        displayName: 'Materials Master',
        description: 'Bulk raw material specifications, grades, categories, and baseline BOM minimum costs.',
        recordCount: 86,
        fields: [
          { name: 'id', type: 'UUID', isPk: true },
          { name: 'code', type: 'VARCHAR(64)', desc: 'Unique material code (COPPER_GRADE_A)' },
          { name: 'name', type: 'VARCHAR(255)', desc: 'Material name & specification' },
          { name: 'category', type: 'VARCHAR(64)', desc: 'Commodity category (Non-ferrous / Steel / Polymer)' },
          { name: 'purity_grade', type: 'VARCHAR(32)', desc: 'Purity grade (99.99%)' },
          { name: 'unit', type: 'VARCHAR(20)', desc: 'Unit of measure (ton/pc)' },
          { name: 'baseline_cost', type: 'DECIMAL(12,2)', desc: 'BOM minimum baseline cost ($/ton)' },
        ],
        businessRules: [
          'RULE_MAT_01: New material part numbers must comply with unified corporate coding and ISO standards',
        ],
        actionContracts: [
          'lookup_material_spec (Retrieve technical parameters and chemical composition)',
        ],
        sampleData: [
          { id: 'm-1', code: 'COPPER_GRADE_A', name: 'Grade 1 Cathode Copper (Cu-ETP 99.99%)', category: 'Non-ferrous Metals', purity_grade: '99.99%', unit: 'Ton', baseline_cost: 45000 },
          { id: 'm-2', code: 'STEEL_304L', name: 'Cold-Rolled Stainless Coil (304L / 2.0mm)', category: 'Specialty Steel', purity_grade: '304L', unit: 'Ton', baseline_cost: 14500 },
          { id: 'm-3', code: 'ALU_7075', name: 'Aviation Grade Aluminum Rod (7075-T6)', category: 'Specialty Alloys', purity_grade: '7075-T6', unit: 'Ton', baseline_cost: 32000 },
        ],
      },
    ],
  },

  // 4. Inventory Domain
  inventory: {
    id: 'inventory',
    name: 'Inventory Domain',
    code: 'domain_inventory',
    icon: '📦',
    category: 'INVENTORY',
    accentColor: '#059669',
    description: 'Physical warehouse bin stock inventory management, safety stock threshold sentinel alerts, and RFID inbound/outbound flow verification.',
    boundedContext: 'Physical Warehousing & Stock Balance Context',
    ownerTeam: 'Warehousing Logistics & Supply Continuity',
    metrics: { tableCount: 2, ruleCount: 2, activeActions: 2 },
    relationships: [
      { targetDomainId: 'procurement', targetDomainName: 'Procurement Domain', relationType: 'Trigger Replenishment Sourcing', description: 'Automatically triggers price comparison and replenishment tickets when stock falls below safety threshold' },
      { targetDomainId: 'audit', targetDomainName: 'Audit Domain', relationType: 'Weighbridge Ledger Commitment', description: 'Real-time ledger recording of weighbridge gross weight and warehouse operator RFID scan proofs' },
    ],
    tables: [
      {
        tableName: 'warehouse_stocks',
        displayName: 'Warehouse Stocks',
        description: 'Records physical tonnages across bin locations, safety alert lines, and incoming in-transit quantities.',
        recordCount: 86,
        fields: [
          { name: 'id', type: 'UUID', isPk: true },
          { name: 'material_code', type: 'VARCHAR(64)', isFk: true, fkTarget: 'materials.code' },
          { name: 'material_name', type: 'VARCHAR(255)' },
          { name: 'warehouse_name', type: 'VARCHAR(128)', desc: 'Warehouse / Zone' },
          { name: 'stock_qty', type: 'DECIMAL(12,2)', desc: 'Available physical spot tonnage' },
          { name: 'safety_stock', type: 'DECIMAL(12,2)', desc: 'Safety inventory alert threshold' },
          { name: 'unit', type: 'VARCHAR(20)' },
          { name: 'last_counted_at', type: 'VARCHAR(32)', desc: 'Last cycle count date' },
        ],
        businessRules: [
          'RULE_INV_01: Automatically trigger replenishment sentinel when physical stock drops below safety line',
          'RULE_INV_02: Spot transfer must verify bin load capacity and moisture protection grade',
        ],
        actionContracts: [
          'adjust_inventory (Physical inventory stock transfer)',
          'simulate_material_shortage (Simulate 14-day supply disruption risk)',
        ],
        sampleData: [
          { id: 'ws-1', material_code: 'COPPER_GRADE_A', material_name: 'Grade 1 Cathode Copper (Cu-ETP)', warehouse_name: 'Kunshan Automated Special Metals Bin #1', stock_qty: 142.5, safety_stock: 50.0, unit: 'Ton', last_counted_at: '2026-10-14' },
          { id: 'ws-2', material_code: 'STEEL_304L', material_name: 'Cold-Rolled Stainless Coil (304L)', warehouse_name: 'Ningbo Beilun Bonded Warehouse #1', stock_qty: 210.0, safety_stock: 80.0, unit: 'Ton', last_counted_at: '2026-10-13' },
          { id: 'ws-3', material_code: 'ALU_7075', material_name: 'Aviation Grade Aluminum Rod (7075-T6)', warehouse_name: 'Kunshan Bulk Yard #2', stock_qty: 38.0, safety_stock: 30.0, unit: 'Ton', last_counted_at: '2026-10-14' },
        ],
      },
      {
        tableName: 'stock_movements',
        displayName: 'Stock Movements',
        description: 'Audit log of inbound receiving, sales dispatch, shop floor requisitions, and inventory cycle counts.',
        recordCount: 920,
        fields: [
          { name: 'id', type: 'UUID', isPk: true },
          { name: 'movement_no', type: 'VARCHAR(64)', desc: 'Movement serial number' },
          { name: 'material_name', type: 'VARCHAR(255)' },
          { name: 'type', type: 'VARCHAR(20)', desc: 'Outbound / Inbound / Transfer' },
          { name: 'quantity', type: 'DECIMAL(12,2)' },
          { name: 'operator', type: 'VARCHAR(64)' },
          { name: 'created_at', type: 'TIMESTAMP' },
        ],
        businessRules: ['RULE_MV_01: Any outbound movement unlinked to an order is blocked by anti-fraud filter'],
        actionContracts: ['verify_stock_movement (Validate compliance of movement documentation)'],
        sampleData: [
          { id: 'sm-1', movement_no: 'MV-202610-091', material_name: 'Grade 1 Cathode Copper (Cu-ETP)', type: 'Outbound (Sales)', quantity: 20.0, operator: 'Operator - Feng Li', created_at: '2026-10-14 16:50' },
          { id: 'sm-2', movement_no: 'MV-202610-088', material_name: 'Cold-Rolled Stainless Coil (304L)', type: 'Inbound (Procurement)', quantity: 60.0, operator: 'Inspector - Hai Chen', created_at: '2026-10-13 11:20' },
        ],
      },
    ],
  },

  // 5. Supplier Domain
  supplier: {
    id: 'supplier',
    name: 'Supplier Domain',
    code: 'domain_supplier',
    icon: '🏭',
    category: 'SUPPLIER',
    accentColor: '#f59e0b',
    description: 'Qualified supplier and logistics carrier directory, real-time spot benchmark prices, average lead times, and historical fulfillment ratings.',
    boundedContext: 'Supplier Profile & Qualification Context',
    ownerTeam: 'Supplier Relations & Strategic Sourcing',
    metrics: { tableCount: 1, ruleCount: 2, activeActions: 2 },
    relationships: [
      { targetDomainId: 'procurement', targetDomainName: 'Procurement Domain', relationType: 'Provide Quotes & Pricing', description: 'Provides multi-vendor real-time quotes to procurement domain for Pareto-optimal sourcing selection' },
    ],
    tables: [
      {
        tableName: 'suppliers',
        displayName: 'Suppliers Master',
        description: 'Certified vendor registry recording corporate credentials, spot quotation rates, average logistics lead times, and fulfillment history.',
        recordCount: 36,
        fields: [
          { name: 'id', type: 'UUID', isPk: true },
          { name: 'supplier_code', type: 'VARCHAR(64)' },
          { name: 'name', type: 'VARCHAR(255)', desc: 'Supplier registered company name' },
          { name: 'primary_material', type: 'VARCHAR(128)', desc: 'Primary supply category' },
          { name: 'lead_time_days', type: 'INT', desc: 'Average delivery lead time (days)' },
          { name: 'fulfillment_rate', type: 'DECIMAL(5,4)', desc: 'Historical fulfillment compliance rate' },
          { name: 'rating', type: 'VARCHAR(10)', desc: 'Credit star rating (A+/A/B)' },
          { name: 'payment_terms', type: 'VARCHAR(64)', desc: 'Agreed settlement cycle' },
        ],
        businessRules: [
          'RULE_SUP_01: Suppliers with fulfillment rate below 85% are restricted from futures lock bidding',
        ],
        actionContracts: [
          'evaluate_supplier_risk (Simulate delivery delay and default risks)',
        ],
        sampleData: [
          { id: 'sup-1', supplier_code: 'SUP-001', name: 'Jiangxi Copper Corporation Ltd.', primary_material: 'High Purity Electrolytic Copper (Cu-ETP)', lead_time_days: 3, fulfillment_rate: 0.985, rating: 'A+', payment_terms: 'Cash on Delivery / LC' },
          { id: 'sup-2', supplier_code: 'SUP-002', name: 'Baowu Special Alloys Co., Ltd.', primary_material: 'Cold-Rolled Stainless Coil / Special Steel', lead_time_days: 2, fulfillment_rate: 0.962, rating: 'A', payment_terms: 'Net 30 Days' },
          { id: 'sup-3', supplier_code: 'SUP-003', name: 'Tongling Nonferrous Metals Group', primary_material: 'Electrolytic Copper Cathode Sheets', lead_time_days: 7, fulfillment_rate: 0.912, rating: 'B+', payment_terms: '30% Advance Deposit' },
        ],
      },
    ],
  },

  // 6. Procurement Domain
  procurement: {
    id: 'procurement',
    name: 'Procurement Domain',
    code: 'domain_procurement',
    icon: '🚚',
    category: 'PROCUREMENT',
    accentColor: '#d97706',
    description: 'Bulk spot purchase contracts, futures hedging price locks, price comparison tickets, and port arrival tracking.',
    boundedContext: 'Procurement Contracts & Sourcing Context',
    ownerTeam: 'Bulk Procurement & Hedging Operations',
    metrics: { tableCount: 1, ruleCount: 2, activeActions: 2 },
    relationships: [
      { targetDomainId: 'finance', targetDomainName: 'Finance Domain', relationType: 'Procurement Payables Booking', description: 'Generates purchase billing documents and reconciles corporate vendor invoices and advances' },
      { targetDomainId: 'audit', targetDomainName: 'Audit Domain', relationType: 'Price-Lock Contract Notarization', description: 'Real-time ledger recording of bulk forward hedging contracts and supplier agreements' },
    ],
    tables: [
      {
        tableName: 'purchase_orders',
        displayName: 'Purchase Orders & Price Locks',
        description: 'Procurement order records capturing sourced vendors, material tonnages, locked unit pricing, and hedge ratios.',
        recordCount: 74,
        fields: [
          { name: 'id', type: 'UUID', isPk: true },
          { name: 'order_no', type: 'VARCHAR(64)', desc: 'Purchase order number (PO-...)' },
          { name: 'supplier_name', type: 'VARCHAR(255)' },
          { name: 'item_name', type: 'VARCHAR(255)' },
          { name: 'quantity', type: 'DECIMAL(12,2)', desc: 'Procurement tonnage' },
          { name: 'unit_price', type: 'DECIMAL(12,2)', desc: 'Locked unit price ($/ton)' },
          { name: 'total_amount', type: 'DECIMAL(14,2)', desc: 'Total purchase amount' },
          { name: 'status', type: 'VARCHAR(20)', desc: 'draft/approved/delivered' },
          { name: 'created_at', type: 'TIMESTAMP' },
        ],
        businessRules: [
          'RULE_PO_01: Purchase orders exceeding $1,000,000 require Pareto multi-vendor price validation',
        ],
        actionContracts: [
          'execute_hedging_purchase (Execute spot/futures forward lock procurement)',
        ],
        sampleData: [
          { id: 'po-1', order_no: 'PO-202610-001', supplier_name: 'Baowu Special Alloys', item_name: 'Specialty Alloy Wear-Resistant Liner', quantity: 15, unit_price: 28000, total_amount: 420000, status: 'approved', created_at: '2026-10-14 14:20' },
          { id: 'po-2', order_no: 'PO-202610-002', supplier_name: 'Jiangxi Copper Corp', item_name: 'Electrolytic Copper (Cu-ETP)', quantity: 50, unit_price: 60000, total_amount: 3000000, status: 'approved', created_at: '2026-10-12 09:30' },
        ],
      },
    ],
  },

  // 7. Finance Domain
  finance: {
    id: 'finance',
    name: 'Finance Domain',
    code: 'domain_finance',
    icon: '💳',
    category: 'FINANCE',
    accentColor: '#ec4899',
    description: 'Invoice issuance & write-off, sales receivables aging & collections, procurement payables settlement, and automated overdue notice dispatch.',
    boundedContext: 'Financial Accounts, Receivables & Settlement Context',
    ownerTeam: 'General Ledger & Settlement Department',
    metrics: { tableCount: 1, ruleCount: 2, activeActions: 2 },
    relationships: [
      { targetDomainId: 'audit', targetDomainName: 'Audit Domain', relationType: 'Settlement Reconciliation Ledger', description: 'Invoice clearances, corporate payments, and legal overdue notices written into ACID audit rail' },
    ],
    tables: [
      {
        tableName: 'receivables',
        displayName: 'Receivables',
        description: 'Sales invoices and payment aging ledger, continuously monitoring overdue days and triggering legal notification workflows.',
        recordCount: 65,
        fields: [
          { name: 'id', type: 'UUID', isPk: true },
          { name: 'invoice_no', type: 'VARCHAR(64)', desc: 'Invoice number (INV-...)' },
          { name: 'customer_name', type: 'VARCHAR(255)' },
          { name: 'amount', type: 'DECIMAL(14,2)', desc: 'Receivable book amount' },
          { name: 'due_date', type: 'VARCHAR(32)', desc: 'Agreed due date' },
          { name: 'overdue_days', type: 'INT', desc: 'Overdue elapsed days' },
          { name: 'status', type: 'VARCHAR(20)', desc: 'unpaid / paid / overdue' },
        ],
        businessRules: [
          'RULE_FIN_01: Customers overdue by more than 15 days are restricted to cash-before-delivery only',
          'RULE_FIN_02: Customers overdue by more than 30 days trigger formal legal collection notices',
        ],
        actionContracts: [
          'reconcile_finance (Reconcile bank statements and write off ledger entries)',
          'generate_overdue_notice (Draft commercial overdue notification letters)',
        ],
        sampleData: [
          { id: 'inv-1', invoice_no: 'INV-2026-0891', customer_name: 'Grand Technology Corp.', amount: 2850000, due_date: '2026-10-25', overdue_days: 0, status: 'unpaid' },
          { id: 'inv-2', invoice_no: 'INV-2026-0892', customer_name: 'Blue Ocean Industrial Co., Ltd.', amount: 1420000, due_date: '2026-11-10', overdue_days: 0, status: 'unpaid' },
          { id: 'inv-3', invoice_no: 'INV-2026-0750', customer_name: 'Huatai Manufacturing Group', amount: 960000, due_date: '2026-09-15', overdue_days: 29, status: 'overdue' },
        ],
      },
    ],
  },

  // 8. Risk Domain
  risk: {
    id: 'risk',
    name: 'Risk Domain',
    code: 'domain_risk',
    icon: '🛡️',
    category: 'RISK',
    accentColor: '#6366f1',
    description: 'Customer credit scoring model, gross margin safety threshold policy engine, and ex-ante execution safeguards.',
    boundedContext: 'Risk Governance & Deterministic Rails Context',
    ownerTeam: 'Risk Compliance & Legal Affairs Committee',
    metrics: { tableCount: 1, ruleCount: 2, activeActions: 2 },
    relationships: [
      { targetDomainId: 'customer', targetDomainName: 'Customer Domain', relationType: 'Account Risk Freeze', description: 'Hard freeze on ordering eligibility upon deteriorating credit rating or active litigation risk' },
      { targetDomainId: 'audit', targetDomainName: 'Audit Domain', relationType: 'Risk Interception Audit Trail', description: 'Special approvals and risk override decisions committed to irreversible audit rail' },
    ],
    tables: [
      {
        tableName: 'credit_assessments',
        displayName: 'Credit Audits',
        description: 'Risk engine comprehensive scorecard covering customer repayment history, litigation risks, and unsettled in-transit funds.',
        recordCount: 42,
        fields: [
          { name: 'id', type: 'UUID', isPk: true },
          { name: 'customer_name', type: 'VARCHAR(255)' },
          { name: 'total_credit', type: 'DECIMAL(14,2)', desc: 'Approved total credit' },
          { name: 'used_credit', type: 'DECIMAL(14,2)', desc: 'Utilized credit' },
          { name: 'available_credit', type: 'DECIMAL(14,2)', desc: 'Available credit balance' },
          { name: 'risk_level', type: 'VARCHAR(10)', desc: 'Risk rating (LOW/MID/HIGH)' },
          { name: 'last_assessed', type: 'VARCHAR(32)' },
        ],
        businessRules: [
          'RULE_RC_01: Any release exceeding special credit limits requires dual authorization by Chief Risk Officer',
        ],
        actionContracts: [
          'check_credit (Penetrate real-time customer credit limit status)',
        ],
        sampleData: [
          { id: 'ca-1', customer_name: 'Grand Technology Corp.', total_credit: 4000000, used_credit: 2850000, available_credit: 1150000, risk_level: 'LOW', last_assessed: '2026-10-14 10:00' },
          { id: 'ca-2', customer_name: 'Blue Ocean Industrial Co., Ltd.', total_credit: 5000000, used_credit: 1420000, available_credit: 3580000, risk_level: 'LOW', last_assessed: '2026-10-13 14:15' },
          { id: 'ca-3', customer_name: 'Huatai Manufacturing Group', total_credit: 1500000, used_credit: 960000, available_credit: 540000, risk_level: 'HIGH', last_assessed: '2026-10-14 09:30' },
        ],
      },
    ],
  },

  // 9. Audit Domain
  audit: {
    id: 'audit',
    name: 'Audit Domain',
    code: 'domain_audit',
    icon: '⛓️',
    category: 'AUDIT',
    accentColor: '#a855f7',
    description: 'Irreversible proof-of-authority rail, ACID deterministic execution logs, and full-spectrum tamper-proof hash auditing for system mutations.',
    boundedContext: 'Immutable Ledger & ACID Audit Rails Context',
    ownerTeam: 'Security & Technical Architecture Core',
    metrics: { tableCount: 1, ruleCount: 1, activeActions: 1 },
    relationships: [],
    tables: [
      {
        tableName: 'audit_logs',
        displayName: 'Audit Rails',
        description: 'Append-only irreversible security ledger tracking actors, business targets, and cryptographic hashes.',
        recordCount: 1240,
        fields: [
          { name: 'id', type: 'UUID', isPk: true },
          { name: 'tx_hash', type: 'VARCHAR(66)', desc: 'Cryptographic tamper-evident hash (0x...)' },
          { name: 'action_key', type: 'VARCHAR(128)', desc: 'Triggered business action contract' },
          { name: 'actor', type: 'VARCHAR(64)', desc: 'Executing actor / operator' },
          { name: 'target_entity', type: 'VARCHAR(128)', desc: 'Target entity and serial number' },
          { name: 'status', type: 'VARCHAR(20)', desc: 'COMMITTED / REJECTED' },
          { name: 'created_at', type: 'TIMESTAMP', desc: 'Ledger entry timestamp' },
        ],
        businessRules: [
          'RULE_AUD_01: Audit log is strictly append-only; no role holds UPDATE or DELETE permissions',
        ],
        actionContracts: [
          'query_audit_trail (Multi-dimensional compliance trail inspection)',
        ],
        sampleData: [
          { id: 'a-1', tx_hash: '0x8f2a6b4c102a...98e4', action_key: 'create_sales_order', actor: 'Sales Rep - Hong Zhang', target_entity: 'sales_orders (SO-202610-8812)', status: 'COMMITTED', created_at: '2026-10-14 16:30' },
          { id: 'a-2', tx_hash: '0x3c117d9e018a...22bb', action_key: 'create_sales_order', actor: 'Sales Rep - Ming Chen', target_entity: 'sales_orders (SO-202610-8799)', status: 'COMMITTED', created_at: '2026-10-13 14:15' },
          { id: 'a-3', tx_hash: '0x7b22a019ef88...33ee', action_key: 'execute_hedging_purchase', actor: 'Procurement Director - Feng Liu', target_entity: 'purchase_orders (PO-202610-002)', status: 'COMMITTED', created_at: '2026-10-12 09:30' },
        ],
      },
    ],
  },
};

// ─── DualGraphMeshPage (Business Domains & Relationships) ────────────────────

export function DualGraphMeshPage() {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const edgeBgFill = isDark ? '#19191c' : '#ffffff';

  // Active selected domain key (default to 'customer')
  const [selectedDomainKey, setSelectedDomainKey] = useState<string>('customer');

  // Active selected table inside the domain
  const [selectedTableName, setSelectedTableName] = useState<string>('customers');

  // Active detail view mode: 'schema' (Fields & Rules) | 'data' (Live Table Records)
  const [viewMode, setViewMode] = useState<'schema' | 'data'>('schema');

  // Search keyword for table data
  const [dataSearchText, setDataSearchText] = useState<string>('');

  const nodeTypes = useMemo(() => ({ domainNode: BusinessDomainNode }), []);

  // React Flow Nodes: 9 Distinct Business Domain Nodes in a 3x3 Grid
  const initialNodes: Node[] = useMemo(
    () => [
      // Row 1: Commercial Flow (Customer -> Sales -> Finance)
      {
        id: 'customer',
        type: 'domainNode',
        position: { x: 30, y: 30 },
        data: { ...BUSINESS_DOMAINS.customer, isSelected: selectedDomainKey === 'customer' },
      },
      {
        id: 'sales',
        type: 'domainNode',
        position: { x: 380, y: 30 },
        data: { ...BUSINESS_DOMAINS.sales, isSelected: selectedDomainKey === 'sales' },
      },
      {
        id: 'finance',
        type: 'domainNode',
        position: { x: 730, y: 30 },
        data: { ...BUSINESS_DOMAINS.finance, isSelected: selectedDomainKey === 'finance' },
      },

      // Row 2: Goods & Physical Flow (Material -> Inventory -> Procurement)
      {
        id: 'material',
        type: 'domainNode',
        position: { x: 30, y: 280 },
        data: { ...BUSINESS_DOMAINS.material, isSelected: selectedDomainKey === 'material' },
      },
      {
        id: 'inventory',
        type: 'domainNode',
        position: { x: 380, y: 280 },
        data: { ...BUSINESS_DOMAINS.inventory, isSelected: selectedDomainKey === 'inventory' },
      },
      {
        id: 'procurement',
        type: 'domainNode',
        position: { x: 730, y: 280 },
        data: { ...BUSINESS_DOMAINS.procurement, isSelected: selectedDomainKey === 'procurement' },
      },

      // Row 3: Supply, Governance & Trust (Supplier -> Risk -> Audit)
      {
        id: 'supplier',
        type: 'domainNode',
        position: { x: 30, y: 530 },
        data: { ...BUSINESS_DOMAINS.supplier, isSelected: selectedDomainKey === 'supplier' },
      },
      {
        id: 'risk',
        type: 'domainNode',
        position: { x: 380, y: 530 },
        data: { ...BUSINESS_DOMAINS.risk, isSelected: selectedDomainKey === 'risk' },
      },
      {
        id: 'audit',
        type: 'domainNode',
        position: { x: 730, y: 530 },
        data: { ...BUSINESS_DOMAINS.audit, isSelected: selectedDomainKey === 'audit' },
      },
    ],
    [selectedDomainKey],
  );

  // React Flow Edges: Representing relationships between the 9 distinct Business Domains
  const initialEdges: Edge[] = useMemo(
    () => [
      // 1. Customer -> Sales (Purchase Intent Dispatch)
      {
        id: 'e-customer-sales',
        source: 'customer',
        sourceHandle: 'source-right',
        target: 'sales',
        targetHandle: 'target-left',
        animated: true,
        label: 'Trading Counterparty',
        labelStyle: { fill: '#0284c7', fontSize: 10, fontWeight: 700 },
        labelBgStyle: { fill: edgeBgFill, fillOpacity: 0.95 },
        style: { stroke: '#0284c7', strokeWidth: 2, filter: 'drop-shadow(0 0 6px rgba(2,132,199,0.3))' },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#0284c7' },
      },
      // 2. Customer -> Risk (Credit Penetration Audit)
      {
        id: 'e-customer-risk',
        source: 'customer',
        sourceHandle: 'source-bottom',
        target: 'risk',
        targetHandle: 'target-top',
        animated: true,
        label: 'Credit Rating & Limit',
        labelStyle: { fill: '#6366f1', fontSize: 10, fontWeight: 700 },
        labelBgStyle: { fill: edgeBgFill, fillOpacity: 0.95 },
        style: { stroke: '#6366f1', strokeWidth: 1.8, strokeDasharray: '4 4' },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' },
      },
      // 3. Sales -> Material (BOM Specification Match)
      {
        id: 'e-sales-material',
        source: 'sales',
        sourceHandle: 'source-bottom',
        target: 'material',
        targetHandle: 'target-top',
        animated: true,
        label: 'BOM Spec Match',
        labelStyle: { fill: '#10b981', fontSize: 10, fontWeight: 700 },
        labelBgStyle: { fill: edgeBgFill, fillOpacity: 0.95 },
        style: { stroke: '#10b981', strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#10b981' },
      },
      // 4. Sales -> Inventory (Physical Stock Hold)
      {
        id: 'e-sales-inventory',
        source: 'sales',
        sourceHandle: 'source-bottom',
        target: 'inventory',
        targetHandle: 'target-top',
        animated: true,
        label: 'Spot Stock Allocation',
        labelStyle: { fill: '#059669', fontSize: 10, fontWeight: 700 },
        labelBgStyle: { fill: edgeBgFill, fillOpacity: 0.95 },
        style: { stroke: '#059669', strokeWidth: 2 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#059669' },
      },
      // 5. Sales -> Finance (Sales Receivables Booking)
      {
        id: 'e-sales-finance',
        source: 'sales',
        sourceHandle: 'source-right',
        target: 'finance',
        targetHandle: 'target-left',
        animated: true,
        label: 'Receivables Booking',
        labelStyle: { fill: '#ec4899', fontSize: 10, fontWeight: 700 },
        labelBgStyle: { fill: edgeBgFill, fillOpacity: 0.95 },
        style: { stroke: '#ec4899', strokeWidth: 2 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#ec4899' },
      },
      // 6. Material -> Inventory (Material Inbound Specs)
      {
        id: 'e-material-inventory',
        source: 'material',
        sourceHandle: 'source-right',
        target: 'inventory',
        targetHandle: 'target-left',
        animated: true,
        label: 'Inbound Specs',
        labelStyle: { fill: '#10b981', fontSize: 10, fontWeight: 700 },
        labelBgStyle: { fill: edgeBgFill, fillOpacity: 0.95 },
        style: { stroke: '#10b981', strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#10b981' },
      },
      // 7. Inventory -> Procurement (Safety Stock Replenishment)
      {
        id: 'e-inventory-procurement',
        source: 'inventory',
        sourceHandle: 'source-right',
        target: 'procurement',
        targetHandle: 'target-left',
        animated: true,
        label: 'Safety Stock Replenishment',
        labelStyle: { fill: '#d97706', fontSize: 10, fontWeight: 700 },
        labelBgStyle: { fill: edgeBgFill, fillOpacity: 0.95 },
        style: { stroke: '#d97706', strokeWidth: 2, filter: 'drop-shadow(0 0 6px rgba(217,119,6,0.3))' },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#d97706' },
      },
      // 8. Supplier -> Procurement (Supplier Price Benchmarking)
      {
        id: 'e-supplier-procurement',
        source: 'supplier',
        sourceHandle: 'source-top',
        target: 'procurement',
        targetHandle: 'target-bottom',
        animated: true,
        label: 'Spot Quotation Sourcing',
        labelStyle: { fill: '#d97706', fontSize: 10, fontWeight: 700 },
        labelBgStyle: { fill: edgeBgFill, fillOpacity: 0.95 },
        style: { stroke: '#d97706', strokeWidth: 2 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#d97706' },
      },
      // 9. Procurement -> Finance (Purchase Payables Settlement)
      {
        id: 'e-procurement-finance',
        source: 'procurement',
        sourceHandle: 'source-top',
        target: 'finance',
        targetHandle: 'target-bottom',
        animated: true,
        label: 'Payables Settlement',
        labelStyle: { fill: '#ec4899', fontSize: 10, fontWeight: 700 },
        labelBgStyle: { fill: edgeBgFill, fillOpacity: 0.95 },
        style: { stroke: '#ec4899', strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#ec4899' },
      },
      // 10. Risk -> Audit (Risk Interception & Override Trail)
      {
        id: 'e-risk-audit',
        source: 'risk',
        sourceHandle: 'source-right',
        target: 'audit',
        targetHandle: 'target-left',
        animated: true,
        label: 'Compliance Notarization',
        labelStyle: { fill: '#a855f7', fontSize: 10, fontWeight: 700 },
        labelBgStyle: { fill: edgeBgFill, fillOpacity: 0.95 },
        style: { stroke: '#a855f7', strokeWidth: 1.8, strokeDasharray: '4 4' },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#a855f7' },
      },
      // 11. Finance -> Audit (Settlement Irreversible Trail)
      {
        id: 'e-finance-audit',
        source: 'finance',
        sourceHandle: 'source-bottom',
        target: 'audit',
        targetHandle: 'target-top',
        animated: true,
        label: 'Deterministic Fund Flow',
        labelStyle: { fill: '#a855f7', fontSize: 10, fontWeight: 700 },
        labelBgStyle: { fill: edgeBgFill, fillOpacity: 0.95 },
        style: { stroke: '#a855f7', strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#a855f7' },
      },
    ],
    [edgeBgFill],
  );

  const [nodes, setNodes] = useState<Node[]>(initialNodes);
  const [edges, setEdges] = useState<Edge[]>(initialEdges);

  React.useEffect(() => {
    setNodes(initialNodes);
  }, [initialNodes]);

  React.useEffect(() => {
    setEdges(initialEdges);
  }, [initialEdges]);

  // Handle Domain Node Click
  const onNodeClick = useCallback((_: any, node: Node) => {
    if (BUSINESS_DOMAINS[node.id]) {
      setSelectedDomainKey(node.id);
      const firstTbl = BUSINESS_DOMAINS[node.id].tables[0]?.tableName || '';
      setSelectedTableName(firstTbl);
    }
  }, []);

  const activeDomain = BUSINESS_DOMAINS[selectedDomainKey] || BUSINESS_DOMAINS.customer;
  const activeTable =
    activeDomain.tables.find((t) => t.tableName === selectedTableName) || activeDomain.tables[0];

  // Schema Table Columns Definition
  const schemaColumns = [
    {
      title: 'Field Name',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: EntityField) => (
        <Space size={6}>
          {record.isPk ? (
            <Tooltip title="Primary Key">
              <KeyOutlined style={{ color: '#fbbf24', fontSize: 13 }} />
            </Tooltip>
          ) : record.isFk ? (
            <Tooltip title={`Foreign Key: ${record.fkTarget}`}>
              <LinkOutlined style={{ color: '#0284c7', fontSize: 13 }} />
            </Tooltip>
          ) : (
            <span style={{ color: 'var(--openarp-text-tertiary)' }}>•</span>
          )}
          <span style={{ color: record.isPk ? (isDark ? '#fef08a' : '#b45309') : record.isFk ? (isDark ? '#bae6fd' : '#0369a1') : 'var(--openarp-text-primary)', fontWeight: 600 }}>
            {text}
          </span>
        </Space>
      ),
    },
    {
      title: 'Data Type',
      dataIndex: 'type',
      key: 'type',
      render: (t: string) => (
        <span style={{ color: 'var(--openarp-text-secondary)', fontFamily: 'monospace', fontSize: 12 }}>{t}</span>
      ),
    },
    {
      title: 'Nullable',
      dataIndex: 'nullable',
      key: 'nullable',
      width: 90,
      render: (nullable?: boolean, record?: EntityField) => (
        record?.isPk ? (
          <Tag color="gold" style={{ margin: 0, fontSize: 10 }}>NOT NULL</Tag>
        ) : nullable ? (
          <Tag style={{ margin: 0, fontSize: 10, background: 'var(--openarp-surface-secondary)', color: 'var(--openarp-text-secondary)', border: '1px solid var(--openarp-border-subtle)' }}>NULL</Tag>
        ) : (
          <Tag color="blue" style={{ margin: 0, fontSize: 10 }}>NOT NULL</Tag>
        )
      ),
    },
    {
      title: 'Description',
      dataIndex: 'desc',
      key: 'desc',
      render: (d?: string) => <span style={{ color: 'var(--openarp-text-secondary)', fontSize: 12 }}>{d || '-'}</span>,
    },
  ];

  // Dynamic Live Table Data Columns based on active table fields
  const dynamicDataColumns = useMemo(() => {
    if (!activeTable) return [];
    return activeTable.fields.map((f) => ({
      title: (
        <Space size={4}>
          {f.isPk && <KeyOutlined style={{ color: '#fbbf24', fontSize: 11 }} />}
          {f.isFk && <LinkOutlined style={{ color: '#0284c7', fontSize: 11 }} />}
          <span>{f.name}</span>
        </Space>
      ),
      dataIndex: f.name,
      key: f.name,
      render: (val: any) => {
        if (val === undefined || val === null) return <span style={{ color: 'var(--openarp-text-tertiary)' }}>-</span>;
        if (typeof val === 'number') {
          if (f.name.includes('amount') || f.name.includes('price') || f.name.includes('cost') || f.name.includes('limit') || f.name.includes('credit')) {
            return <strong style={{ color: '#10b981' }}>¥{val.toLocaleString()}</strong>;
          }
          if (f.name.includes('rate') || f.name.includes('ratio')) {
            return <Tag color="cyan">{(val * 100).toFixed(1)}%</Tag>;
          }
          return <span>{val}</span>;
        }
        if (typeof val === 'string') {
          if (val === 'approved' || val === 'active' || val === 'delivered' || val === 'COMMITTED' || val === 'paid') {
            return <Tag color="success" style={{ borderRadius: 4 }}>{val}</Tag>;
          }
          if (val === 'warning' || val === 'draft') {
            return <Tag color="warning" style={{ borderRadius: 4 }}>{val}</Tag>;
          }
          if (val === 'frozen' || val === 'overdue' || val === 'REJECTED') {
            return <Tag color="error" style={{ borderRadius: 4 }}>{val}</Tag>;
          }
          if (val.startsWith('0x')) {
            return <Tag color="purple" style={{ fontFamily: 'monospace', fontSize: 11 }}>{val}</Tag>;
          }
        }
        return <span style={{ fontSize: 12, color: 'var(--openarp-text-primary)' }}>{String(val)}</span>;
      },
    }));
  }, [activeTable]);

  // Filtered sample data rows
  const filteredSampleData = useMemo(() => {
    if (!activeTable?.sampleData) return [];
    if (!dataSearchText) return activeTable.sampleData;
    const kw = dataSearchText.toLowerCase();
    return activeTable.sampleData.filter((row) =>
      Object.values(row).some((val) => String(val).toLowerCase().includes(kw))
    );
  }, [activeTable, dataSearchText]);

  return (
    <div
      style={{
        minHeight: '100%',
        color: 'var(--openarp-text-primary)',
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      {/* ─── Page Title Header ────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <Space align="center" size={10}>
            <Title level={3} style={{ margin: 0, color: 'var(--openarp-text-primary)', fontWeight: 700, letterSpacing: '-0.02em' }}>
              Business Domains Mesh
            </Title>
            <Tag
              style={{
                borderRadius: 6,
                fontSize: 11,
                border: '1px solid var(--openarp-border-subtle)',
                background: 'var(--openarp-surface-secondary)',
                color: 'var(--openarp-primary)',
                padding: '2px 8px',
                fontWeight: 600,
              }}
            >
              9 Core Domains · Bounded Context
            </Tag>
          </Space>
          <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 13, marginTop: 4, display: 'block' }}>
            Domain-driven bounded contexts covering Customer, Sales, Material, Inventory, Supplier, Procurement, Finance, Risk, and Audit. Click any domain node to inspect entity field definitions and live table ledgers.
          </Text>
        </div>

        <Button
          type="primary"
          icon={<ThunderboltOutlined />}
          onClick={() => navigate('/admin/dashboard')}
          style={{
            background: 'var(--openarp-primary)',
            borderColor: 'var(--openarp-primary)',
            borderRadius: 6,
            fontWeight: 600,
          }}
        >
          Executive Cockpit ➔
        </Button>
      </div>

      {/* ─── Main Content Row ─────────────────────────────────────────── */}
      <Row gutter={[20, 20]}>
        {/* Left: React Flow Canvas displaying Domain-to-Domain Relations ONLY */}
        <Col xs={24} xl={14}>
          <div
            style={{
              background: 'var(--openarp-surface)',
              border: '1px solid var(--openarp-border)',
              borderRadius: 8,
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              height: 740,
            }}
          >
            {/* Top Canvas Toolbar */}
            <div
              style={{
                padding: '12px 20px',
                background: 'var(--openarp-surface-secondary)',
                borderBottom: '1px solid var(--openarp-border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <BranchesOutlined style={{ color: 'var(--openarp-primary)', fontSize: 18 }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--openarp-text-primary)' }}>
                  Domain Topology Graph (Click any domain node to drill down into schema and live records)
                </span>
              </div>
              <Space size={8}>
                <span style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)' }}>
                  9 Autonomous Domains · 11 Collaborative Links
                </span>
                <Tag color="cyan" style={{ fontSize: 10, margin: 0 }}>
                  DDD Context
                </Tag>
              </Space>
            </div>

            {/* React Flow Viewport */}
            <div style={{ flex: 1, width: '100%', height: '100%' }}>
              <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                onNodeClick={onNodeClick}
                fitView
                fitViewOptions={{ padding: 0.12 }}
                minZoom={0.3}
                maxZoom={1.6}
                proOptions={{ hideAttribution: true }}
              >
                <Background color="var(--openarp-border)" gap={22} size={1} />
                <Controls
                  style={{
                    background: 'var(--openarp-surface)',
                    border: '1px solid var(--openarp-border)',
                    borderRadius: 6,
                    overflow: 'hidden',
                  }}
                />
              </ReactFlow>
            </div>
          </div>
        </Col>

        {/* Right: Domain Inspector (Field Schema & Real Table Data) ─────────── */}
        <Col xs={24} xl={10}>
          <div
            style={{
              background: 'var(--openarp-surface)',
              border: '1px solid var(--openarp-border)',
              borderRadius: 8,
              padding: '20px 22px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
              height: 740,
              display: 'flex',
              flexDirection: 'column',
              overflowY: 'auto',
            }}
          >
            {/* ─── Domain Header ────────────────────────────────────────── */}
            <div style={{ borderBottom: '1px solid var(--openarp-border-subtle)', paddingBottom: 14, marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Space align="center" size={10}>
                  <span style={{ fontSize: 24 }}>{activeDomain.icon}</span>
                  <div>
                    <span style={{ fontSize: 17, fontWeight: 700, color: 'var(--openarp-text-primary)' }}>
                      {activeDomain.name}
                    </span>
                    <Text style={{ fontSize: 11, color: activeDomain.accentColor, marginLeft: 8, fontFamily: 'monospace' }}>
                      {activeDomain.code}
                    </Text>
                  </div>
                </Space>

                <Tag
                  style={{
                    borderRadius: 6,
                    fontSize: 10,
                    background: `${activeDomain.accentColor}18`,
                    color: activeDomain.accentColor,
                    border: `1px solid ${activeDomain.accentColor}40`,
                    fontWeight: 600,
                  }}
                >
                  {activeDomain.category}
                </Tag>
              </div>

              <Paragraph style={{ fontSize: 12, color: 'var(--openarp-text-secondary)', margin: '8px 0 0', lineHeight: 1.5 }}>
                {activeDomain.description}
              </Paragraph>
            </div>

            {/* ─── Table Selector & Mode Switcher ───────────────────────── */}
            <div style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 12, fontWeight: 600 }}>
                  Domain Entities ({activeDomain.tables.length}):
                </Text>

                {/* View Mode Switcher: Schema vs Live Data */}
                <Segmented
                  value={viewMode}
                  onChange={(val) => setViewMode(val as 'schema' | 'data')}
                  options={[
                    {
                      value: 'schema',
                      label: (
                        <Space size={4}>
                          <TableOutlined />
                          <span>Field Schema</span>
                        </Space>
                      ),
                    },
                    {
                      value: 'data',
                      label: (
                        <Space size={4}>
                          <EyeOutlined />
                          <span>Live Records ({activeTable?.sampleData?.length || 0})</span>
                        </Space>
                      ),
                    },
                  ]}
                  style={{
                    background: 'var(--openarp-surface-secondary)',
                    border: '1px solid var(--openarp-border-subtle)',
                  }}
                />
              </div>

              {/* Table Pills Switcher */}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {activeDomain.tables.map((tbl) => {
                  const isCurTable = tbl.tableName === activeTable.tableName;
                  return (
                    <div
                      key={tbl.tableName}
                      onClick={() => setSelectedTableName(tbl.tableName)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 6,
                        cursor: 'pointer',
                        fontSize: 12,
                        background: isCurTable ? `${activeDomain.accentColor}18` : 'var(--openarp-surface-secondary)',
                        border: isCurTable
                          ? `1px solid ${activeDomain.accentColor}`
                          : '1px solid var(--openarp-border-subtle)',
                        color: isCurTable ? 'var(--openarp-text-primary)' : 'var(--openarp-text-secondary)',
                        fontWeight: isCurTable ? 600 : 400,
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <TableOutlined style={{ marginRight: 6, color: isCurTable ? activeDomain.accentColor : 'var(--openarp-text-tertiary)' }} />
                      <span>{tbl.tableName}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ─── Mode 1: Fields Schema & Rules Mode ─────────────────────── */}
            {viewMode === 'schema' && (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Active Table Details */}
                <div style={{ background: 'var(--openarp-surface-secondary)', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--openarp-border-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text strong style={{ color: 'var(--openarp-text-primary)', fontSize: 13 }}>
                      {activeTable.displayName}
                    </Text>
                    <Tag style={{ fontSize: 10, margin: 0, background: 'var(--openarp-surface)', color: 'var(--openarp-text-secondary)', border: '1px solid var(--openarp-border-subtle)' }}>
                      {activeTable.fields.length} Field Definitions
                    </Tag>
                  </div>
                  <Text style={{ color: 'var(--openarp-text-secondary)', fontSize: 11, display: 'block', marginTop: 4 }}>
                    {activeTable.description}
                  </Text>
                </div>

                {/* Fields Table */}
                <div style={{ flex: 1, overflowY: 'auto' }}>
                  <Table
                    size="small"
                    pagination={false}
                    columns={schemaColumns}
                    dataSource={activeTable.fields}
                    rowKey="name"
                  />
                </div>

                {/* Business Rules Constraint Section */}
                {activeTable.businessRules && activeTable.businessRules.length > 0 && (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: 'var(--openarp-text-primary)', marginBottom: 6 }}>
                      <SafetyCertificateOutlined style={{ color: '#10b981' }} />
                      <span>Domain Hard Business Rules</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {activeTable.businessRules.map((rule, idx) => (
                        <div
                          key={idx}
                          style={{
                            background: 'var(--openarp-surface-secondary)',
                            border: '1px solid var(--openarp-border-subtle)',
                            padding: '6px 10px',
                            borderRadius: 6,
                            fontSize: 11,
                            color: 'var(--openarp-primary)',
                            lineHeight: '1.4',
                          }}
                        >
                          {rule}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ─── Mode 2: Live Table Records Data Mode ───────────────────── */}
            {viewMode === 'data' && (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {/* Search Bar & Stats */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <Input
                    size="small"
                    prefix={<SearchOutlined style={{ color: 'var(--openarp-text-tertiary)' }} />}
                    placeholder={`Search ${activeTable.tableName} records...`}
                    allowClear
                    value={dataSearchText}
                    onChange={(e) => setDataSearchText(e.target.value)}
                    style={{
                      borderRadius: 6,
                    }}
                  />
                  <Button
                    size="small"
                    icon={<ReloadOutlined />}
                    onClick={() => {
                      message.success(`Refreshed data view for [${activeTable.tableName}]`);
                    }}
                  >
                    Refresh
                  </Button>
                </div>

                {/* Live Data Grid */}
                <div style={{ flex: 1, overflowX: 'auto', overflowY: 'auto' }}>
                  <Table
                    size="small"
                    scroll={{ x: 'max-content' }}
                    pagination={{ pageSize: 5, size: 'small' }}
                    columns={dynamicDataColumns}
                    dataSource={filteredSampleData}
                    rowKey="id"
                  />
                </div>
              </div>
            )}

            {/* ─── Bottom Actions ────────────────────────────────────────── */}
            <div style={{ borderTop: '1px solid var(--openarp-border-subtle)', paddingTop: 12, marginTop: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: 'var(--openarp-text-tertiary)' }}>
                  Bounded Context: <strong>{activeDomain.boundedContext}</strong>
                </span>
                <Button
                  size="small"
                  type="primary"
                  icon={<ThunderboltOutlined />}
                  style={{
                    background: 'var(--openarp-primary)',
                    borderColor: 'var(--openarp-primary)',
                    borderRadius: 6,
                    fontWeight: 600,
                  }}
                  onClick={() => {
                    navigate('/admin/operations');
                  }}
                >
                  Invoke Domain Workflow in Workbench ➔
                </Button>
              </div>
            </div>
          </div>
        </Col>
      </Row>
    </div>
  );
}
