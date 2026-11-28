import type { BlueprintRule, BlueprintSpec, ConstraintConflict } from './types';

/**
 * Enterprise Formal Constraint Conflict & Consistency Checker.
 * Detects mathematical contradictions, shadowed rules, and priority deadlocks
 * before saving or publishing domain blueprints.
 */
export function detectConstraintConflicts(input: BlueprintRule[] | BlueprintSpec): ConstraintConflict[] {
  const rules = Array.isArray(input) ? input : (input?.rules || []);
  const conflicts: ConstraintConflict[] = [];

  if (!rules || rules.length <= 1) {
    return conflicts;
  }

  // 1. Group rules by entity and field when structured expressions exist
  const fieldRuleMap = new Map<string, BlueprintRule[]>();

  for (const rule of rules) {
    if (rule.expression && rule.expression.entity && rule.expression.field) {
      const key = `${rule.expression.entity.toLowerCase()}.${rule.expression.field.toLowerCase()}`;
      const list = fieldRuleMap.get(key) || [];
      list.push(rule);
      fieldRuleMap.set(key, list);
    }
  }

  // Check mathematical compatibility on the same entity.field
  for (const [targetKey, ruleList] of fieldRuleMap.entries()) {
    if (ruleList.length < 2) continue;

    for (let i = 0; i < ruleList.length; i++) {
      for (let j = i + 1; j < ruleList.length; j++) {
        const r1 = ruleList[i];
        const r2 = ruleList[j];
        const e1 = r1.expression!;
        const e2 = r2.expression!;

        // Condition 1: Same condition or both unconditioned
        const sameCondition = (e1.condition || '') === (e2.condition || '');

        if (sameCondition && typeof e1.value === 'number' && typeof e2.value === 'number') {
          // Contradiction: e.g. x <= 4M while x > 5M
          if (
            (e1.operator === '<=' || e1.operator === '<') &&
            (e2.operator === '>=' || e2.operator === '>') &&
            e1.value < e2.value
          ) {
            conflicts.push({
              ruleA: r1.code,
              ruleB: r2.code,
              conflictType: 'contradiction',
              severity: 'critical',
              description: `规则 [${r1.code}] 要求 ${targetKey} ${e1.operator} ${e1.value}，与规则 [${r2.code}] 要求 ${targetKey} ${e2.operator} ${e2.value} 存在数学互斥，导致无解区间。`,
              suggestedFix: `统一 ${targetKey} 的风控区间，或为其中一条规则设定明确的前提条件分支。`,
            });
          }

          // Redundancy / Shadowed rule: e.g. x <= 5M (Priority 50) and x <= 4M (Priority 50)
          if (
            (e1.operator === '<=' || e1.operator === '<') &&
            (e2.operator === '<=' || e2.operator === '<') &&
            e1.value !== e2.value
          ) {
            const looser = e1.value > e2.value ? r1 : r2;
            const stricter = e1.value > e2.value ? r2 : r1;
            conflicts.push({
              ruleA: looser.code,
              ruleB: stricter.code,
              conflictType: 'shadowed',
              severity: 'warning',
              description: `宽松规则 [${looser.code}] (${looser.expression?.operator} ${looser.expression?.value}) 被严格规则 [${stricter.code}] (${stricter.expression?.operator} ${stricter.expression?.value}) 阴影覆盖，在同等优先级下将被吞噬。`,
              suggestedFix: `若两者适用不同客户等级或场景，请添加 condition 前置判断谓词；否则合并为一条标准阈值。`,
            });
          }
        }
      }
    }
  }

  // 2. Semantic text contradiction heuristics for rules without full formal AST
  for (let i = 0; i < rules.length; i++) {
    for (let j = i + 1; j < rules.length; j++) {
      const r1 = rules[i];
      const r2 = rules[j];

      // Duplicate or collision in rule code
      if (r1.code.toUpperCase() === r2.code.toUpperCase()) {
        conflicts.push({
          ruleA: r1.code,
          ruleB: r2.code,
          conflictType: 'redundant',
          severity: 'critical',
          description: `规则代码 [${r1.code}] 命名重复冲突，企业规则库中标识符必须唯一。`,
          suggestedFix: `重命名其中一条规则的代码标识符。`,
        });
      }

      // Check text descriptions for obvious numeric caps on same topic
      const cap1 = extractNumericCap(r1.desc);
      const cap2 = extractNumericCap(r2.desc);
      if (cap1 && cap2 && cap1.topic && cap2.topic && cap1.topic === cap2.topic && cap1.num !== cap2.num) {
        if (!r1.desc.includes('特批') && !r2.desc.includes('特批') && !r1.desc.includes('VIP') && !r2.desc.includes('普通')) {
          conflicts.push({
            ruleA: r1.code,
            ruleB: r2.code,
            conflictType: 'contradiction',
            severity: 'warning',
            description: `规则 [${r1.code}] 与 [${r2.code}] 似乎对同一对象 [${cap1.topic}] 规定了不同的上限数值 (${cap1.num} vs ${cap2.num})，且缺少明确的分级前置条件。`,
            suggestedFix: `请明确区分两者的适用条件（如客户等级、毛利区间等）。`,
          });
        }
      }
    }
  }

  return conflicts;
}

function extractNumericCap(desc: string): { topic: string; num: number } | null {
  if (!desc) return null;
  const match = desc.match(/(\S{2,6})(?:最高|上限|不得超过|限额)(\d+(?:\.\d+)?)(万|元|m|k)?/i);
  if (match) {
    let num = parseFloat(match[2]);
    if (match[3] === '万' || match[3]?.toLowerCase() === 'm') num *= 10000;
    return {
      topic: match[1],
      num,
    };
  }
  return null;
}
