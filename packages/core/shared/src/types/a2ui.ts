/**
 * A2UI Component DSL Specifications
 * Aligned with Section 5.4 of docs/ai_native_architecture_proposal.md
 * (Dynamic Generative UI Runtime: Vercel AI SDK Core / Pi Token Stream)
 */

export type A2UIComponentType =
  | 'ActionCockpit'
  | 'MetricCompareGrid'
  | 'AlternativeCard'
  | 'InteractiveSimulationSlider'
  | 'WaterfallVisualizer'
  | 'ActionApprovalBar'
  | 'IntelligenceTraceCard';

export interface A2UIComponentNode {
  id: string;
  type: A2UIComponentType;
  props: Record<string, any>;
  children?: A2UIComponentNode[];
  semanticMeta?: {
    elementKey: string;
    elementName: string;
    category?: string;
    summary?: string;
    agentLogic?: string;
    suggestedQuestions?: string[];
  };
}

export interface A2UIDocumentStreamChunk {
  type: 'chunk' | 'complete' | 'error';
  timestamp: number;
  nodeId?: string;
  patch?: Partial<A2UIComponentNode>;
  fullTree?: A2UIComponentNode;
}

// ─────────────────────────────────────────────────────────────────────────────
// Pure AI Engine Perception State Contracts (Zero Node Dependencies)
// ─────────────────────────────────────────────────────────────────────────────

export type PerceptionSource = 
  | 'INTERNAL_TRANSACTION' // Internal operational document transactions (Out-of-the-box core)
  | 'ZERO_CONFIG_FEED'     // Zero-config public market feeds & industry benchmarks
  | 'DIGITAL_TWIN_STRESS'  // Digital twin stress simulation injection
  | 'EXTERNAL_TELEMETRY';  // External advanced telemetry feeds (Optional extension)

export type AnomalySeverity = 'INFO' | 'WARNING' | 'CRITICAL' | 'EMERGENCY';

