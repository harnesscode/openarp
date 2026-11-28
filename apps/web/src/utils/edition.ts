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
    description:
      'Embedded PGlite 开箱即用 + 单 Admin 体验 + 只读单 Token MCP 预览 + 决策简报流与蓝图编译',
    coreHighlights: [
      'Embedded PGlite 零配置开箱即用，单 Admin 极致体验',
      '只读单 Token MCP 协议预览与 Semantic SQL 查询验证',
      '决策简报流（Action Stream）3-选-1 损益协同体验',
      '架构师蓝图（Blueprint Studio）领域建模（MDL）与增量编译',
    ],
  },
  ee: {
    id: 'ee',
    name: '商业企业版 (Enterprise Edition)',
    badge: 'EE · 商业版',
    tagColor: '#3b82f6',
    description:
      '非侵入式外挂 SAP/用友/金蝶 Data Hub + ABAC 行列脱敏 + 审批席位全员免费 + RFC 8785 审计与 Outbox 写回',
    coreHighlights: [
      '非侵入式外挂 SAP / 用友 / 金蝶 Data Hub 异构数据总线',
      'ABAC 动态行级过滤与列级敏感字段实时脱敏',
      '审批席位全员免费，Human-in-the-Loop 门禁协同签发',
      'RFC 8785 不可篡改审计存证与事务性 Outbox 幂等写回',
    ],
  },
  saas: {
    id: 'saas',
    name: '云端多租户版 (Cloud SaaS)',
    badge: 'SaaS · 多租户',
    tagColor: '#f59e0b',
    description:
      'RLS/独立 Schema 隔离 + ARP Credits 预算封顶「降级不断服」+ 飞书/企微/钉钉卡片 + 行业蓝图市场',
    coreHighlights: [
      '原生 RLS / 独立 Schema 混合多租户物理与逻辑隔离',
      'ARP Credits 预算封顶与智能分流「降级不断服」保障',
      '飞书 / 企微 / 钉钉交互式决策卡片一键协同审批',
      '行业垂直蓝图应用市场与生态模板一键安装部署',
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
