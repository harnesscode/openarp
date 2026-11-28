import { describe, it, expect, beforeEach } from 'vitest';
import { CrmDomainStore } from '../crm-slice';
import { DeterministicExecutionRail, HARD_RULES } from '../deterministic-rail';
import { createCrmNarrowTools, createApprovalCardDSL, createSuccessCardDSL } from '../crm-tools';
import {
  initAgentHarnessEngine,
  getPiHarnessAdapter,
  resolvePiHarnessApproval,
} from '../harness-bridge';
import {
  saveAgentHarnessSession,
  getLatestAgentHarnessSessionForThread,
} from '@agent-native/core/agent/harness';

describe('CRM Customer Credit & Margin Analysis Vertical Slice', () => {
  let store: CrmDomainStore;
  let rail: DeterministicExecutionRail;
  let tools: ReturnType<typeof createCrmNarrowTools>;

  beforeEach(async () => {
    process.env.DATABASE_URL = 'pglite://memory';
    await initAgentHarnessEngine();

    store = new CrmDomainStore();
    rail = new DeterministicExecutionRail(store);
    tools = createCrmNarrowTools(store, rail);
  });

  describe('1. Read-only path: Ad-hoc insight into customer margin and financial metrics', () => {
    it('correctly retrieves and identifies low margin warning customer (Hongda Technology 14.2% < 15%)', async () => {
      const result = await tools.analyze_customer_margin.execute({ customerName: 'Hongda Technology' });

      expect(result.found).toBe(true);
      expect(result.customer.name).toBe('Hongda Technology');
      expect(result.customer.creditLimit).toBe(500000);
      expect(result.financialMetrics.marginRate).toBe('14.2%');
      expect(result.financialMetrics.marginStatus).toBe('warning_low_margin');
      expect(result.financialMetrics.warning).toContain('Risk Warning');
    });

    it('correctly identifies healthy high margin customer (Blue Ocean Industrial 28.5%)', async () => {
      const result = await tools.analyze_customer_margin.execute({ customerName: 'Blue Ocean Industrial' });

      expect(result.found).toBe(true);
      expect(result.financialMetrics.marginRate).toBe('28.5%');
      expect(result.financialMetrics.marginStatus).toBe('healthy');
      expect(result.financialMetrics.warning).toBe('Financial status healthy');
    });
  });

  describe('2. Human-in-the-loop card: Write operation interception and Generative UI DSL generation', () => {
    it('generates standard OperationConfirmCard approval card DSL', () => {
      const customer = store.getCustomer('CUST_001')!;
      const approvalCard = createApprovalCardDSL({
        approvalId: 'appr_req_1001',
        tool: 'grant_credit',
        input: {
          customerId: 'CUST_001',
          requestedLimit: 2000000,
          reason: 'Strategic procurement quota expansion for East China region',
        },
        customer,
      });

      expect(approvalCard.type).toBe('OperationConfirmCard');
      expect(approvalCard.props.status).toBe('pending_approval');
      expect(approvalCard.props.summary).toContain('Hongda Technology');
      expect(approvalCard.props.summary).toContain('2,000,000');

      // Verify diff items
      const diff = approvalCard.props.diff;
      expect(diff).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ label: 'Current Credit Limit', value: '$500,000' }),
          expect.objectContaining({ label: 'Proposed Credit Limit', value: '$2,000,000', highlight: true }),
          expect.objectContaining({ label: 'Margin Health', status: 'warning' }),
        ])
      );

      expect(approvalCard.props.approvalPayload.approvalId).toBe('appr_req_1001');
      expect(approvalCard.props.approvalPayload.requestedLimit).toBe(2000000);
    });
  });

  describe('3. Deterministic execution rail: Multi-tier safety guards for permissions and hard constraints', () => {
    it('intercepts unauthorized role: Sales rep (sales_rep) cannot execute credit adjustments', async () => {
      const res = await rail.executeCreditGrant(
        { customerId: 'CUST_001', requestedLimit: 1000000, reason: 'Sales self-submission' },
        { userEmail: 'sales@openarp.io', userRole: 'sales_rep' }
      );

      expect(res.success).toBe(false);
      expect(res.errorCode).toBe('PERMISSION_DENIED');
      expect(res.error).toContain('Permission Denied');

      // Ensure store was not modified
      expect(store.getCustomer('CUST_001')?.creditLimit).toBe(500000);
      expect(store.getAuditLogs()).toHaveLength(0);
    });

    it('intercepts hard constraint 1: Exceeds single credit absolute limit ($5,000,000)', async () => {
      const res = await rail.executeCreditGrant(
        { customerId: 'CUST_002', requestedLimit: 6000000, reason: 'Rapid expansion' },
        { userEmail: 'cfo@openarp.io', userRole: 'finance_director' }
      );

      expect(res.success).toBe(false);
      expect(res.errorCode).toBe('RULE_VIOLATION');
      expect(res.error).toContain('Single credit limit cannot exceed');
      expect(store.getCustomer('CUST_002')?.creditLimit).toBe(1200000);
    });

    it('intercepts hard constraint 2: Low-margin customer (Hongda Technology 14.2%) exceeds risk limit ($2,500,000)', async () => {
      const res = await rail.executeCreditGrant(
        { customerId: 'CUST_001', requestedLimit: 3000000, reason: 'Non-compliant excess credit for low margin' },
        { userEmail: 'cfo@openarp.io', userRole: 'finance_director' }
      );

      expect(res.success).toBe(false);
      expect(res.errorCode).toBe('RULE_VIOLATION');
      expect(res.error).toContain('Risk Constraint Intercepted');
      expect(res.error).toContain('low margin warning');
      expect(store.getCustomer('CUST_001')?.creditLimit).toBe(500000);
    });
  });

  describe('4. Deterministic execution rail: Compliant persistence and immutable audit trail (ACID Commit)', () => {
    it('approves compliant credit for finance director: physically commits and generates audit log and success card DSL', async () => {
      const payload = {
        customerId: 'CUST_001',
        requestedLimit: 2000000,
        reason: 'Hedging guarantee plan for core East China supplier',
      };
      const context = {
        userEmail: 'finance_head@openarp.io',
        userRole: 'finance_director' as const,
      };

      const res = await rail.executeCreditGrant(payload, context);

      expect(res.success).toBe(true);
      expect(res.transactionId).toBeDefined();
      expect(res.updatedCustomer?.creditLimit).toBe(2000000);

      // Verify domain store updated
      const updatedInStore = store.getCustomer('CUST_001')!;
      expect(updatedInStore.creditLimit).toBe(2000000);

      // Verify non-repudiation audit entry
      const logs = store.getAuditLogs();
      expect(logs).toHaveLength(1);
      const audit = logs[0];
      expect(audit.customerId).toBe('CUST_001');
      expect(audit.customerName).toBe('Hongda Technology');
      expect(audit.previousLimit).toBe(500000);
      expect(audit.newLimit).toBe(2000000);
      expect(audit.operatorEmail).toBe('finance_head@openarp.io');
      expect(audit.transactionId).toBe(res.transactionId);

      // Verify Generative UI ActionSuccessCard DSL
      const successCard = createSuccessCardDSL(res);
      expect(successCard.type).toBe('ActionSuccessCard');
      expect(successCard.props.status).toBe('completed');
      expect(successCard.props.newCreditLimit).toBe('$2,000,000');
      expect(successCard.props.transactionId).toBe(res.transactionId);
    });
  });

  describe('5. Harness lifecycle and approval flow integration', () => {
    it('Harness adapter supports hostTools and approval breakpoints, saving session snapshots in SQL', async () => {
      const threadId = `crm_thread_${Date.now()}`;
      const adapter = getPiHarnessAdapter({
        permissionMode: 'allow-reads',
        thinkingLevel: 'medium',
      });

      expect(adapter.capabilities.hostTools).toBe(true);
      expect(adapter.capabilities.resumable).toBe(true);
      expect(adapter.capabilities.approvals).toBe(true);

      const savedSession = await saveAgentHarnessSession({
        id: `sess_crm_${Date.now()}`,
        harnessName: 'ai-sdk-harness:pi',
        threadId,
        status: 'idle',
        pendingApproval: {
          id: 'appr_crm_889',
          tool: 'grant_credit',
          message: 'Waiting for finance director approval on credit adjustment',
          input: { customerId: 'CUST_001', requestedLimit: 2000000 },
        },
        resumeState: {
          step: 'waiting_human_approval',
          customerId: 'CUST_001',
        },
        ownerEmail: 'finance_head@openarp.io',
      });

      expect(savedSession.id).toBeDefined();

      // Retrieve session to verify zero-replay resumeState
      const loaded = await getLatestAgentHarnessSessionForThread(threadId, 'ai-sdk-harness:pi');
      expect(loaded).not.toBeNull();
      expect(loaded?.status).toBe('idle');
      expect((loaded?.pendingApproval as any).tool).toBe('grant_credit');
      expect((loaded?.resumeState as any).step).toBe('waiting_human_approval');

      // Test lifecycle approval resolver helper
      const lifecycleResult = await resolvePiHarnessApproval({
        runId: `run_mock_${Date.now()}`,
        approvalId: 'appr_crm_889',
        approved: true,
        message: 'Finance director signed offline, approved for release',
        ownerEmail: 'finance_head@openarp.io',
      });

      // Returns lifecycle result indicating session status or non-fatal resolution
      expect(lifecycleResult).toBeDefined();
      expect(typeof lifecycleResult.ok).toBe('boolean');
    });
  });
});
