import type { DomainTemplate } from '../templates/types';

export const BLUEPRINT_UNDERSTANDING_SYSTEM_PROMPT = `You are a Principal Enterprise Business Architect & Domain-Driven Design (DDD) expert.
Your job is to translate unstructured business descriptions written by business analysts and domain experts into structured, executable OpenARP Business Blueprint specifications.

Guidelines:
1. Identify all core business entities (bounded context models).
2. For each entity, specify essential attributes with technical snake_case names and friendly Chinese labels.
3. Identify operational actions (queries = readonly, mutations = write_acid, multi-stage approvals = workflow).
4. Assign appropriate risk levels (high risk for financial, balance or delete operations; medium for updates; low for queries).
5. Extract enterprise invariants (business rules, caps, constraints, threshold alerts) with meaningful UPPER_SNAKE_CASE codes and error/warning severity.
6. Return purely valid JSON adhering to the provided JSON Schema.
`;

export const BLUEPRINT_REFINEMENT_SYSTEM_PROMPT = `You are an Enterprise Architecture Diff Engine.
Given an existing Business Blueprint specification and the user's incremental modification request, compute a precise delta (Diff) representing:
- Entities to add, remove, or modify (with specific fields added/removed)
- Actions to add or remove
- Rules to add or remove
- Updated blueprint description if needed

Focus only on what changed; do not duplicate unchanged entities or actions unless modified.
Return purely valid JSON conforming to the BlueprintDiff schema.
`;

export function buildUnderstandingPrompt(
  description: string,
  matchedTemplate: DomainTemplate | null,
): string {
  let templateContext = '';
  if (matchedTemplate) {
    templateContext = `
[Referenced Industry Standard Template]
Template Name: ${matchedTemplate.name} (${matchedTemplate.category})
Reference Entities: ${matchedTemplate.collections.map((c) => `${c.name} (${c.title || c.description})`).join(', ')}
`;
  }

  return `
Analyze the following business description and produce a comprehensive Business Blueprint specification:

[User Business Description]
"""
${description}
"""
${templateContext}

Please extract:
1. Domain Category (e.g. Sales & Customer, Supply Chain, Finance & Risk, Warehouse & Logistics, HR & Organization, Manufacturing)
2. Blueprint Name (in Chinese/English) and snake_case Blueprint Code
3. High-level executive description summarizing the blueprint's purpose
4. All domain entities, their attributes and fields
5. All business actions/operations with execution types and risk levels
6. Invariant business rules with severity levels (error for hard constraints, warning for alerts)
7. External dependencies on other modules (e.g. ["crm", "finance"])
`;
}

export function buildRefinementPrompt(
  originalText: string,
  currentSpec: any,
  refinementPrompt: string,
): string {
  return `
[Original Business Description]
${originalText || 'N/A'}

[Current Blueprint Specification]
${JSON.stringify(currentSpec, null, 2)}

[Incremental User Request]
"""
${refinementPrompt}
"""

Compute the minimal diff required to fulfill the user's request while preserving the existing blueprint structure.
`;
}
