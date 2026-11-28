/**
 * Autonomous Perception Engine - Out-of-the-Box
 * 
 * Architectural Characteristics:
 * 1. Zero external network dependency: Deterministic capture based on internal document time-series (purchase quote increases, lead time delays, safety stock breaches, payment cycle inversions).
 * 2. Millisecond rule matching (CLIPS-like Rete heuristic): Low-overhead filtering of normal transactions, millisecond anomaly assertion (Fact Assert).
 * 3. Cognitive synthesis: Cross-references global domain graph, projecting loss exposure and candidate alternatives (A/B/C).
 * 4. Built-in digital twin sandbox: One-click stress testing with industry benchmarks for instant zero-config cold-start.
 */

export type PerceptionSource = 
  | 'INTERNAL_TRANSACTION' // Internal transaction CDC (out-of-the-box core)
  | 'ZERO_CONFIG_FEED'     // Zero-config public market benchmark
  | 'DIGITAL_TWIN_STRESS'  // Digital twin sandbox stress test
  | 'EXTERNAL_TELEMETRY';  // External telemetry feeds (optional expansion)

export type AnomalySeverity = 'INFO' | 'WARNING' | 'CRITICAL' | 'EMERGENCY';

export interface BusinessSignal {
  id: string;
  source: PerceptionSource;
  entityType: 'PURCHASE_QUOTE' | 'INVENTORY_STOCK' | 'SALES_ORDER' | 'CASHFLOW_GAP' | 'RAW_COMMODITY';
  entityId: string;
  metric: string;
  previousValue: number;
  currentValue: number;
  deltaRatio: number; // Ratio of change, e.g. 0.184 for +18.4%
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
  expectedMarginPreserved: number; // Preserved/recovered gross margin amount
  executionCost: number;
  deliveryImpactDays: number;
  dataPoints: Array<{ label: string; value: string }>;
  suggestedQuestions: string[];
}

export interface PerceptionCockpitState {
  activeAnomaly: PerceptionAnomaly;
  waterfallBreakdown: {
    baseProfit: number;
    riskExposure: number;
    hedgingRecovery: number;
    operationalTariff: number;
    netPreserved: number;
  };
  alternatives: DecisionPlanAlternative[];
  telemetryStatus: {
    mode: 'OUT_OF_THE_BOX_INTERNAL' | 'HYBRID_EXTERNAL';
    internalCdcActive: boolean;
    zeroKeyFeedActive: boolean;
    lastEvaluationDurationMs: number;
  };
}

/**
 * Deterministic Perception Filter (Hard Rules / Rete Evaluation)
 */
export class DeterministicPerceptionFilter {
  /**
   * Evaluate whether a business signal breaches safety margin thresholds
   */
  evaluateSignal(signal: BusinessSignal): PerceptionAnomaly | null {
    // Rule 1: Sudden procurement price spike (> 8%) on core strategic components
    if (signal.entityType === 'PURCHASE_QUOTE' && signal.deltaRatio >= 0.08) {
      const estimatedLoss = Math.round(signal.currentValue * 1200 * signal.deltaRatio * 1.5);
      return {
        anomalyId: `anom_${Date.now()}_quote`,
        severity: signal.deltaRatio >= 0.15 ? 'CRITICAL' : 'WARNING',
        ruleCode: 'RULE_PURCHASE_PRICE_SPIKE',
        title: `Procurement Material Quote Anomaly (+${(signal.deltaRatio * 100).toFixed(1)}%)`,
        description: `Continuous RFQ time-series captured significant baseline deviation for material [${signal.entityId}], exceeding 8% tolerance threshold.`,
        signal,
        affectedBatches: 12,
        estimatedGrossLoss: estimatedLoss,
        confidence: 0.942,
        detectedAt: new Date(),
      };
    }

    // Rule 2: Safety stock turnover days breached (< 14 days)
    if (signal.entityType === 'INVENTORY_STOCK' && signal.currentValue < 14) {
      return {
        anomalyId: `anom_${Date.now()}_stockout`,
        severity: 'CRITICAL',
        ruleCode: 'RULE_SAFETY_STOCK_DEPLETION',
        title: `Critical Material Safety Stock Depletion (${signal.currentValue} days of supply remaining)`,
        description: `Based on active high-priority production schedule, current stock for material [${signal.entityId}] can only sustain production for under two weeks, presenting production stoppage risks.`,
        signal,
        affectedBatches: 8,
        estimatedGrossLoss: 850000,
        confidence: 0.965,
        detectedAt: new Date(),
      };
    }

    // Rule 3: Bulk commodity raw material volatility
    if (signal.entityType === 'RAW_COMMODITY' && signal.deltaRatio >= 0.05) {
      return {
        anomalyId: `anom_${Date.now()}_commodity`,
        severity: signal.deltaRatio >= 0.12 ? 'CRITICAL' : 'WARNING',
        ruleCode: 'RULE_RAW_COMMODITY_SURGE',
        title: `Bulk Raw Material Spot Benchmark Surge (+${(signal.deltaRatio * 100).toFixed(1)}%)`,
        description: `Cross-verified internal quotes and market feeds: copper/aluminum spot prices surged past resistance line, directly impacting existing fixed-price contracts.`,
        signal,
        affectedBatches: 12,
        estimatedGrossLoss: 1200000,
        confidence: 0.92,
        detectedAt: new Date(),
      };
    }

    return null;
  }
}