export interface BusinessSignal {
  id: string;
  source: PerceptionSource;
  entityType: 'PURCHASE_QUOTE' | 'INVENTORY_STOCK' | 'SALES_ORDER' | 'CASHFLOW_GAP' | 'RAW_COMMODITY';
  entityId: string;
  metric: string;
  previousValue: number;
  currentValue: number;
  deltaRatio: number;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface PerceptionAnomaly {
  anomalyId: string;
  severity: AnomalySeverity;
  ruleCode: string;
  title: string;
  description: string;
  signal: BusinessSignal;
  affectedBatches: number;
  estimatedGrossLoss: number;
  confidence: number;
  detectedAt: Date;
}

export interface DecisionPlanAlternative {
  key: 'pathA' | 'pathB' | 'doNothing';
  title: string;
  category: string;
  summary: string;
  confidence: number;
  expectedMarginPreserved: number;
  executionCost: number;
  deliveryImpactDays: number;
  dataPoints: Array<{ label: string; value: string }>;
  suggestedQuestions: string[];
}

export interface ReasoningTraceStep {
  phase: 'PERCEPTION' | 'TOPOLOGY_ASSOCIATION' | 'IMPACT_EVALUATION' | 'PARETO_OPTIMIZATION' | 'GUARDRAIL_AUDIT';
  phaseName: string;
  detail: string;
  status: 'passed' | 'warning' | 'active';
  timestamp: string;
}

export interface ContextualKnowledgeElement {
  key: string;
  elementName: string;
  category: string;
  summary: string;
  agentLogic: string;
  dataPoints: Array<{ label: string; value: string }>;
  suggestedQuestions: string[];
  mockAnswers: Record<string, string>;
}

export interface PerceptionCockpitState {
  activeAnomaly: PerceptionAnomaly;
  waterfallBreakdown: {
    baseProfit: number;
    riskExposure: number;
    hedgingRecovery: number;
    operationalTariff: number;
    netPreserved: number;
    items?: Array<{
      label: string;
      value: number;
      formattedValue: string;
      type: 'base' | 'negative' | 'positive' | 'net';
    }>;
  };
  alternatives: DecisionPlanAlternative[];
  reasoningTrace?: ReasoningTraceStep[];
  contextualKnowledge?: Record<string, ContextualKnowledgeElement>;
  telemetryStatus: {
    mode: 'OUT_OF_THE_BOX_INTERNAL' | 'HYBRID_EXTERNAL';
    internalCdcActive: boolean;
    zeroKeyFeedActive: boolean;
    lastEvaluationDurationMs: number;
  };
}

export interface DynamicA2UIOptions {
  sensitivityValue?: number;
  selectedAlternativeKey?: string;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
}

/**
 * Universal A2UI syntax tree synthesizer dynamically computed by AI cognitive deduction engine (Zero Hardcoding)
 */
export function synthesizeA2UITreeFromAIEngine(
  engineState: PerceptionCockpitState,
  options?: DynamicA2UIOptions
): A2UIComponentNode {
  const { activeAnomaly, waterfallBreakdown, alternatives, telemetryStatus } = engineState;
  const currentPath = options?.selectedAlternativeKey ?? (alternatives[0]?.key || 'pathA');
  const approval = options?.approvalStatus ?? 'pending';
  const sliderVal = options?.sensitivityValue ?? 50;

  // 1. Root Container (ActionCockpit) - Entirely driven by Anomaly entity
  const rootNode: A2UIComponentNode = {
    id: `cockpit_${activeAnomaly.anomalyId}`,
    type: 'ActionCockpit',
    props: {
      title: activeAnomaly.title,
      description: activeAnomaly.description,
      urgency: activeAnomaly.severity.toLowerCase(),
      status: approval === 'approved' ? 'approved' : 'waiting_approval',
      affectedBatches: activeAnomaly.affectedBatches,
      estimatedGrossLoss: activeAnomaly.estimatedGrossLoss,
      confidence: activeAnomaly.confidence,
    },
    semanticMeta: {
      elementKey: activeAnomaly.signal.entityType.toLowerCase(),
      elementName: activeAnomaly.title,
      category: 'Autonomous Perception Event',
      summary: activeAnomaly.description,
      agentLogic: `[Perception Engine Deductions] Rule Code: ${activeAnomaly.ruleCode}. Triggered via Rete heuristic, projecting a gross margin exposure of ~$${activeAnomaly.estimatedGrossLoss.toLocaleString()} based on current order backlog.`,
    },
    children: [],
  };

  // 2. Metric Comparison Grid (MetricCompareGrid) - Populated dynamically from AI metrics
  rootNode.children!.push({
    id: `metric_grid_${activeAnomaly.anomalyId}`,
    type: 'MetricCompareGrid',
    props: {
      items: [
        { label: 'Affected Production Batches', value: `${activeAnomaly.affectedBatches} Batches`, trend: 'neutral' },
        { label: 'Potential Risk Exposure', value: `-$${activeAnomaly.estimatedGrossLoss.toLocaleString()}`, trend: 'negative' },
        { label: 'Projected Hedging Recovery', value: `+$${waterfallBreakdown.hedgingRecovery.toLocaleString()}`, trend: 'positive' },
        { label: 'AI Inference Confidence', value: `${(activeAnomaly.confidence * 100).toFixed(1)}%`, trend: 'positive' },
      ],
    },
  });

  // 3. Alternatives Container - Iterates over deduced plan alternatives
  const alternativesContainer: A2UIComponentNode = {
    id: 'alternatives_container',
    type: 'ActionCockpit',
    props: { layout: 'alternatives_list', selectedPath: currentPath },
    children: alternatives.map((alt: DecisionPlanAlternative, idx: number) => {
      const isSelected = currentPath === alt.key;
      return {
        id: `alt_node_${alt.key}`,
        type: 'AlternativeCard',
        props: {
          pathKey: alt.key,
          title: alt.title,
          summary: alt.summary,
          confidence: alt.confidence,
          expectedMarginPreserved: alt.expectedMarginPreserved,
          executionCost: alt.executionCost,
          deliveryImpactDays: alt.deliveryImpactDays,
          dataPoints: alt.dataPoints,
          isSelected,
        },
        semanticMeta: {
          elementKey: alt.key,
          elementName: alt.title,
          category: alt.category,
          summary: alt.summary,
          agentLogic: `[Decision Engine Rationale] Ranked #${idx + 1}. Evaluated by Pareto-optimal trade-off model, achieving the highest score between delivery schedule assurance and capital conservation (${(alt.confidence * 100).toFixed(1)}% confidence).`,
          suggestedQuestions: alt.suggestedQuestions,
        },
      };
    }),
  };
  rootNode.children!.push(alternativesContainer);

  // 4. Dynamic What-If Sensitivity Simulation Slider
  if (activeAnomaly.signal.deltaRatio !== 0) {
    rootNode.children!.push({
      id: 'what_if_slider',
      type: 'InteractiveSimulationSlider',
      props: {
        paramName: `${activeAnomaly.signal.metadata?.commodityName || activeAnomaly.signal.metadata?.itemName || activeAnomaly.signal.metadata?.supplierName || 'Operating Factor'} Volatility Sensitivity Simulation`,
        min: 0,
        max: 100,
        step: 5,
        defaultValue: sliderVal,
        recalcAction: 'simulate_impact',
      },
      semanticMeta: {
        elementKey: 'what_if',
        elementName: 'Operating Factor Sensitivity (What-If Simulation)',
        category: 'AI Monte Carlo Simulation',
        summary: 'Simulates non-linear impacts of factor volatility on gross margin and working capital.',
        agentLogic: 'Based on internal price elasticity and production sensitivity matrices; recalculates P&L waterfall as slider adjusts.',
      },
    });
  }

  // 5. Dynamic P&L Financial Waterfall Chart
  rootNode.children!.push({
    id: 'waterfall_chart',
    type: 'WaterfallVisualizer',
    props: {
      baseProfit: waterfallBreakdown.baseProfit,
      riskExposure: waterfallBreakdown.riskExposure,
      hedgingRecovery: waterfallBreakdown.hedgingRecovery,
      operationalTariff: waterfallBreakdown.operationalTariff,
      netPreserved: waterfallBreakdown.netPreserved,
      items: waterfallBreakdown.items,
    },
    semanticMeta: {
      elementKey: 'waterfall',
      elementName: 'Comprehensive P&L Waterfall Analysis',
      category: 'Financial Quantitative Model',
      summary: `Baseline ($${waterfallBreakdown.baseProfit.toLocaleString()}), Gross Exposure ($${waterfallBreakdown.riskExposure.toLocaleString()}), Plan Recovery ($${waterfallBreakdown.hedgingRecovery.toLocaleString()}).`,
      agentLogic: 'Full drill-down into underlying cost components, including inter-facility emergency freight allocation.',
    },
  });

  // 6. Action Approval Bar (ActionApprovalBar) - Automatically extracts ActionContract from recommended alternative
  const recommendedAlt = alternatives.find((a) => a.key === currentPath) || alternatives[0];
  rootNode.children!.push({
    id: 'approval_action_bar',
    type: 'ActionApprovalBar',
    props: {
      approvalStatus: approval,
      primaryAction: {
        label:
          approval === 'approved'
            ? `✓ Approved & Executed [${recommendedAlt.title}] (Committed to Ledger)`
            : `Authorize Execution of [${recommendedAlt.title}]`,
        actionKey: `execute_${recommendedAlt.key}`,
        payload: { alternativeKey: recommendedAlt.key, expectedPreserved: recommendedAlt.expectedMarginPreserved },
      },
    },
  });

  // 7. Situational Awareness & Intelligence Trace Card
  rootNode.children!.push({
    id: 'intelligence_trace_panel',
    type: 'IntelligenceTraceCard',
    props: {
      telemetryStatus,
    },
    semanticMeta: {
      elementKey: 'intelligence_trace',
      elementName: 'Supply Chain Intelligence Trace & Audit',
      category: 'Cognitive Trace & Compliance Audit',
      summary: '24/7 continuous autonomous agent loop from perception and planning to deterministic rule verification.',
      agentLogic: 'Synthesizes ERP stock and sales orders with deterministic anti-hallucination rails enforcing ACID commitments.',
    },
  });

  return rootNode;
}
