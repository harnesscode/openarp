import { describe, it, expect, vi } from 'vitest';
import {
  DecisionSimulationEngine,
  ProactiveAgentManager,
  ApprovalManager,
} from '../index';
import type { ExternalDataSourceConnector } from '../index';

describe('Smart Decision & Scenario Simulation Engine (ARP 2.3)', () => {
  it('generates multi-scenario financial impacts, trade-offs and approval payload', async () => {
    const mockDb = {
      getRepository: vi.fn(() => ({
        count: vi.fn(async () => 45),
        find: vi.fn(async () => [
          { id: 1, amount: 25000.0, status: 'won' },
          { id: 2, amount: 80000.0, status: 'lost' },
        ]),
      })),
    };

    const mockConnector: ExternalDataSourceConnector = {
      fetchData: vi.fn(async () => [
        { competitor: 'Alpha Corp', avgDiscount: '15%' },
      ]),
    };

    const engine = new DecisionSimulationEngine(undefined, mockDb, mockConnector);

    const report = await engine.diagnoseAndSimulate({
      goal: 'Analyze root causes of quarterly deal win-rate drop and formulate budget-constrained revival strategies',
      collections: ['app_crm_deals'],
      externalSourceIds: ['competitor_intel'],
      constraints: {
        maxBudget: 80000,
        targetRoi: 2.0,
      },
    });

    expect(report.scenarios.length).toBe(3);
    const types = report.scenarios.map((s) => s.type);
    expect(types).toContain('conservative');
    expect(types).toContain('balanced');
    expect(types).toContain('aggressive');

    const balancedOption = report.scenarios.find((s) => s.type === 'balanced')!;
    expect(balancedOption.financialImpact.roi).toBeGreaterThan(1.0);
    expect(balancedOption.financialImpact.netProfit).toBeGreaterThan(0);
    expect(balancedOption.tradeoffs.length).toBeGreaterThan(0);

    expect(report.approvalPayload).toBeDefined();
    expect(report.approvalPayload.title).toContain('ARP Smart Decision Approval');
    expect(report.approvalPayload.recommendedActions.length).toBeGreaterThan(0);
  });
});

describe('Proactive 7x24 Agent Runner & Monitoring (ARP 2.1)', () => {
  it('detects healthy status when all metrics are within safe thresholds', async () => {
    const mockDb = {
      getRepository: vi.fn(() => ({
        count: vi.fn(async () => 5),
        find: vi.fn(async () => [{ stock_quantity: 150 }]),
      })),
    };

    const manager = new ProactiveAgentManager(mockDb);
    manager.registerAgent({
      id: 'agent_inventory_guardian',
      name: 'Intelligent Inventory Guardian',
      appId: 'app_wms',
      enabled: true,
      monitoringTargets: {
        collections: ['app_wms_products'],
        metrics: [
          {
            name: 'Low Inventory Alert',
            collection: 'app_wms_products',
            field: 'stock_quantity',
            aggregation: 'min',
            threshold: { operator: '<=', value: 30 },
            severity: 'critical',
          },
        ],
      },
      actionSpace: {
        canNotify: true,
        canCreateRecord: false,
        canUpdateRecord: false,
        canTriggerWorkflow: false,
      },
    });

    const res = await manager.runInspection('agent_inventory_guardian');
    expect(res.status).toBe('healthy');
    expect(res.violations.length).toBe(0);
    expect(res.auditLogs.some((l) => l.includes('All business metrics within safe waterlines'))).toBe(true);
  });

  it('triggers anomaly, runs decision simulation, and submits 1-click executive approval request when high-risk actions are required', async () => {
    const mockDb = {
      getRepository: vi.fn(() => ({
        count: vi.fn(async () => 1),
        find: vi.fn(async () => [{ stock_quantity: 12 }]), // 12 <= 30 triggers violation
      })),
    };

    const decisionEngine = new DecisionSimulationEngine(undefined, mockDb);
    const approvalManager = new ApprovalManager();
    const manager = new ProactiveAgentManager(mockDb, decisionEngine, approvalManager);

    manager.registerAgent({
      id: 'agent_wms_proactive',
      name: 'Warehouse Supply Chain Proactive Optimization Agent',
      appId: 'app_wms',
      enabled: true,
      monitoringTargets: {
        collections: ['app_wms_products'],
        metrics: [
          {
            name: 'Critical Safety Stock Depletion Warning',
            collection: 'app_wms_products',
            field: 'stock_quantity',
            aggregation: 'min',
            threshold: { operator: '<=', value: 30 },
            severity: 'critical',
          },
        ],
      },
      actionSpace: {
        canNotify: true,
        canCreateRecord: true,
        canUpdateRecord: true,
        canTriggerWorkflow: true,
        requiresApproval: ['trigger_workflow', 'create_record'], // Requires manager signoff!
      },
    });

    const res = await manager.runInspection('agent_wms_proactive');
    expect(res.status).toBe('awaiting_approval');
    expect(res.violations.length).toBe(1);
    expect(res.violations[0].actualValue).toBe(12);
    expect(res.decisionReport).toBeDefined();

    // Verify approval request was generated and registered in ApprovalManager
    expect(res.approvalRequest).toBeDefined();
    expect(res.approvalRequest?.status).toBe('pending');
    expect(res.approvalRequest?.approvers).toContain('admin');

    const pendingList = approvalManager.getPendingForApprover('admin');
    expect(pendingList.length).toBe(1);
    expect(pendingList[0].id).toBe(res.approvalRequest?.id);
  });
});