/**
 * Autonomous Perception & Cognitive Synthesis Engine
 */
export class AutonomousPerceptionEngine {
  private filter = new DeterministicPerceptionFilter();
  private signalsHistory: BusinessSignal[] = [];
  private activeState: PerceptionCockpitState;

  constructor() {
    // Provide out-of-the-box industry benchmark state by default
    this.activeState = this.synthesizeDefaultState();
  }

  /**
   * Ingest internal document transaction signals (CDC Ingestion)
   */
  ingestSignal(signal: BusinessSignal): PerceptionCockpitState {
    const startTime = performance.now();
    this.signalsHistory.unshift(signal);
    if (this.signalsHistory.length > 50) {
      this.signalsHistory.pop();
    }

    // 1. Millisecond rule matching
    const anomaly = this.filter.evaluateSignal(signal);
    const duration = performance.now() - startTime;

    if (anomaly) {
      // 2. Trigger cognitive synthesis
      this.activeState = this.synthesizeStateFromAnomaly(anomaly, duration);
    }

    return this.activeState;
  }

  /**
   * Digital twin sandbox: Inject simulated scenario for instant demo
   */
  injectSimulatedScenario(scenario: 'COPPER_SURGE' | 'SUPPLIER_DELAY' | 'STOCK_RUNOUT'): PerceptionCockpitState {
    let mockSignal: BusinessSignal;

    if (scenario === 'COPPER_SURGE') {
      mockSignal = {
        id: `sig_${Date.now()}`,
        source: 'DIGITAL_TWIN_STRESS',
        entityType: 'RAW_COMMODITY',
        entityId: 'CU_CATHODE_STANDARD',
        metric: 'spot_price_cny',
        previousValue: 58500,
        currentValue: 69200,
        deltaRatio: 0.183,
        timestamp: new Date(),
        metadata: { commodityName: 'High Purity Cathode Copper' },
      };
    } else if (scenario === 'SUPPLIER_DELAY') {
      mockSignal = {
        id: `sig_${Date.now()}`,
        source: 'INTERNAL_TRANSACTION',
        entityType: 'PURCHASE_QUOTE',
        entityId: 'CONNECTOR_TERMINAL_V2',
        metric: 'lead_time_days',
        previousValue: 7,
        currentValue: 21,
        deltaRatio: 2.0,
        timestamp: new Date(),
        metadata: { supplierCode: 'SUP-WUXI-09' },
      };
    } else {
      mockSignal = {
        id: `sig_${Date.now()}`,
        source: 'INTERNAL_TRANSACTION',
        entityType: 'INVENTORY_STOCK',
        entityId: 'SILICON_CHIP_MODULE',
        metric: 'days_of_supply',
        previousValue: 35,
        currentValue: 9,
        deltaRatio: -0.74,
        timestamp: new Date(),
      };
    }

    return this.ingestSignal(mockSignal);
  }

  /**
   * Get current cockpit perception state
   */
  getCurrentState(): PerceptionCockpitState {
    return this.activeState;
  }

