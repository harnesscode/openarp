import { describe, it, expect } from 'vitest';
import {
  detectConstraintConflicts,
  checkSemanticDrift,
  createDecisionRecord,
  verifyDecisionIntegrity,
  evaluateActionGuard,
  type BlueprintSpec,
  type BlueprintRule,
} from '../blueprint';

describe('Enterprise Business Blueprint Guard Architecture', () => {
  describe('Formal Constraint Conflict Solver', () => {
    it('detects numerical contradictions where no valid domain solution exists', () => {
      const rules: BlueprintRule[] = [
        {
          code: 'CREDIT_CAP_MAX_1M',
          desc: '信用上限最高不超过 100 万',
          severity: 'error',
          expression: {
            entity: 'customers',
            field: 'credit_limit',
            operator: '<=',
            value: 1000000,
          },
        },
        {
          code: 'VIP_MIN_CREDIT_2M',
          desc: 'VIP 客户信用额度必须大于 200 万',
          severity: 'error',
          expression: {
            entity: 'customers',
            field: 'credit_limit',
            operator: '>=',
            value: 2000000,
          },
        },
      ];

      const conflicts = detectConstraintConflicts(rules);
      expect(conflicts.length).toBeGreaterThan(0);
      expect(conflicts[0].conflictType).toBe('contradiction');
      expect(conflicts[0].severity).toBe('critical');
      expect(conflicts[0].description).toContain('无解区间');
    });

    it('detects duplicate and shadowed rules', () => {
      const rules: BlueprintRule[] = [
        {
          code: 'RULE_ORDER_MAX',
          desc: '订单额度上限 50 万',
          severity: 'error',
          priority: 50,
          expression: {
            entity: 'orders',
            field: 'amount',
            operator: '<=',
            value: 500000,
          },
        },
        {
          code: 'RULE_ORDER_MAX',
          desc: '重复定义的订单限额',
          severity: 'error',
          priority: 50,
        },
      ];

      const conflicts = detectConstraintConflicts(rules);
      expect(conflicts.some((c) => c.conflictType === 'redundant' || c.conflictType === 'shadowed')).toBe(true);
    });
  });

  describe('Semantic Drift & Regression Guard', () => {
    const baselineSpec: BlueprintSpec = {
      entities: [
        {
          name: 'customers',
          label: '客户主数据',
          fields: [
            { name: 'id', type: 'string', label: 'ID', required: true },
            { name: 'credit_limit', type: 'decimal', label: '授信额度', required: true },
            { name: 'status', type: 'string', label: '状态' },
          ],
        },
        {
          name: 'orders',
          label: '业务订单',
          fields: [
            { name: 'id', type: 'string', label: 'ID', required: true },
            { name: 'amount', type: 'decimal', label: '金额', required: true },
          ],
        },
      ],
      actions: [
        {
          name: 'approve_credit',
          label: '授信审批',
          type: 'write_acid',
          riskLevel: 'high',
        },
      ],
      rules: [
        {
          code: 'CREDIT_HARD_CAP',
          desc: '不可超授信额度下单',
          severity: 'error',
        },
      ],
    };

    it('flags regression if a core entity is dropped during conversational refinement', () => {
      const refinedSpec: BlueprintSpec = {
        ...baselineSpec,
        entities: [baselineSpec.entities[0]], // dropped 'orders'
      };

      const drift = checkSemanticDrift(baselineSpec, refinedSpec);
      expect(drift.hasDrift).toBe(true);
      expect(drift.droppedEntities).toContain('orders');
      expect(drift.passed).toBe(false);
    });

    it('flags breaking field removal on surviving entity', () => {
      const refinedSpec: BlueprintSpec = {
        ...baselineSpec,
        entities: [
          {
            name: 'customers',
            label: '客户主数据',
            fields: [
              { name: 'id', type: 'string', label: 'ID', required: true },
              // dropped required credit_limit
            ],
          },
          baselineSpec.entities[1],
        ],
      };

      const drift = checkSemanticDrift(baselineSpec, refinedSpec);
      expect(drift.hasDrift).toBe(true);
      expect(drift.breakingFieldChanges.some((c) => c.field === 'credit_limit')).toBe(true);
    });

    it('flags invariant rule downgrades from error to warning', () => {
      const refinedSpec: BlueprintSpec = {
        ...baselineSpec,
        rules: [
          {
            code: 'CREDIT_HARD_CAP',
            desc: '不可超授信额度下单',
            severity: 'warning', // downgraded!
          },
        ],
      };

      const drift = checkSemanticDrift(baselineSpec, refinedSpec);
      expect(drift.hasDrift).toBe(true);
      expect(drift.weakenedRules.some((r) => r.code === 'CREDIT_HARD_CAP')).toBe(true);
    });
  });

  describe('Immutable Decision Provenance Ledger', () => {
    const sampleSpec: BlueprintSpec = {
      entities: [
        { name: 'customers', label: '客户', fields: [{ name: 'id', type: 'string', label: 'ID' }] },
      ],
      actions: [],
      rules: [],
    };

    it('generates cryptographic SHA-256 hash and verifies integrity', () => {
      const record = createDecisionRecord({
        version: '1.0.0',
        author: 'Chief Architect',
        authorRole: 'Enterprise Business Owner',
        intentText: '构建企业客户授信与订单管控蓝图',
        rationale: '基于核心内控规范与DDD实体模型提取',
        diffSummary: '初始构建客户实体',
        spec: sampleSpec,
      });

      expect(record.provenanceHash).toBeDefined();
      expect(record.provenanceHash.length).toBe(64); // SHA-256 hex string
      expect(record.hash).toBe(record.provenanceHash);

      const isValid = verifyDecisionIntegrity(record, sampleSpec);
      expect(isValid).toBe(true);
    });

    it('detects tampering if spec is modified behind the record', () => {
      const record = createDecisionRecord({
        version: '1.0.0',
        author: 'Chief Architect',
        intentText: '创建客户档案',
        rationale: '合规标准',
        diffSummary: '创建',
        spec: sampleSpec,
      });

      const tamperedSpec: BlueprintSpec = {
        ...sampleSpec,
        entities: [
          { name: 'tampered_table', label: '篡改表', fields: [] },
        ],
      };

      const isValid = verifyDecisionIntegrity(record, tamperedSpec);
      expect(isValid).toBe(false);
    });
  });

  describe('Runtime Deterministic Action Guard', () => {
    const spec: BlueprintSpec = {
      entities: [
        { name: 'orders', label: '订单', fields: [{ name: 'amount', type: 'decimal', label: '金额' }] },
      ],
      actions: [
        {
          name: 'approve_order',
          label: '订单审批',
          type: 'write_acid',
          riskLevel: 'high',
          governingRules: ['ORDER_MAX_AMOUNT_100K'],
        },
      ],
      rules: [
        {
          code: 'ORDER_MAX_AMOUNT_100K',
          desc: '单笔订单金额不得超过 100,000 元',
          severity: 'error',
          actionOnViolation: 'reject',
          expression: {
            entity: 'orders',
            field: 'amount',
            operator: '<=',
            value: 100000,
          },
        },
      ],
    };

    it('blocks action execution when payload violates numerical invariant rule', () => {
      const guardResult = evaluateActionGuard(
        'approve_order',
        { amount: 150000 },
        spec,
      );

      expect(guardResult.allowed).toBe(false);
      expect(guardResult.violatedRule?.code).toBe('ORDER_MAX_AMOUNT_100K');
      expect(guardResult.reason).toContain('风控拦截');
    });

    it('allows action execution when payload satisfies all invariant rules', () => {
      const guardResult = evaluateActionGuard(
        'approve_order',
        { amount: 80000 },
        spec,
      );

      expect(guardResult.allowed).toBe(true);
      expect(guardResult.violatedRule).toBeUndefined();
    });
  });
});
