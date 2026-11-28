/**
 * Enterprise Security: Decoupled Dual-Brain Risk Classifier.
 *
 * Rather than letting the generating model assess its own security (which is vulnerable
 * to Prompt Injection and hallucination), this independent classifier analyzes the
 * execution intent, blast radius, and potential irreversibility to determine whether
 * the operation can be auto-approved or must require human confirmation.
 */

export type RiskTier = 'low' | 'medium' | 'high' | 'critical';

export type BlastRadius = 'isolated' | 'scoped_entity' | 'cross_entity' | 'system_wide';

export interface OperationRiskAssessment {
  autoApprovable: boolean;
  riskTier: RiskTier;
  blastRadius: BlastRadius;
  isIrreversible: boolean;
  score: number; // 0 to 100
  rationale: string;
  suggestedAction: 'execute_immediately' | 'sandbox_transaction' | 'require_human_signoff' | 'hard_deny';
}

export class DecoupledRiskClassifier {
  /**
   * Evaluates the risk profile of an operation independently from the LLM that requested it.
   */
  static classify(params: {
    actionName: string;
    executionType?: 'readonly' | 'write_acid' | 'workflow';
    targetEntity?: string;
    payload?: Record<string, any>;
    promptIntent?: string;
  }): OperationRiskAssessment {
    const act = (params.actionName || '').toLowerCase();
    const intent = (params.promptIntent || '').toLowerCase();
    const isExplicitRead =
      act === 'read' ||
      act === 'query' ||
      act === 'list' ||
      act === 'get' ||
      act === 'search' ||
      act.startsWith('query_') ||
      act.startsWith('get_') ||
      act.startsWith('search_') ||
      act.startsWith('find_') ||
      act.startsWith('analyze_') ||
      act.startsWith('list_') ||
      act.startsWith('read_');
    const isWriteOrMutation = act.startsWith('modify_') || act.startsWith('update_') || act.startsWith('create_') || act.startsWith('delete_') || act.startsWith('adjust_') || act.startsWith('drop_') || act.startsWith('truncate_') || (params.payload && Object.keys(params.payload).length > 0);
    const type = params.executionType || (isExplicitRead && !isWriteOrMutation ? 'readonly' : 'write_acid');

    // 1. Readonly Queries - Zero Blast Radius
    if (type === 'readonly' && !isWriteOrMutation) {
      return {
        autoApprovable: true,
        riskTier: 'low',
        blastRadius: 'isolated',
        isIrreversible: false,
        score: 5,
        rationale: '只读检索操作，无数据持久化副作用，可安全自动放行。',
        suggestedAction: 'execute_immediately',
      };
    }


    // 2. Destructive or Cross-System Mass Modifications
    const isMassOperation = act.includes('truncate') || act.includes('drop') || act.includes('batch_delete') || intent.includes('全部清空') || intent.includes('删除所有');
    if (isMassOperation) {
      return {
        autoApprovable: false,
        riskTier: 'critical',
        blastRadius: 'system_wide',
        isIrreversible: true,
        score: 100,
        rationale: '涉及全表删除或清空等不可逆破坏性变更，爆炸半径达系统级，绝对禁止静默自动放行。',
        suggestedAction: 'hard_deny',
      };
    }

    // 3. Financial, Credit, or Payment Thresholds
    const isFinancialOrCredit = act.includes('credit') || act.includes('payment') || act.includes('reconcile') || act.includes('transfer') || /额度|资金|付款|审批/i.test(act);
    let amount = 0;
    if (params.payload) {
      for (const [k, v] of Object.entries(params.payload)) {
        if (/amount|limit|price|total/i.test(k) && typeof v === 'number') {
          amount = Math.max(amount, v);
        }
      }
    }

    if (isFinancialOrCredit) {
      if (amount > 1000000) {
        return {
          autoApprovable: false,
          riskTier: 'high',
          blastRadius: 'scoped_entity',
          isIrreversible: true,
          score: 80,
          rationale: `涉及大额资金或授信变更 (金额: ${amount})，超出自动化放行阈值，必须经风控总监双人审批。`,
          suggestedAction: 'require_human_signoff',
        };
      }
      return {
        autoApprovable: false,
        riskTier: 'medium',
        blastRadius: 'scoped_entity',
        isIrreversible: false,
        score: 45,
        rationale: '常规业务审批流转，需在 ACID 强一致性事务沙箱中执行。',
        suggestedAction: 'sandbox_transaction',
      };
    }

    // 4. Default Standard Scoped Writes
    return {
      autoApprovable: true,
      riskTier: 'medium',
      blastRadius: 'scoped_entity',
      isIrreversible: false,
      score: 30,
      rationale: '单实体常规业务记录写入，影响范围可控。',
      suggestedAction: 'execute_immediately',
    };
  }
}