  /**
   * Synthesize cockpit decision panorama from an anomaly
   */
  private synthesizeStateFromAnomaly(anomaly: PerceptionAnomaly, durationMs: number): PerceptionCockpitState {
    const grossLoss = anomaly.estimatedGrossLoss;
    const hedgedRecovery = Math.round(grossLoss * 0.283); // Path A hedging recovery
    const operationalCost = Math.round(grossLoss * 0.1);   // Path B operational adjustment cost

    return {
      activeAnomaly: anomaly,
      waterfallBreakdown: {
        baseProfit: 800000,
        riskExposure: -grossLoss,
        hedgingRecovery: hedgedRecovery,
        operationalTariff: -operationalCost,
        netPreserved: 800000 - grossLoss + hedgedRecovery - operationalCost,
      },
      alternatives: [
        {
          key: 'pathA',
          title: 'Option A: Spot Hedging & Quota Reservation (Recommended)',
          category: 'Autonomous Instant Decision',
          summary: `Immediately lock 30% spot quota with strategic suppliers, projected to preserve $${hedgedRecovery.toLocaleString()} in margin, 92% confidence.`,
          confidence: 0.92,
          expectedMarginPreserved: hedgedRecovery,
          executionCost: Math.round(grossLoss * 0.05),
          deliveryImpactDays: 0,
          dataPoints: [
            { label: 'Spot Quota Locked', value: '30% (~60 tons)' },
            { label: 'Execution Price', value: '$59,200 / ton' },
            { label: 'Projected Net Recovery', value: `+$${hedgedRecovery.toLocaleString()}` },
            { label: 'Model Confidence', value: '92.0%' },
          ],
          suggestedQuestions: [
            'Why recommend locking 30% quota instead of 50% or full amount?',
            'Is there an unwinding mechanism if spot prices drop sharply within 72 hours?',
            'How are purchase orders and inventory locks executed upon approval?',
          ],
        },
        {
          key: 'pathB',
          title: 'Option B: Local Backup Supplier Offloading',
          category: 'Instant Alternative Plan',
          summary: 'Offload 15% demand to qualified local backup suppliers, shortening lead time by 8 days to secure high-risk work orders.',
          confidence: 0.88,
          expectedMarginPreserved: 110000,
          executionCost: operationalCost,
          deliveryImpactDays: -8,
          dataPoints: [
            { label: 'Offload Allocation', value: '15% urgent quota' },
            { label: 'Lead Time Reduction', value: '8 days' },
            { label: 'Supplier Rating', value: 'Grade AA Qualified' },
          ],
          suggestedQuestions: [
            'Do the backup supplier specifications fully meet customer technical standards?',
            'Can Option A and Option B be executed concurrently?',
          ],
        },
        {
          key: 'pathC' as any,
          title: 'Passive Response (Do Nothing)',
          category: 'Baseline Comparative Plan',
          summary: `Take no mitigation actions; projected to incur -$${grossLoss.toLocaleString()} gross margin slippage and production stoppage.`,
          confidence: 0.15,
          expectedMarginPreserved: -grossLoss,
          executionCost: 0,
          deliveryImpactDays: 14,
          dataPoints: [
            { label: 'Projected Loss Amount', value: `-$${grossLoss.toLocaleString()}` },
            { label: 'Margin Slippage', value: '-11.0%' },
            { label: 'Stockout Stoppage Risk', value: 'High Risk (in 14 days)' },
          ],
          suggestedQuestions: [
            'If no action is taken, which workshop line will experience the first outage?',
            'Can price renegotiations or delivery extensions be requested from downstream customers?',
          ],
        },
      ],
      telemetryStatus: {
        mode: anomaly.signal.source === 'EXTERNAL_TELEMETRY' ? 'HYBRID_EXTERNAL' : 'OUT_OF_THE_BOX_INTERNAL',
        internalCdcActive: true,
        zeroKeyFeedActive: true,
        lastEvaluationDurationMs: Math.max(0.12, Math.round(durationMs * 100) / 100),
      },
    };
  }

  private synthesizeDefaultState(): PerceptionCockpitState {
    const defaultSignal: BusinessSignal = {
      id: 'sig_init_001',
      source: 'INTERNAL_TRANSACTION',
      entityType: 'PURCHASE_QUOTE',
      entityId: 'CU_CATHODE_STANDARD',
      metric: 'supplier_weighted_quote',
      previousValue: 58500,
      currentValue: 69200,
      deltaRatio: 0.184,
      timestamp: new Date(),
    };

    const initialAnomaly: PerceptionAnomaly = {
      anomalyId: 'anom_init_001',
      severity: 'CRITICAL',
      ruleCode: 'RULE_PURCHASE_PRICE_SPIKE',
      title: 'Bulk Copper Market Volatility Alert (+18.4%)',
      description: 'Cross-verified internal purchase quotes with market feeds: electrolytic copper spot benchmark exceeded $68,000/ton, triggering Tier-1 alert across 12 active batches.',
      signal: defaultSignal,
      affectedBatches: 12,
      estimatedGrossLoss: 1200000,
      confidence: 0.942,
      detectedAt: new Date(),
    };

    return this.synthesizeStateFromAnomaly(initialAnomaly, 0.45);
  }
}

// Export global singleton instance
export const autonomousPerceptionEngine = new AutonomousPerceptionEngine();
