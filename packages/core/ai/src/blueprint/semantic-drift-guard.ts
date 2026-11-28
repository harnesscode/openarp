import type { BlueprintSpec, SemanticDriftResult, BlueprintField } from './types';

/**
 * Enterprise Semantic Drift & Regression Guard.
 * Compares an updated or refined Blueprint against its baseline specification.
 * Ensures critical entities, required fields, and error-level invariants are never
 * silently lost, weakened, or corrupted across conversational iterations.
 */
export function checkSemanticDrift(
  oldSpec: BlueprintSpec,
  newSpec: BlueprintSpec,
): SemanticDriftResult {
  const droppedEntities: string[] = [];
  const weakenedRules: Array<{ code: string; from: string; to: string; reason: string }> = [];
  const breakingFieldChanges: Array<{ entity: string; field: string; issue: string }> = [];
  const warnings: string[] = [];

  if (!oldSpec) {
    return {
      hasDrift: false,
      droppedEntities,
      weakenedRules,
      breakingFieldChanges,
      warnings,
    };
  }

  const oldEntities = oldSpec.entities || [];
  const newEntities = newSpec.entities || [];

  const newEntityMap = new Map<string, any>(
    newEntities.map((e) => [e.name.toLowerCase(), e]),
  );

  // 1. Check for dropped core entities
  for (const oldEnt of oldEntities) {
    if (!oldEnt.isRef && !newEntityMap.has(oldEnt.name.toLowerCase())) {
      droppedEntities.push(oldEnt.name);
    }
  }

  // 2. Check for breaking field mutations on surviving entities
  for (const oldEnt of oldEntities) {
    const newEnt = newEntityMap.get(oldEnt.name.toLowerCase());
    if (newEnt) {
      const oldFields = parseFieldsMap(oldEnt.fields);
      const newFields = parseFieldsMap(newEnt.fields);

      for (const [fName, oldF] of oldFields.entries()) {
        const newF = newFields.get(fName);
        if (!newF) {
          if (oldF.required || fName === 'id') {
            breakingFieldChanges.push({
              entity: oldEnt.name,
              field: fName,
              issue: `必填字段 [${fName}] 被意外移除，将破坏存量数据一致性。`,
            });
          }
        } else if (oldF.type && newF.type && oldF.type !== newF.type) {
          breakingFieldChanges.push({
            entity: oldEnt.name,
            field: fName,
            issue: `字段类型从 [${oldF.type}] 被篡改为 [${newF.type}]，存在底层 DDL 迁移风险。`,
          });
        }
      }
    }
  }

  // 3. Check for weakened invariant rules (e.g. error -> warning, or silently dropped rule)
  const oldRules = oldSpec.rules || [];
  const newRules = newSpec.rules || [];
  const newRuleMap = new Map<string, any>(
    newRules.map((r) => [r.code.toUpperCase(), r]),
  );

  for (const oldR of oldRules) {
    const newR = newRuleMap.get(oldR.code.toUpperCase());
    if (!newR) {
      if (oldR.severity === 'error') {
        weakenedRules.push({
          code: oldR.code,
          from: 'error',
          to: 'deleted',
          reason: `阻断性刚性风控规则 [${oldR.code}] 在增量修改中被意外遗漏删除。`,
        });
      } else {
        warnings.push(`非阻塞规则 [${oldR.code}] 已在本次迭代中被移除。`);
      }
    } else if (oldR.severity === 'error' && newR.severity === 'warning') {
      weakenedRules.push({
        code: oldR.code,
        from: 'error',
        to: 'warning',
        reason: `高风险风控降级：规则 [${oldR.code}] 的严重度从阻塞错误 (error) 被降级为软性警示 (warning)。`,
      });
    }
  }

  const hasDrift =
    droppedEntities.length > 0 ||
    weakenedRules.length > 0 ||
    breakingFieldChanges.length > 0;

  const violations: Array<{ type: string; message: string; severity: 'error' | 'warning' }> = [];

  for (const ent of droppedEntities) {
    violations.push({
      type: 'dropped_entity',
      message: `核心领域实体 [${ent}] 在迭代中被遗失或移除。`,
      severity: 'error',
    });
  }

  for (const change of breakingFieldChanges) {
    violations.push({
      type: 'breaking_field_change',
      message: `实体 [${change.entity}] 字段 [${change.field}]: ${change.issue}`,
      severity: 'error',
    });
  }

  for (const wr of weakenedRules) {
    violations.push({
      type: 'weakened_rule',
      message: wr.reason,
      severity: 'warning',
    });
  }

  const summary = hasDrift
    ? `检测到 ${violations.length} 项破坏性或降级变动 (${droppedEntities.length} 个实体丢失, ${breakingFieldChanges.length} 个字段不兼容, ${weakenedRules.length} 个规则降级)。`
    : '蓝图增量迭代通过语义一致性检查，未出现核心实体遗失或规则弱化。';

  return {
    hasDrift,
    passed: !hasDrift,
    droppedEntities,
    weakenedRules,
    breakingFieldChanges,
    warnings,
    violations,
    summary,
  };
}

function parseFieldsMap(fields: any): Map<string, BlueprintField> {
  const map = new Map<string, BlueprintField>();
  if (Array.isArray(fields)) {
    for (const f of fields) {
      if (typeof f === 'string') {
        map.set(f.toLowerCase(), { name: f, label: f, type: 'string' });
      } else if (f && f.name) {
        map.set(f.name.toLowerCase(), f);
      }
    }
  } else if (typeof fields === 'string') {
    for (const raw of fields.split(',')) {
      const trimmed = raw.trim();
      if (trimmed) {
        const name = trimmed.split(/[:\s]+/)[0];
        map.set(name.toLowerCase(), { name, label: name, type: 'string' });
      }
    }
  }
  return map;
}
