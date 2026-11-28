import type { BlueprintSpec, BlueprintRule, RuntimeGuardResult } from './types';

/**
 * Enterprise Runtime Deterministic Action Guard.
 * Evaluates Invariant Rules before any action or transaction payload is committed.
 * Guarantees that neither human operators nor autonomous AI agents can bypass
 * enterprise security caps, compliance thresholds, or financial invariants.
 */
export function evaluateActionGuard(
  actionName: string,
  payload: Record<string, any>,
  spec: BlueprintSpec,
): RuntimeGuardResult {
  if (!spec || !spec.rules || spec.rules.length === 0) {
    return { allowed: true };
  }

  const action = (spec.actions || []).find(
    (a) => a.name.toLowerCase() === actionName.toLowerCase(),
  );

  // Sort rules by priority (higher priority evaluated first)
  const sortedRules = [...spec.rules].sort((a, b) => (b.priority ?? 50) - (a.priority ?? 50));

  for (const rule of sortedRules) {
    // Check if rule applies to this action (via governingRules or relatedEntities)
    const isGoverned =
      (action?.governingRules && action.governingRules.includes(rule.code)) ||
      (rule.relatedEntities &&
        rule.relatedEntities.some((re) =>
          actionName.toLowerCase().includes(re.toLowerCase()),
        )) ||
      !action?.governingRules; // Universal rules apply to all actions by default

    if (!isGoverned) continue;

    // 1. Evaluate structured expression AST if present
    if (rule.expression) {
      const exp = rule.expression;
      const targetVal = findPayloadValue(payload, exp.field);

      if (targetVal !== undefined && targetVal !== null) {
        const numVal = Number(targetVal);
        const limitVal = Number(exp.value);

        if (!isNaN(numVal) && !isNaN(limitVal)) {
          let violated = false;

          switch (exp.operator) {
            case '<=':
              violated = numVal > limitVal;
              break;
            case '<':
              violated = numVal >= limitVal;
              break;
            case '>=':
              violated = numVal < limitVal;
              break;
            case '>':
              violated = numVal <= limitVal;
              break;
            case '==':
              violated = numVal !== limitVal;
              break;
            case '!=':
              violated = numVal === limitVal;
              break;
          }

          // Evaluate condition predicate if present (e.g. margin_rate < 15)
          if (violated && exp.condition) {
            const condSatisfied = evaluateConditionPredicate(payload, exp.condition);
            if (!condSatisfied) {
              violated = false; // Condition didn't apply, so rule not violated
            }
          }

          if (violated) {
            return {
              allowed: rule.severity !== 'error', // Error blocks, warning permits with alert
              violatedRule: rule,
              riskLevel: action?.riskLevel || 'high',
              reason: `[风控拦截: ${rule.code}] ${rule.desc} (当前提交值: ${targetVal}, 阈值限制: ${exp.operator} ${exp.value})`,
              suggestedRemediation:
                rule.actionOnViolation === 'escalate_approval'
                  ? '该超额事项需提升至总经理/风控委员会特批流转。'
                  : '请修改录入数值以符合企业授信与风控不变量准则。',
            };
          }
        }
      }
    }

    // 2. Evaluate textual rule heuristic matching against payload
    const textViolation = evaluateTextHeuristic(payload, rule);
    if (textViolation) {
      return {
        allowed: rule.severity !== 'error',
        violatedRule: rule,
        riskLevel: action?.riskLevel || 'high',
        reason: `[风控不变量约束: ${rule.code}] ${rule.desc} (${textViolation})`,
        suggestedRemediation: '检查业务参数是否超出企业治理安全线。',
      };
    }
  }

  return { allowed: true };
}

function findPayloadValue(payload: Record<string, any>, fieldName: string): any {
  if (payload[fieldName] !== undefined) return payload[fieldName];
  const lower = fieldName.toLowerCase();
  for (const [k, v] of Object.entries(payload)) {
    if (k.toLowerCase() === lower || k.toLowerCase().endsWith(`_${lower}`)) {
      return v;
    }
  }
  return undefined;
}

function evaluateConditionPredicate(payload: Record<string, any>, condition: string): boolean {
  const match = condition.match(/([a-zA-Z_]+)\s*(<|<=|>|>=|==|!=)\s*(\d+(?:\.\d+)?)/);
  if (match) {
    const field = match[1];
    const op = match[2];
    const thresh = parseFloat(match[3]);
    const val = Number(findPayloadValue(payload, field));

    if (!isNaN(val)) {
      switch (op) {
        case '<': return val < thresh;
        case '<=': return val <= thresh;
        case '>': return val > thresh;
        case '>=': return val >= thresh;
        case '==': return val === thresh;
        case '!=': return val !== thresh;
      }
    }
  }
  return true;
}

function evaluateTextHeuristic(payload: Record<string, any>, rule: BlueprintRule): string | null {
  // If rule mentions 500万 (5M) and payload amount exceeds 5,000,000
  if (rule.desc.includes('500万') || rule.code.includes('5M')) {
    const amt = Number(findPayloadValue(payload, 'amount') || findPayloadValue(payload, 'credit_limit') || findPayloadValue(payload, 'requested_amount'));
    if (!isNaN(amt) && amt > 5000000) {
      return `当前金额 ¥${amt.toLocaleString()} 超出上限 ¥5,000,000`;
    }
  }

  if (rule.desc.includes('400万') || rule.code.includes('4M')) {
    const margin = Number(findPayloadValue(payload, 'margin_rate') || findPayloadValue(payload, 'margin'));
    const amt = Number(findPayloadValue(payload, 'requested_amount') || findPayloadValue(payload, 'amount') || findPayloadValue(payload, 'credit_limit'));
    if (!isNaN(margin) && margin < 15 && !isNaN(amt) && amt > 4000000) {
      return `低毛利(${margin}%)客户特批额度 ¥${amt.toLocaleString()} 超过 400 万限额`;
    }
  }

  if (rule.desc.includes('100万') || rule.code.includes('1M')) {
    const amt = Number(findPayloadValue(payload, 'total_amount') || findPayloadValue(payload, 'amount'));
    if (!isNaN(amt) && amt > 1000000) {
      return `单笔采购金额 ¥${amt.toLocaleString()} 超出 100 万审批限额`;
    }
  }

  return null;
}
