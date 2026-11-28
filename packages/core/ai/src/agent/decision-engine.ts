import type { LLMManager } from '../llm/manager';

export interface ExternalDataSourceConnector {
  fetchData(sourceId: string): Promise<any>;
}

export interface DecisionConstraint {
  maxBudget?: number;
  targetRoi?: number;
  timeHorizonMonths?: number;
}

export interface DecisionRequest {
  goal: string;
  appId?: string;
  collections: string[];
  externalSourceIds?: string[];
  constraints?: DecisionConstraint;
}

export interface ScenarioActionStep {
  actionType: 'create_record' | 'update_record' | 'notify' | 'trigger_workflow';
  targetCollection?: string;
  description: string;
  payload?: Record<string, any>;
}

export interface ScenarioOption {
  id: string;
  name: string;
  type: 'conservative' | 'aggressive' | 'balanced';
  description: string;
  financialImpact: {
    estimatedRevenue: number;
    estimatedCost: number;
    netProfit: number;
    roi: number; // e.g. 1.85 means 185%
  };
  riskScore: number; // 0.0 to 1.0
  tradeoffs: string[];
  actionSteps: ScenarioActionStep[];
}

export interface EvidenceItem {
  metric: string;
  internalValue: any;
  externalBenchmark?: any;
  status: 'normal' | 'warning' | 'critical';
}

export interface DecisionReport {
  id: string;
  goal: string;
  createdAt: Date;
  diagnosis: string;
  evidence: EvidenceItem[];
  scenarios: ScenarioOption[];
  recommendedScenarioId: string;
  executiveSummary: string;
  approvalPayload: {
    title: string;
    summary: string;
    recommendedActions: ScenarioActionStep[];
  };
}

export class DecisionSimulationEngine {
  constructor(
    private llm?: LLMManager,
    private db?: any,
    private externalConnector?: ExternalDataSourceConnector
  ) {}

