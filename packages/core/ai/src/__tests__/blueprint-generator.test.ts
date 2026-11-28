import { describe, it, expect, beforeEach } from 'vitest';
import { LLMManager } from '../llm/manager';
import { MockLLMProvider } from '../llm/providers/mock';
import { BlueprintGenerator } from '../blueprint/blueprint-generator';
import { applyBlueprintDiff } from '../blueprint/diff';

describe('BlueprintGenerator & Natural Language Authoring', () => {
  let llm: LLMManager;
  let mockProvider: MockLLMProvider;
  let generator: BlueprintGenerator;

  beforeEach(() => {
    llm = new LLMManager();
    mockProvider = new MockLLMProvider();
    llm.registerProvider(mockProvider);
    llm.setDefaultProvider('mock');
    generator = new BlueprintGenerator(llm);
  });

  it('generates a full blueprint spec using domain template matching and heuristic fallback', async () => {
    const description = `我们是一家做B2B客户销售的企业，需要管理客户的信用额度与商机跟进。客户等级分为VIP与普通客户，VIP客户信用上限500万，普通客户200万。`;

    const res = await generator.generate({ description });

    expect(res.success).toBe(true);
    expect(res.data).toBeDefined();
    expect(res.data?.blueprint).toBeDefined();
    expect(res.data?.blueprint.spec.entities.length).toBeGreaterThan(0);
    expect(res.data?.blueprint.spec.actions.length).toBeGreaterThan(0);
    expect(res.data?.blueprint.spec.rules.length).toBeGreaterThan(0);
    expect(res.data?.steps.length).toBeGreaterThanOrEqual(6);
    expect(res.data?.summary).toContain('CRM');
  });

  it('refines an existing blueprint incrementally with natural language prompt', async () => {
    const initialRes = await generator.generate({
      description: '客户关系与商机管理系统，包含客户档案和联系人',
    });

    expect(initialRes.success).toBe(true);
    const existing = initialRes.data!.blueprint;

    const refineRes = await generator.refine(
      existing,
      '再加一个供应商管理模块，需要评估供应商交货评分与评级',
    );

    expect(refineRes.success).toBe(true);
    expect(refineRes.data?.blueprint.spec.entities.some((e) => e.name === 'suppliers')).toBe(true);
    expect(refineRes.data?.blueprint.spec.actions.some((a) => a.name.includes('supplier'))).toBe(true);
    expect(refineRes.data?.blueprint.version).toBe('1.0.1');
  });

  it('accurately applies blueprint diffs with entities, actions, and rules', () => {
    const baseSpec = {
      entities: [
        { name: 'customers', label: '客户', fields: [{ name: 'id', type: 'string', label: 'ID' }] },
      ],
      actions: [
        { name: 'query_customer', label: '查询客户', type: 'readonly', riskLevel: 'low' as const },
      ],
      rules: [
        { code: 'RULE_1', desc: '规则1', severity: 'error' as const },
      ],
    };

    const diff = {
      addEntities: [
        {
          name: 'orders',
          label: '订单',
          fields: [{ name: 'id', type: 'string', label: 'ID' }, { name: 'amount', type: 'decimal', label: '金额' }],
        },
      ],
      modifyEntities: [
        {
          name: 'customers',
          addFields: [{ name: 'vip_status', type: 'boolean', label: 'VIP' }],
        },
      ],
      addActions: [
        { name: 'submit_order', label: '提交订单', type: 'write_acid', riskLevel: 'high' as const },
      ],
      removeRules: ['RULE_1'],
      addRules: [
        { code: 'MAX_ORDER_LIMIT', desc: '单笔订单限额', severity: 'error' as const },
      ],
    };

    const updated = applyBlueprintDiff(baseSpec, diff);

    expect(updated.entities.length).toBe(2);
    expect(updated.entities.find((e) => e.name === 'orders')).toBeDefined();
    const customer = updated.entities.find((e) => e.name === 'customers');
    expect(Array.isArray(customer?.fields)).toBe(true);
    expect((customer?.fields as any[]).some((f) => f.name === 'vip_status')).toBe(true);

    expect(updated.actions.length).toBe(2);
    expect(updated.rules.length).toBe(1);
    expect(updated.rules[0].code).toBe('MAX_ORDER_LIMIT');
  });
});
