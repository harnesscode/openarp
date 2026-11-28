import type {
  BlueprintSpec,
  BlueprintEntity,
  BlueprintField,
  BlueprintAction,
  BlueprintRule,
  BlueprintDiff,
} from './types';

export function applyBlueprintDiff(
  currentSpec: BlueprintSpec,
  diff: BlueprintDiff,
): BlueprintSpec {
  // 1. Entities
  let entities: BlueprintEntity[] = [...(currentSpec.entities || [])];

  // Remove entities
  if (diff.removeEntities && diff.removeEntities.length > 0) {
    const removeSet = new Set(diff.removeEntities.map((e) => e.toLowerCase()));
    entities = entities.filter((e) => !removeSet.has(e.name.toLowerCase()));
  }

  // Modify entities
  if (diff.modifyEntities && diff.modifyEntities.length > 0) {
    for (const mod of diff.modifyEntities) {
      const idx = entities.findIndex((e) => e.name.toLowerCase() === mod.name.toLowerCase());
      if (idx !== -1) {
        const entity = { ...entities[idx] };
        let fields: BlueprintField[] = Array.isArray(entity.fields)
          ? [...entity.fields]
          : typeof entity.fields === 'string'
          ? (entity.fields as string)
              .split(',')
              .map((f) => f.trim())
              .filter(Boolean)
              .map((f) => ({ name: f, type: 'string', label: f }))
          : [];

        // Remove fields
        if (mod.removeFields && mod.removeFields.length > 0) {
          const remFields = new Set(mod.removeFields.map((f) => f.toLowerCase()));
          fields = fields.filter((f) => !remFields.has(f.name.toLowerCase()));
        }

        // Add fields
        if (mod.addFields && mod.addFields.length > 0) {
          const existingNames = new Set(fields.map((f) => f.name.toLowerCase()));
          for (const newF of mod.addFields) {
            if (!existingNames.has(newF.name.toLowerCase())) {
              fields.push(newF);
            }
          }
        }

        entity.fields = fields;
        entities[idx] = entity;
      }
    }
  }

  // Add entities
  if (diff.addEntities && diff.addEntities.length > 0) {
    const existingEntityNames = new Set(entities.map((e) => e.name.toLowerCase()));
    for (const addE of diff.addEntities) {
      if (!existingEntityNames.has(addE.name.toLowerCase())) {
        entities.push({
          name: addE.name,
          label: addE.label,
          description: addE.description,
          fields: addE.fields,
          isRef: addE.isRef,
          refFrom: addE.refFrom,
          rationale: addE.rationale,
        });
      }
    }
  }

  // 2. Actions
  let actions: BlueprintAction[] = [...(currentSpec.actions || [])];
  if (diff.removeActions && diff.removeActions.length > 0) {
    const remActions = new Set(diff.removeActions.map((a) => a.toLowerCase()));
    actions = actions.filter((a) => !remActions.has(a.name.toLowerCase()));
  }
  if (diff.addActions && diff.addActions.length > 0) {
    const existingActions = new Set(actions.map((a) => a.name.toLowerCase()));
    for (const addA of diff.addActions) {
      if (!existingActions.has(addA.name.toLowerCase())) {
        actions.push({
          name: addA.name,
          label: addA.label,
          type: addA.type,
          riskLevel: addA.riskLevel,
          description: addA.description,
          rationale: addA.rationale,
          governingRules: addA.governingRules,
        });
      }
    }
  }

  // 3. Rules
  let rules: BlueprintRule[] = [...(currentSpec.rules || [])];
  if (diff.removeRules && diff.removeRules.length > 0) {
    const remRules = new Set(diff.removeRules.map((r) => r.toUpperCase()));
    rules = rules.filter((r) => !remRules.has(r.code.toUpperCase()));
  }
  if (diff.addRules && diff.addRules.length > 0) {
    const existingRules = new Set(rules.map((r) => r.code.toUpperCase()));
    for (const addR of diff.addRules) {
      if (!existingRules.has(addR.code.toUpperCase())) {
        rules.push({
          code: addR.code,
          desc: addR.desc,
          severity: addR.severity,
          relatedEntities: addR.relatedEntities,
          expression: addR.expression,
          priority: addR.priority ?? 50,
          rationale: addR.rationale,
          actionOnViolation: addR.actionOnViolation ?? 'reject',
        });
      }
    }
  }

  return {
    entities,
    actions,
    rules,
  };
}
