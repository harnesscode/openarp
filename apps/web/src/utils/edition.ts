export type OpenArpEdition = 'ce' | 'ee' | 'saas';

export interface EditionInfo {
  id: OpenArpEdition;
  name: string;
  badge: string;
  tagColor: string;
  description: string;
  coreHighlights: string[];
}

export const EDITIONS_MAP: Record<OpenArpEdition, EditionInfo> = {
  ce: {
    id: 'ce',
    name: '开源社区版 (Community Edition)',
    badge: 'CE · 社区版',
    tagColor: '#10b981',
    description: '单用户极致体验，聚焦领域蓝图建模（WrenAI MDL）与 AI 自然语言 CRUD / Text-to-SQL 分析',
    coreHighlights: [
      '单用户零摩擦开箱即用（免鉴权阻断）',
      '可视化蓝图建模与 WrenAI MDL 规范导出',
      '纯 TypeScript 原生 Text-to-SQL 引擎与自纠错',
      '自然语言 CRUD 变更预演与持久化',
    ],
  },
  ee: {
    id: 'ee',
    name: '商业企业版 (Enterprise Edition)',
    badge: 'EE · 商业版',
    tagColor: '#3b82f6',
    description: '面向中大型企业，提供多组织层级、精细 RBAC/ABAC、外部 ERP 连接器与不可篡改审计',
    coreHighlights: [
      '企业多组织与用户部门层级',
      '行级数据过滤与列级脱敏 ABAC 权限',
      '外部传统 ERP / SAP / 异构数据库双图谱连接器',
      '严肃业务流 Human-in-the-Loop 审批与审计回滚',
    ],
  },
  saas: {
    id: 'saas',
    name: '云端多租户版 (Cloud SaaS)',
    badge: 'SaaS · 多租户',
    tagColor: '#f59e0b',
    description: '面向中小微组织与敏捷团队，提供弹性多租户隔离、算力托管与行业蓝图生态市场',
    coreHighlights: [
      '原生多租户架构与数据物理/逻辑混合隔离',
      '算力托管池与小参数/大参数智能模型分流',
      '行业垂直蓝图应用市场与独立顾问分成生态',
      '办公协同软件（钉钉/企微/飞书/Slack）一键直连',
    ],
  },
};

export function getStoredEdition(): OpenArpEdition {
  try {
    const stored = localStorage.getItem('openarp_edition') as OpenArpEdition;
    if (stored === 'ce' || stored === 'ee' || stored === 'saas') return stored;
    const envEd = (import.meta as any).env?.VITE_OPENARP_EDITION as OpenArpEdition;
    if (envEd === 'ce' || envEd === 'ee' || envEd === 'saas') return envEd;
  } catch {}
  return 'ce';
}

export function setStoredEdition(edition: OpenArpEdition) {
  try {
    localStorage.setItem('openarp_edition', edition);
  } catch {}
}
