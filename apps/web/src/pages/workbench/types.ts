import React from 'react';

export type SkillCategory = 'sales' | 'supply_chain' | 'finance' | 'risk_control' | 'general';

export type SkillSource = 'builtin' | 'custom' | 'ai_distilled';

export interface SkillParameter {
  name: string;
  label: string;
  type: 'string' | 'number' | 'date' | 'select';
  required: boolean;
  defaultValue?: string | number;
  options?: string[];
  description?: string;
}

export interface WorkbenchSkill {
  id: string;
  name: string;
  icon: string;
  command: string; // e.g. /order, /credit-check
  category: SkillCategory;
  source: SkillSource;
  description: string;
  promptTemplate: string;
  parameters: SkillParameter[];
  actionType: 'create_sales_order' | 'check_credit' | 'procure_compare' | 'generate_collection' | 'general_qa';
  usageCount: number;
  author: string;
  updatedAt: string;
  aiDistilledReason?: string; // Explains why AI distilled this skill from user habits
  confidenceScore?: number; // AI distillation confidence score
}

export interface A2UIOrderPayload {
  orderNo: string;
  customerName: string;
  customerCode: string;
  materialName: string;
  materialCode: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  marginRate: number;
  deliveryDate: string;
  deliveryAddress: string;
  creditRisk: 'low' | 'medium' | 'high';
  riskNote: string;
  deterministicStatus: 'draft' | 'committed';
  txHash?: string;
}

export interface A2UICreditPayload {
  customerName: string;
  currentCredit: number;
  usedCredit: number;
  availableCredit: number;
  overdueAmount: number;
  rating: 'AAA' | 'AA' | 'BBB' | 'C';
  riskWarning?: string;
  suggestedAction: string;
}

export interface A2UIProcurementPayload {
  itemName: string;
  quantity: number;
  recommendedSupplier: string;
  bestPrice: number;
  deliveryDays: number;
  alternatives: Array<{
    supplierName: string;
    unitPrice: number;
    deliveryDays: number;
    qualityScore: number;
    isParetoOptimal: boolean;
  }>;
}

export interface A2UICollectionPayload {
  customerName: string;
  overdueInvoiceNo: string;
  overdueDays: number;
  amount: number;
  legalNoticeDraft: string;
}

export interface SemanticSqlPayload {
  sql: string;
  rows: Record<string, any>[];
  columns: string[];
  summary: string;
  explanation: string;
  selfCorrected?: boolean;
  executionTimeMs: number;
}

export interface SemanticCrudPayload {
  action: 'create' | 'update' | 'delete' | 'query';
  model: string;
  affectedCount: number;
  previewData?: Record<string, any>[];
  sql?: string;
  executed: boolean;
  message: string;
  requiresConfirmation?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  thinkingProcess?: string[];
  associatedSkillId?: string;
  cardType?: 'sales_order' | 'credit_check' | 'procure_compare' | 'collection_notice' | 'semantic_sql_table' | 'semantic_crud_card';
  cardPayload?: A2UIOrderPayload | A2UICreditPayload | A2UIProcurementPayload | A2UICollectionPayload | SemanticSqlPayload | SemanticCrudPayload;
  quickReplies?: string[];
  canDistillSkill?: boolean; // Whether message interaction can be distilled into a new skill
}

export interface ChatSession {
  id: string;
  title: string;
  tag: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  pinnedSkillId?: string;
}