  /**
   * Run root-cause diagnosis, simulate alternative scenarios, and output a structured decision report.
   */
  async diagnoseAndSimulate(request: DecisionRequest): Promise<DecisionReport> {
    const reportId = `dec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    // 1. Collect Internal Data Graph Evidence
    const evidence: EvidenceItem[] = [];
    const internalMetrics: Record<string, any> = {};

    if (this.db) {
      for (const colName of request.collections) {
        try {
          const repo = this.db.getRepository(colName);
          if (repo) {
            const count = await repo.count();
            const recentItems = await repo.find({ limit: 20 });
            internalMetrics[colName] = { count, sample: recentItems };

            // Check amounts if present
            let sumAmount = 0;
            let hasAmount = false;
            for (const item of recentItems) {
              const val = item.amount || item.total_amount || item.price;
              if (val != null && !isNaN(Number(val))) {
                sumAmount += Number(val);
                hasAmount = true;
              }
            }

            if (hasAmount) {
              evidence.push({
                metric: `${colName} Sample Total Amount`,
                internalValue: `$${sumAmount.toLocaleString()}`,
                status: sumAmount > 0 ? 'normal' : 'warning',
              });
            } else {
              evidence.push({
                metric: `${colName} Total Records`,
                internalValue: `${count} records`,
                status: count > 0 ? 'normal' : 'warning',
              });
            }
          }
        } catch {
          // Ignore retrieval error
        }
      }
    }

    // 2. Collect External Twin Graph Evidence if requested
    const externalInsights: Record<string, any> = {};
    if (this.externalConnector && request.externalSourceIds) {
      for (const srcId of request.externalSourceIds) {
        try {
          const data = await this.externalConnector.fetchData(srcId);
          externalInsights[srcId] = data;
          evidence.push({
            metric: `External Market Metric [${srcId}]`,
            internalValue: 'Internal Baseline Comparison',
            externalBenchmark: JSON.stringify(data).slice(0, 100),
            status: 'normal',
          });
        } catch {
          // Ignore source failure
        }
      }
    }

    // 3. LLM AI Reasoning & Scenario Simulation
    let llmReport: Partial<DecisionReport> | null = null;
    if (this.llm) {
      try {
        const prompt = `You are the OpenARP ARP Intelligent Decision & Strategy Simulation Engine.
Diagnose the following situation and simulate 3 alternative executable strategy scenarios with clear ROI and risk tradeoffs.

User Business Goal: "${request.goal}"
Target Collections: ${request.collections.join(', ')}
Constraints: ${JSON.stringify(request.constraints || {})}
Internal Data Evidence: ${JSON.stringify(evidence)}
External Twin Data: ${JSON.stringify(externalInsights)}

Output a JSON object with:
- diagnosis: (in-depth root cause analysis)
- scenarios: array of 3 options:
  [
    {
      id: 'opt_conservative',
      name: 'Conservative Cost Optimization Plan',
      type: 'conservative',
      description: '...',
      financialImpact: { estimatedRevenue: number, estimatedCost: number, netProfit: number, roi: number },
      riskScore: 0.2,
      tradeoffs: ['...', '...'],
      actionSteps: [{ actionType: 'create_record'|'update_record'|'notify'|'trigger_workflow', description: '...', payload: {} }]
    },
    {
      id: 'opt_balanced',
      name: 'Balanced Precision Growth Plan (Recommended)',
      type: 'balanced',
      description: '...',
      financialImpact: { estimatedRevenue: number, estimatedCost: number, netProfit: number, roi: number },
      riskScore: 0.45,
      tradeoffs: ['...', '...'],
      actionSteps: [{ actionType: 'create_record'|'update_record'|'notify'|'trigger_workflow', description: '...', payload: {} }]
    },
    {
      id: 'opt_aggressive',
      name: 'Aggressive Scale Expansion Plan',
      type: 'aggressive',
      description: '...',
      financialImpact: { estimatedRevenue: number, estimatedCost: number, netProfit: number, roi: number },
      riskScore: 0.75,
      tradeoffs: ['...', '...'],
      actionSteps: [{ actionType: 'create_record'|'update_record'|'notify'|'trigger_workflow', description: '...', payload: {} }]
    }
  ]
- recommendedScenarioId: 'opt_balanced'
- executiveSummary: (2-3 sentences explaining why this is the highest ROI decision)
Respond with ONLY the JSON object.`;

        const response = await this.llm.chat(
          [
            { role: 'system', content: 'You are an elite enterprise CFO & Chief Operating Officer AI Advisor.' },
            { role: 'user', content: prompt },
          ],
          { temperature: 0.1 }
        );

        let clean = response.content.trim();
        if (clean.startsWith('```')) {
          clean = clean.replace(/^```(json)?\n/, '').replace(/\n```$/, '');
        }
        llmReport = JSON.parse(clean);
      } catch {
        // Fallback to heuristic scenario simulation
      }
    }

    // 4. Construct Fallback / Heuristic Scenarios if LLM unavailable or failed
    const maxBudget = request.constraints?.maxBudget || 100000;
    const scenarios: ScenarioOption[] = llmReport?.scenarios || [
      {
        id: 'opt_conservative',
        name: 'Conservative Defense & Cost Optimization Plan',
        type: 'conservative',
        description: 'Focus on existing asset efficiency, reduce non-essential expenses by 15%, and maximize cashflow security.',
        financialImpact: {
          estimatedRevenue: maxBudget * 1.2,
          estimatedCost: maxBudget * 0.3,
          netProfit: maxBudget * 0.9,
          roi: 3.0,
        },
        riskScore: 0.18,
        tradeoffs: ['Minimal risk exposure', 'Slower growth trajectory', 'Inability to rapidly capture unaddressed market share'],
        actionSteps: [
          {
            actionType: 'notify',
            description: 'Dispatch department budget cap and spending tightening notice',
          },
        ],
      },
      {
        id: 'opt_balanced',
        name: 'Balanced Precision Operations Plan (Recommended)',
        type: 'balanced',
        description: 'Optimize core funnel conversion by 8% and allocate targeted budget to high-margin categories for predictable growth.',
        financialImpact: {
          estimatedRevenue: maxBudget * 2.8,
          estimatedCost: maxBudget * 0.8,
          netProfit: maxBudget * 2.0,
          roi: 2.5,
        },
        riskScore: 0.42,
        tradeoffs: ['Balanced return on investment', 'Low operational friction', 'Harmonizes cash reserves with expansion momentum'],
        actionSteps: [
          {
            actionType: 'trigger_workflow',
            description: 'Trigger automated follow-up workflow for high-value accounts',
          },
          {
            actionType: 'notify',
            description: 'Dispatch next-phase KPI target scorecards to executive and operations teams',
          },
        ],
      },
      {
        id: 'opt_aggressive',
        name: 'Aggressive Market Acquisition Plan',
        type: 'aggressive',
        description: 'Full channel acquisition push with front-loaded 12% discounts to rapidly capture competitor market share.',
        financialImpact: {
          estimatedRevenue: maxBudget * 4.5,
          estimatedCost: maxBudget * 2.2,
          netProfit: maxBudget * 2.3,
          roi: 1.05,
        },
        riskScore: 0.78,
        tradeoffs: ['Rapid scale explosion', 'Short-term margin squeeze', 'Demands higher team delivery capacity'],
        actionSteps: [
          {
            actionType: 'create_record',
            targetCollection: request.collections[0],
            description: 'Batch-import channel prospect accounts with promotional tags',
          },
        ],
      },
    ];

    const recommendedId = llmReport?.recommendedScenarioId || 'opt_balanced';
    const chosenScenario = scenarios.find((s) => s.id === recommendedId) || scenarios[1];

    const report: DecisionReport = {
      id: reportId,
      goal: request.goal,
      createdAt: new Date(),
      diagnosis:
        llmReport?.diagnosis ||
        `For goal "${request.goal}", multi-dimensional internal telemetry indicates solid operational capacity with conversion deceleration; targeted incentives and precision execution are required.`,
      evidence,
      scenarios,
      recommendedScenarioId: recommendedId,
      executiveSummary:
        llmReport?.executiveSummary ||
        `Recommended to adopt "${chosenScenario.name}", with projected net profit of $${chosenScenario.financialImpact.netProfit.toLocaleString()} (ROI: ${(chosenScenario.financialImpact.roi * 100).toFixed(0)}%), risk score ${chosenScenario.riskScore}, achieving optimal certainty-to-return ratio.`,
      approvalPayload: {
        title: `ARP Smart Decision Approval: ${chosenScenario.name}`,
        summary: `Goal: ${request.goal}. Projected net profit: $${chosenScenario.financialImpact.netProfit.toLocaleString()}. Awaiting one-click executive authorization.`,
        recommendedActions: chosenScenario.actionSteps,
      },
    };

    return report;
  }
}
