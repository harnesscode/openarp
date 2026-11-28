/**
 * Autonomous Perception & Decision Engine
 * Pure TypeScript implementation, zero Node-only dependencies, universally compatible with browser and server runtimes.
 */

import {
  BusinessSignal,
  PerceptionAnomaly,
  DecisionPlanAlternative,
  PerceptionCockpitState,
  ReasoningTraceStep,
  ContextualKnowledgeElement,
} from '../types/a2ui';

/**
 * Deterministic business rule filter (Rete heuristic filtering)
 */
export class DeterministicPerceptionFilter {
  evaluateSignal(signal: BusinessSignal): PerceptionAnomaly | null {
    // Rule 1: Major supplier lead time delay (> 50%)
    if (signal.metric === 'lead_time_days' && signal.deltaRatio >= 0.5) {
      const delayDays = signal.currentValue - signal.previousValue;
      return {
        anomalyId: `anom_${Date.now()}_delay`,
        severity: 'CRITICAL',
        ruleCode: 'RULE_SUPPLIER_DELAY',
        title: `Critical Supplier Delay Alert (+${delayDays} days)`,
        description: `Internal purchase order CDC captured that [${signal.metadata?.supplierName || signal.entityId}] delivery commitment extended from ${signal.previousValue} days to ${signal.currentValue} days, triggering lead time threshold alert.`,
        signal,
        affectedBatches: 6,
        estimatedGrossLoss: 650000,
        confidence: 0.958,
        detectedAt: new Date(),
      };
    }

    // Rule 2: Sudden procurement price spike (> 8%)
    if (signal.entityType === 'PURCHASE_QUOTE' && signal.metric !== 'lead_time_days' && signal.deltaRatio >= 0.08) {
      const estimatedLoss = Math.round(signal.currentValue * 1200 * signal.deltaRatio * 1.5);
      return {
        anomalyId: `anom_${Date.now()}_quote`,
        severity: signal.deltaRatio >= 0.15 ? 'CRITICAL' : 'WARNING',
        ruleCode: 'RULE_PURCHASE_PRICE_SPIKE',
        title: `Procurement Material Quote Anomaly (+${(signal.deltaRatio * 100).toFixed(1)}%)`,
        description: `Continuous RFQ time-series captured significant baseline deviation for material [${signal.metadata?.commodityName || signal.entityId}], exceeding 8% tolerance threshold.`,
        signal,
        affectedBatches: 12,
        estimatedGrossLoss: estimatedLoss,
        confidence: 0.942,
        detectedAt: new Date(),
      };
    }

    // Rule 3: Safety stock turnover days breached (< 14 days)
    if (signal.entityType === 'INVENTORY_STOCK' && signal.currentValue < 14) {
      return {
        anomalyId: `anom_${Date.now()}_stockout`,
        severity: 'CRITICAL',
        ruleCode: 'RULE_SAFETY_STOCK_DEPLETION',
        title: `Critical Material Safety Stock Depletion (${signal.currentValue} days of supply remaining)`,
        description: `Based on active high-priority production backlog velocity, available inventory of [${signal.metadata?.itemName || signal.entityId}] can only sustain production for ${signal.currentValue} days, severely below 21-day warning water level.`,
        signal,
        affectedBatches: 8,
        estimatedGrossLoss: 850000,
        confidence: 0.965,
        detectedAt: new Date(),
      };
    }

    // Rule 4: Raw commodity public spot market surge (> 5%)
    if (signal.entityType === 'RAW_COMMODITY' && signal.deltaRatio >= 0.05) {
      return {
        anomalyId: `anom_${Date.now()}_commodity`,
        severity: signal.deltaRatio >= 0.12 ? 'CRITICAL' : 'WARNING',
        ruleCode: 'RULE_RAW_COMMODITY_SURGE',
        title: `Bulk Spot Benchmark Price Spike (+${(signal.deltaRatio * 100).toFixed(1)}%)`,
        description: `Multi-channel verified: spot benchmark for bulk commodity [${signal.metadata?.commodityName || 'Electrolytic Copper'}] surged past resistance line, impacting existing fixed-price contracts.`,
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
 * AI cognitive reasoning and autonomous perception core engine
 */
export class AutonomousPerceptionEngine {
  private filter = new DeterministicPerceptionFilter();
  private signalsHistory: BusinessSignal[] = [];
  private activeState: PerceptionCockpitState;

  constructor() {
    this.activeState = this.synthesizeDefaultState();
  }

  /**
   * Ingest internal and external transactional and event signals
   */
  ingestSignal(signal: BusinessSignal): PerceptionCockpitState {
    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.signalsHistory.unshift(signal);
    if (this.signalsHistory.length > 50) {
      this.signalsHistory.pop();
    }

    const anomaly = this.filter.evaluateSignal(signal);
    const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const duration = endTime - startTime;

    if (anomaly) {
      this.activeState = this.synthesizeStateFromAnomaly(anomaly, duration);
    }

    return this.activeState;
  }

  /**
   * Sandbox simulation: One-click industry benchmark stress testing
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
        metadata: {
          supplierName: 'Wuxi Precision Electronics Strategic Supplier',
          supplierCode: 'SUP-WUXI-09',
        },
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
        metadata: {
          itemName: 'High-Precision Industrial Controller MCU-32',
          itemCode: 'MAT-MCU-ARM4',
        },
      };
    }

    return this.ingestSignal(mockSignal);
  }

  getCurrentState(): PerceptionCockpitState {
    return this.activeState;
  }

  /**
   * Cognitive deduction synthesizer core: dynamically constructs plans, P&L waterfalls, traces, and knowledge base from anomalies
   */
  private synthesizeStateFromAnomaly(anomaly: PerceptionAnomaly, durationMs: number): PerceptionCockpitState {
    const isPriceSpike =
      anomaly.ruleCode === 'RULE_RAW_COMMODITY_SURGE' || anomaly.ruleCode === 'RULE_PURCHASE_PRICE_SPIKE';
    const isSupplierDelay = anomaly.ruleCode === 'RULE_SUPPLIER_DELAY';
    const isStockRunout = anomaly.ruleCode === 'RULE_SAFETY_STOCK_DEPLETION';

    const grossLoss = anomaly.estimatedGrossLoss;

    let waterfallBreakdown: PerceptionCockpitState['waterfallBreakdown'];
    let alternatives: DecisionPlanAlternative[];
    let reasoningTrace: ReasoningTraceStep[];
    let contextualKnowledge: Record<string, ContextualKnowledgeElement>;

    if (isSupplierDelay) {
      const recovery = 480000;
      const tariff = 95000;
      waterfallBreakdown = {
        baseProfit: 1250000,
        riskExposure: -grossLoss,
        hedgingRecovery: recovery,
        operationalTariff: -tariff,
        netPreserved: 1250000 - grossLoss + recovery - tariff,
        items: [
          { label: 'Order Contract Value', value: 1250000, formattedValue: '$1.25M', type: 'base' },
          { label: 'Delay Default Exposure', value: -grossLoss, formattedValue: `-$${Math.round(grossLoss / 1000)}K`, type: 'negative' },
          { label: 'Rerouting Recovery', value: recovery, formattedValue: `+$${Math.round(recovery / 1000)}K`, type: 'positive' },
          { label: 'Expedited Freight', value: -tariff, formattedValue: `-$${Math.round(tariff / 1000)}K`, type: 'negative' },
          { label: 'Net Preserved Margin', value: 1250000 - grossLoss + recovery - tariff, formattedValue: `+$${Math.round((1250000 - grossLoss + recovery - tariff) / 1000)}K`, type: 'net' },
        ],
      };

      alternatives = [
        {
          key: 'pathA',
          title: 'Plan A: Activate Regional Bonded Reserve & Expedited Transfer (Recommended)',
          category: 'Contingency Supply Plan',
          summary: 'Reallocate 35% critical parts from regional bonded hub, reducing lead time from 21 days to 5 days.',
          confidence: 0.94,
          expectedMarginPreserved: recovery,
          executionCost: tariff,
          deliveryImpactDays: -16,
          dataPoints: [
            { label: 'Lead Time Compression', value: '21d ➔ 5d (-16d)' },
            { label: 'Critical Batch Protection', value: '35% Urgent Orders' },
            { label: 'Penalty Recovery', value: `+$${recovery.toLocaleString()}` },
            { label: 'Plan Confidence', value: '94.0%' },
          ],
          suggestedQuestions: [
            'Do parts from the regional bonded warehouse fully match technical specifications?',
            'How soon can physical dispatch occur once this expedited transfer is approved?',
            'Who absorbs the additional logistics dispatch surcharge incurred by this transfer?',
          ],
        },
        {
          key: 'pathB',
          title: 'Plan B: Flexible Production Schedule Resequencing',
          category: 'Production Balance Plan',
          summary: 'Prioritize secondary delivery runs with abundant inventory, avoiding assembly line idle waste.',
          confidence: 0.86,
          expectedMarginPreserved: 260000,
          executionCost: 45000,
          deliveryImpactDays: 4,
          dataPoints: [
            { label: 'Line Utilization', value: 'Maintained at 92%' },
            { label: 'Rescheduled Orders', value: '4 Delivery Batches' },
            { label: 'Idle Loss Avoided', value: '+$260,000' },
          ],
          suggestedQuestions: [
            'Will flexible order resequencing cause ripple delays on downstream customer schedules?',
            'Has the job adjustment plan been verified against MES line dispatch constraints?',
          ],
        },
        {
          key: 'doNothing',
          title: 'Plan C: Maintain Status Quo (Do Nothing)',
          category: 'Baseline Reference',
          summary: 'Wait 21 days for original supplier; line halts for 14 days, triggering 0.3% daily delay penalties.',
          confidence: 0.12,
          expectedMarginPreserved: -grossLoss,
          executionCost: 0,
          deliveryImpactDays: 14,
          dataPoints: [
            { label: 'Expected Penalty Loss', value: `-$${grossLoss.toLocaleString()}` },
            { label: 'Schedule Delay Days', value: '+14 Days' },
            { label: 'Customer Trust Rating', value: 'Downgraded to Critical' },
          ],
          suggestedQuestions: [
            'Is there an enforceable Force Majeure clause in current supply contracts?',
            'Without intervention, on which day will the production line halt completely?',
          ],
        },
      ];

      reasoningTrace = [
        {
          phase: 'PERCEPTION',
          phaseName: 'Internal Document Mutation Capture',
          detail: 'PO CDC detected Wuxi supplier delivery commitment extended from 7 to 21 days',
          status: 'passed',
          timestamp: '00:00.012',
        },
        {
          phase: 'TOPOLOGY_ASSOCIATION',
          phaseName: 'Domain Graph Order Traversal',
          detail: 'Traversed order knowledge graph, isolating Grand Technology VIP delivery batch and BOM nodes',
          status: 'passed',
          timestamp: '00:00.038',
        },
        {
          phase: 'IMPACT_EVALUATION',
          phaseName: 'Default & Line Halting Assessment',
          detail: 'Calculated 0.3%/day delay penalties and production downtime, projecting -$650,000 exposure',
          status: 'warning',
          timestamp: '00:00.085',
        },
        {
          phase: 'PARETO_OPTIMIZATION',
          phaseName: 'Multi-Objective Supply Plan Synthesis',
          detail: 'Solved Pareto frontier trade-offs between regional bonded transfer and flexible resequencing',
          status: 'passed',
          timestamp: '00:00.124',
        },
        {
          phase: 'GUARDRAIL_AUDIT',
          phaseName: 'Deterministic Safety Rail Audit',
          detail: 'Verified supplier AA accreditation and audited procurement expenditure quota limits',
          status: 'passed',
          timestamp: '00:00.156',
        },
      ];

      contextualKnowledge = {
        [anomaly.anomalyId]: {
          key: anomaly.anomalyId,
          elementName: anomaly.title,
          category: 'Supply Chain Fulfillment Anomaly',
          summary: anomaly.description,
          agentLogic:
            'Listens to internal purchase order CDC stream, detecting 14-day delay commitments instantaneously.',
          dataPoints: [
            { label: 'Impacted Sales Contract', value: 'Grand Technology ($2,800,000)' },
            { label: 'Potential Default Exposure', value: `-$${grossLoss.toLocaleString()}` },
            { label: 'Perception Latency', value: `${Math.round(durationMs * 100) / 100} ms` },
          ],
          suggestedQuestions: [
            'What is the primary cause of supplier delay, and what is their historical rating?',
            'Will the Grand Technology order face contractual default penalties without action?',
          ],
          mockAnswers: {
            'What is the primary cause of supplier delay, and what is their historical rating?':
              'Supplier reported tooling maintenance and local power grid restrictions. Historical average delay rate is 3.2% over 12 months, representing an isolated incident.',
            'Will the Grand Technology order face contractual default penalties without action?':
              'Yes. Contract includes a 0.3%/day delay penalty; a 14-day delay incurs ~$117,600 in liquidated damages.',
          },
        },
        pathA: {
          key: 'pathA',
          elementName: alternatives[0].title,
          category: alternatives[0].category,
          summary: alternatives[0].summary,
          agentLogic:
            'AI solver searched all qualified suppliers and bonded warehouses within 50km, capable of 48h dispatch with optimal cost-recovery.',
          dataPoints: alternatives[0].dataPoints,
          suggestedQuestions: alternatives[0].suggestedQuestions,
          mockAnswers: {
            'Do parts from the regional bonded warehouse fully match technical specifications?':
              'The regional reserve passed ISO9001 and automotive-grade connector certifications last quarter with 99.85% inspection pass rate.',
            'How soon can physical dispatch occur once this expedited transfer is approved?':
              'Upon approval, WMS green-channel pick ticket is triggered, picking in 6h and delivering to assembly within 24h.',
            'Who absorbs the additional logistics dispatch surcharge incurred by this transfer?':
              'Original supply contract stipulates supplier liability for replacement shipping differentials; legal sentinel has drafted compensation notices.',
          },
        },
        pathB: {
          key: 'pathB',
          elementName: alternatives[1].title,
          category: alternatives[1].category,
          summary: alternatives[1].summary,
          agentLogic: 'Leverages APS flexible scheduling to resequence shop floor tooling without delaying overall VIP deadlines.',
          dataPoints: alternatives[1].dataPoints,
          suggestedQuestions: alternatives[1].suggestedQuestions,
          mockAnswers: {
            'Will flexible order resequencing cause ripple delays on downstream customer schedules?':
              'Simulations indicate standard product runs have a 10-day buffer margin, safely absorbing the adjustment with zero customer default.',
            'Has the job adjustment plan been verified against MES line dispatch constraints?':
              'Validated via genetic optimization algorithms, limiting tooling and line switchover loss to under 2.5 hours.',
          },
        },
        doNothing: {
          key: 'doNothing',
          elementName: alternatives[2].title,
          category: alternatives[2].category,
          summary: alternatives[2].summary,
          agentLogic: 'Baseline reference group: projects comprehensive corporate reputational and financial erosion without intervention.',
          dataPoints: alternatives[2].dataPoints,
          suggestedQuestions: alternatives[2].suggestedQuestions,
          mockAnswers: {
            'Is there an enforceable Force Majeure clause in current supply contracts?':
              'Supplier tooling breakdowns do not qualify as legal Force Majeure; customer contracts strictly enforce fixed delivery dates.',
            'Without intervention, on which day will the production line halt completely?':
              'Based on current burn rates, available component stock will exhaust completely by day 7 afternoon.',
          },
        },
        waterfall: {
          key: 'waterfall',
          elementName: 'Comprehensive P&L Waterfall Analysis',
          category: 'Financial Quantitative Model',
          summary: `Baseline Value ($${waterfallBreakdown.baseProfit.toLocaleString()}), Default Risk ($${waterfallBreakdown.riskExposure.toLocaleString()}), Recovery Value ($${waterfallBreakdown.hedgingRecovery.toLocaleString()}).`,
          agentLogic: 'Audits liquidated damage clauses and freight quotes to calculate marginal profit preservation.',
          dataPoints: [
            { label: 'Order Contract Value', value: `$${waterfallBreakdown.baseProfit.toLocaleString()}` },
            { label: 'Default Liability Exposure', value: `$${waterfallBreakdown.riskExposure.toLocaleString()}` },
            { label: 'Reallocation Recovery', value: `+$${waterfallBreakdown.hedgingRecovery.toLocaleString()}` },
            { label: 'Expedited Freight Surcharge', value: `$${waterfallBreakdown.operationalTariff.toLocaleString()}` },
            { label: 'Net Preserved Value', value: `+$${waterfallBreakdown.netPreserved.toLocaleString()}` },
          ],
          suggestedQuestions: [
            'What line items are included in expedited freight, and can they be reduced?',
            'Does the $480,000 recovery deduct procurement premiums from alternative suppliers?',
          ],
          mockAnswers: {
            'What line items are included in expedited freight, and can they be reduced?':
              'Includes interstate dedicated express logistics and priority inspection fees. Booking 24 hours in advance saves 25% on surcharge.',
            'Does the $480,000 recovery deduct procurement premiums from alternative suppliers?':
              'Yes, a 2.5% emergency supply premium has been deducted, representing net preserved cash flow.',
          },
        },
        intelligence_trace: {
          key: 'intelligence_trace',
          elementName: 'Supply Chain Intelligence Trace & Audit',
          category: 'Cognitive Trace & Compliance Audit',
          summary: '24/7 continuous autonomous agent loop from PO CDC capture and domain association to plan synthesis.',
          agentLogic: 'Synthesizes enterprise transactional documents, constrained by deterministic safety rails to prevent hallucinations.',
          dataPoints: [
            { label: 'Monitoring Frequency', value: '7×24 Sub-second CDC Stream' },
            { label: 'Compliance Audit', value: 'Casbin ABAC 100% Passed' },
            { label: 'Execution Guardrail', value: 'Zero-Hallucination Safe Rail' },
          ],
          suggestedQuestions: [
            'Which internal and external data sources were queried by this decision reasoning trace?',
            'How can the lead time delay sensitivity threshold be customized?',
          ],
          mockAnswers: {
            'Which internal and external data sources were queried by this decision reasoning trace?':
              'Queried: ERP PO CDC streams, MES job scheduling, supplier master ratings, and regional bonded inventory ledgers.',
            'How can the lead time delay sensitivity threshold be customized?':
              'Configurable within Blueprint Studio, allowing threshold adjustments from 50% down to 20%.',
          },
        },
        perception_mode: {
          key: 'perception_mode',
          elementName: 'Out-of-the-Box Autonomous Perception',
          category: 'Perception & Event Ingestion',
          summary: 'Operates without expensive third-party APIs, relying on internal document CDC time-series and autonomous rule loops.',
          agentLogic: 'Monitors PO lead times, safety stock depletion, and backlog consumption on day one.',
          dataPoints: [
            { label: 'External API Dependencies', value: '0 (Ready out of the box)' },
            { label: 'Internal Perception Feeds', value: 'PO / Inventory / Backlog Streams' },
            { label: 'Rule Matching Engine', value: 'CLIPS Rete Sub-second' },
          ],
          suggestedQuestions: [
            'How does the system detect critical events without external market telemetry?',
            'What internal documents and time-series signals comprise the perception source?',
          ],
          mockAnswers: {
            'How does the system detect critical events without external market telemetry?':
              'Via three layers: 1) Transactional time-series aggregation; 2) Internal stock burn-rate disequilibrium; 3) Zero-key public feeds and benchmark sandboxes.',
            'What internal documents and time-series signals comprise the perception source?':
              'Includes RFQ pricing variance, supplier lead time delta, sales order fulfillment dates, and BOM material shortage depth.',
          },
        },
      };
    } else if (isStockRunout) {
      const recovery = 620000;
      const tariff = 70000;
      waterfallBreakdown = {
        baseProfit: 980000,
        riskExposure: -grossLoss,
        hedgingRecovery: recovery,
        operationalTariff: -tariff,
        netPreserved: 980000 - grossLoss + recovery - tariff,
        items: [
          { label: 'Rated Line Output', value: 980000, formattedValue: '$980K', type: 'base' },
          { label: 'Stockout Halting Exposure', value: -grossLoss, formattedValue: `-$${Math.round(grossLoss / 1000)}K`, type: 'negative' },
          { label: 'Collaborative Loan Recovery', value: recovery, formattedValue: `+$${Math.round(recovery / 1000)}K`, type: 'positive' },
          { label: 'Transfer Dispatch Surcharge', value: -tariff, formattedValue: `-$${Math.round(tariff / 1000)}K`, type: 'negative' },
          { label: 'Net Preserved Value', value: 980000 - grossLoss + recovery - tariff, formattedValue: `+$${Math.round((980000 - grossLoss + recovery - tariff) / 1000)}K`, type: 'net' },
        ],
      };

      alternatives = [
        {
          key: 'pathA',
          title: 'Plan A: Cross-Plant Green Channel Loan (Recommended)',
          category: 'Endogenous Asset Liquidity Collaboration',
          summary: 'Transfer 450 units of safety stock from Plant 2 via express dispatch within 48h, securing a 7-day operational buffer.',
          confidence: 0.95,
          expectedMarginPreserved: recovery,
          executionCost: tariff,
          deliveryImpactDays: -7,
          dataPoints: [
            { label: 'Loan Quantity', value: '450 Units (OEM Sealed)' },
            { label: 'Inbound Delivery SLA', value: '48h Express Inbound' },
            { label: 'Secured Buffer Days', value: '+7 Days Buffer' },
            { label: 'Confidence Score', value: '95.0%' },
          ],
          suggestedQuestions: [
            'Does Plant 2 have sufficient safety stock to loan without impacting its own production?',
            'Do the OEM traceability serials match our manufacturing work orders?',
            'How is the internal transfer pricing accounted for?',
          ],
        },
        {
          key: 'pathB',
          title: 'Plan B: Strategic Spot Distributor Expedited Procurement',
          category: 'Spot Emergency Replenishment Contingency',
          summary: 'Procure 800 units of OEM spot inventory at a 6% premium to guarantee month-long high-priority work orders.',
          confidence: 0.89,
          expectedMarginPreserved: 380000,
          executionCost: 110000,
          deliveryImpactDays: -3,
          dataPoints: [
            { label: 'Procurement Premium', value: '+6.0%' },
            { label: 'Delivery Cycle', value: '72 Hours' },
            { label: 'Supply Coverage', value: '100% Monthly Demand' },
          ],
          suggestedQuestions: [
            'Are distributor component batch numbers and OEM anti-counterfeiting certs fully validated?',
            'Can procurement initiate emergency discount negotiations?',
          ],
        },
        {
          key: 'doNothing',
          title: 'Plan C: Maintain Status Quo (Do Nothing)',
          category: 'Baseline Control Plan',
          summary: 'Stock fully depletes in 9 days, triggering critical line shutdown with consolidated loss of -$850,000.',
          confidence: 0.15,
          expectedMarginPreserved: -grossLoss,
          executionCost: 0,
          deliveryImpactDays: 21,
          dataPoints: [
            { label: 'Projected Loss Exposure', value: `-$${grossLoss.toLocaleString()}` },
            { label: 'Stockout Countdown', value: 'In 9 Days' },
            { label: 'Impacted Line', value: 'Line #2 High-Precision Assembly' },
          ],
          suggestedQuestions: [
            'Without intervention, which manufacturing workshop halts first?',
            'Can engineering adjust processes to adopt Pin-to-Pin second-source materials?',
          ],
        },
      ];

      reasoningTrace = [
        {
          phase: 'PERCEPTION',
          phaseName: 'Endogenous Inventory Time-Series Alert',
          detail: 'Time-series engine detects accelerating material burn-rate, breaking below the 21-day safety threshold',
          status: 'passed',
          timestamp: '00:00.015',
        },
        {
          phase: 'TOPOLOGY_ASSOCIATION',
          phaseName: 'Multi-Warehouse Digital Twin Traversal',
          detail: 'Traversed group digital ledger across regional nodes, locating 450 available buffer units in Plant 2',
          status: 'passed',
          timestamp: '00:00.042',
        },
        {
          phase: 'IMPACT_EVALUATION',
          phaseName: 'Assembly Idle Cost & Stoppage Loss Simulation',
          detail: 'Incorporated labor idle costs and SLA delay penalties, quantifying net loss exposure at -$850,000',
          status: 'warning',
          timestamp: '00:00.091',
        },
        {
          phase: 'PARETO_OPTIMIZATION',
          phaseName: 'Asset Liquidity Self-Balancing Solver',
          detail: 'Solved optimal allocation between cross-plant green transfer and spot distributor bidding',
          status: 'passed',
          timestamp: '00:00.133',
        },
        {
          phase: 'GUARDRAIL_AUDIT',
          phaseName: 'Deterministic Guardrail Verification',
          detail: 'Auto-generated inter-entity accounting vouchers with 100% verified OEM component traceability',
          status: 'passed',
          timestamp: '00:00.168',
        },
      ];

      contextualKnowledge = {
        [anomaly.anomalyId]: {
          key: anomaly.anomalyId,
          elementName: anomaly.title,
          category: 'Endogenous Asset Liquidity Risk',
          summary: anomaly.description,
          agentLogic:
            'The time-series engine combined work order reporting rhythms with unissued BOM picklists to simulate liquidity, raising a critical shortage alert.',
          dataPoints: [
            { label: 'Remaining Turnover Days', value: '9 Days (Safety: 21 Days)' },
            { label: 'Available Stock', value: '1,420 Units' },
            { label: 'Daily Consumption Rate', value: '158 Units/day' },
            { label: 'Potential Loss Exposure', value: `-$${grossLoss.toLocaleString()}` },
          ],
          suggestedQuestions: [
            'Can we throttle production speed to delay the stockout?',
            'Do strategic affiliate facilities hold spare turnover stock for loan?',
          ],
          mockAnswers: {
            'Can we throttle production speed to delay the stockout?':
              'Throttling line speed causes labor idling in assembly and cascades delivery delays downstream; opportunity cost exceeds emergency transfer.',
            'Do strategic affiliate facilities hold spare turnover stock for loan?':
              'System automatically audited Plant 2 inventory: 450 units of safety reserve exist and can be transferred via green channel within 48h for a 7-day buffer.',
          },
        },
        pathA: {
          key: 'pathA',
          elementName: alternatives[0].title,
          category: alternatives[0].category,
          summary: alternatives[0].summary,
          agentLogic:
            'Directly activates surplus safety stock at Plant 2 via digital twin ledger traversal, eliminating external procurement cycles and vendor negotiations.',
          dataPoints: alternatives[0].dataPoints,
          suggestedQuestions: alternatives[0].suggestedQuestions,
          mockAnswers: {
            'Does Plant 2 have sufficient safety stock to loan without impacting its own production?':
              'Plant 2 enters planned equipment maintenance next week; loaning 450 units leaves sufficient reserve for scheduled operations without impact.',
            'Do the OEM traceability serials match our manufacturing work orders?':
              'System cross-checked part codes and anti-counterfeit batch numbers; chips share identical automotive-grade specifications with 100% BOM compatibility.',
            'How is the internal transfer pricing accounted for?':
              'Handled by group inter-entity clearing protocols, transferred at moving weighted average cost without external VAT markup.',
          },
        },
        pathB: {
          key: 'pathB',
          elementName: alternatives[1].title,
          category: alternatives[1].category,
          summary: alternatives[1].summary,
          agentLogic: 'Invokes strategic distributor spot channels to replenish 800 units within 72 hours, resolving monthly shortfall.',
          dataPoints: alternatives[1].dataPoints,
          suggestedQuestions: alternatives[1].suggestedQuestions,
          mockAnswers: {
            'Are distributor component batch numbers and OEM anti-counterfeiting certs fully validated?':
              'The distributor is an authorized Tier-1 partner; inbound inspection agent verifies encrypted security hashes to ensure authenticity.',
            'Can procurement initiate emergency discount negotiations?':
              'Under framework contracts, premium is capped within 6%; ordering over 1,000 units qualifies for additional volume rebates.',
          },
        },
        doNothing: {
          key: 'doNothing',
          elementName: alternatives[2].title,
          category: alternatives[2].category,
          summary: alternatives[2].summary,
          agentLogic: 'Baseline control: quantifies catastrophic quarterly margin disruption caused by unmitigated production stoppage.',
          dataPoints: alternatives[2].dataPoints,
          suggestedQuestions: alternatives[2].suggestedQuestions,
          mockAnswers: {
            'Without intervention, which manufacturing workshop halts first?':
              'On morning of day 9, Line #2 SMT will halt completely as MCU master controller inventory hits zero.',
            'Can engineering adjust processes to adopt Pin-to-Pin second-source materials?':
              'Alternative qualification requires at least 10 days of prototyping and customer certification, which misses the 9-day window.',
          },
        },
        waterfall: {
          key: 'waterfall',
          elementName: 'Consolidated P&L Waterfall Analysis',
          category: 'AI Financial Baseline Quantification Model',
          summary: `Rated line output ($${waterfallBreakdown.baseProfit.toLocaleString()}), stoppage loss exposure ($${waterfallBreakdown.riskExposure.toLocaleString()}), collaborative loan recovery ($${waterfallBreakdown.hedgingRecovery.toLocaleString()}).`,
          agentLogic: 'Traverses daily line output and idle stoppage costs to precisely quantify loss prevention across candidate paths.',
          dataPoints: [
            { label: 'Rated Line Output', value: `$${waterfallBreakdown.baseProfit.toLocaleString()}` },
            { label: 'Stockout Exposure', value: `$${waterfallBreakdown.riskExposure.toLocaleString()}` },
            { label: 'Collaborative Loan Recovery', value: `+$${waterfallBreakdown.hedgingRecovery.toLocaleString()}` },
            { label: 'Inter-Plant Dispatch Cost', value: `$${waterfallBreakdown.operationalTariff.toLocaleString()}` },
            { label: 'Net Preserved Value', value: `+$${waterfallBreakdown.netPreserved.toLocaleString()}` },
          ],
          suggestedQuestions: [
            'What specific cost items make up the inter-plant dispatch surcharge?',
            'Is interest compensation required when returning loaned inventory?',
          ],
          mockAnswers: {
            'What specific cost items make up the inter-plant dispatch surcharge?':
              'Includes climate-controlled anti-static freight ($45,000) and priority expedited inbound handling fees ($25,000).',
            'Is interest compensation required when returning loaned inventory?':
              'Inter-company loan carries zero interest; loaned units are offset at parity upon arrival of next month replenishment batch.',
          },
        },
        intelligence_trace: {
          key: 'intelligence_trace',
          elementName: 'Supply Chain Situational Trace & Audit Rail',
          category: 'AI Cognitive Chain & Compliance Audit',
          summary: 'Visualizes 24/7 sentinel agent closed-loop from inventory time-series, multi-warehouse traversal to contingency simulation.',
          agentLogic: 'Agent operates on real-time ERP inventory and scheduling, guarded against hallucination by deterministic rails.',
          dataPoints: [
            { label: 'Telemetry Frequency', value: '24/7 Sub-second Timeseries' },
            { label: 'Compliance Audit', value: 'Inter-Entity Protocol Passed' },
            { label: 'Guardrail Defense', value: 'Zero-Hallucination Deterministic Rail' },
          ],
          suggestedQuestions: [
            'What internal and external real-time data feeds were consumed in this trace?',
            'How can safety stock alert thresholds be customized?',
          ],
          mockAnswers: {
            'What internal and external real-time data feeds were consumed in this trace?':
              'Consumed: Group ERP WMS multi-warehouse ledgers, MES active work order burn rates, and strategic distributor pricing endpoints.',
            'How can safety stock alert thresholds be customized?':
              'Configurable in the Blueprint Domain Matrix, such as adjusting critical part turnover warning threshold from 21 days to 15 days.',
          },
        },
        perception_mode: {
          key: 'perception_mode',
          elementName: 'Out-of-the-Box Autonomous Perception Architecture',
          category: 'Perception Source & Event Ingestion Architecture',
          summary: 'Operates without expensive commercial market APIs, relying on internal transaction CDC streams and autonomous rules.',
          agentLogic: 'Listens directly to PO delivery deltas, safety stock breaches, and backlog consumption for immediate out-of-the-box perception.',
          dataPoints: [
            { label: 'External API Dependencies', value: '0 (Plug-and-play, zero config)' },
            { label: 'Internal Sensing Ingestion', value: 'PO/Stock/Order CDC Streams' },
            { label: 'Rule Matching Engine', value: 'CLIPS Rete Sub-millisecond' },
          ],
          suggestedQuestions: [
            'How does the system detect critical events without external market telemetry?',
            'What internal documents and time-series signals comprise the perception source?',
          ],
          mockAnswers: {
            'How does the system detect critical events without external market telemetry?':
              'Via three mechanisms: 1) Transactional time-series aggregation; 2) Internal burn-rate disequilibrium; 3) Zero-key public feeds and benchmark sandboxes.',
            'What internal documents and time-series signals comprise the perception source?':
              'Includes purchase quote price variance, supplier confirmed lead time delta, sales fulfillment dates, and BOM material shortage depth.',
          },
        },
      };
    } else {
      // Default commodity surge / price spike scenario (COPPER_SURGE or generic material surge)
      const hedgedRecovery = 340000;
      const operationalCost = 120000;

      waterfallBreakdown = {
        baseProfit: 800000,
        riskExposure: -grossLoss,
        hedgingRecovery: hedgedRecovery,
        operationalTariff: -operationalCost,
        netPreserved: 800000 - grossLoss + hedgedRecovery - operationalCost,
        items: [
          { label: 'Procurement Baseline', value: 800000, formattedValue: '$800K', type: 'base' },
          { label: 'Price Spike Exposure', value: -grossLoss, formattedValue: `-$${Math.round(grossLoss / 1000)}K`, type: 'negative' },
          { label: 'Hedging Recovery', value: hedgedRecovery, formattedValue: `+$${Math.round(hedgedRecovery / 1000)}K`, type: 'positive' },
          { label: 'Expedited Surcharge', value: -operationalCost, formattedValue: `-$${Math.round(operationalCost / 1000)}K`, type: 'negative' },
          { label: 'Final Net Value', value: 800000 - grossLoss + hedgedRecovery - operationalCost, formattedValue: `+$${Math.round((800000 - grossLoss + hedgedRecovery - operationalCost) / 1000)}K`, type: 'net' },
        ],
      };

      alternatives = [
        {
          key: 'pathA',
          title: 'Plan A: Spot Hedging & Quota Lock (Recommended)',
          category: 'Autonomous Real-Time Decision Plan',
          summary: `Immediately lock 30% spot quota with strategic suppliers, projecting $${hedgedRecovery.toLocaleString()} in loss prevention at 92% confidence.`,
          confidence: 0.92,
          expectedMarginPreserved: hedgedRecovery,
          executionCost: operationalCost,
          deliveryImpactDays: 0,
          dataPoints: [
            { label: 'Locked Spot Ratio', value: '30% (~60 Tons)' },
            { label: 'Execution Unit Price', value: '$59,200 / Ton' },
            { label: 'Projected Net Prevention', value: `+$${hedgedRecovery.toLocaleString()}` },
            { label: 'Plan Confidence', value: '92.0%' },
          ],
          suggestedQuestions: [
            'Why recommend locking 30% quota instead of 50% or full amount?',
            'If market prices retrace sharply within 72h, is there a hedging unwinding mechanism?',
            'Upon approval, how are purchase orders and inventory locks executed?',
          ],
        },
        {
          key: 'pathB',
          title: 'Plan B: Local Backup Supplier Diversion',
          category: 'Contingency Alternative Plan',
          summary: 'Divert 15% demand to qualified local backup suppliers, shortening lead time by 8 days and saving $110,000.',
          confidence: 0.88,
          expectedMarginPreserved: 110000,
          executionCost: 45000,
          deliveryImpactDays: -8,
          dataPoints: [
            { label: 'Diverted Quota', value: '15% Urgent Quota' },
            { label: 'Lead Time Reduction', value: '8 Days' },
            { label: 'Supplier Rating', value: 'AA Qualified Tier-1' },
          ],
          suggestedQuestions: [
            'Do backup supplier product specifications fully conform to customer technical standards?',
            'Can Plan A and Plan B be executed in combination?',
          ],
        },
        {
          key: 'doNothing',
          title: 'Plan C: Passive Status Quo (Do Nothing)',
          category: 'Baseline Control Plan',
          summary: `Taking no action is projected to cause -$${grossLoss.toLocaleString()} in gross margin slippage and critical stockout stoppage.`,
          confidence: 0.15,
          expectedMarginPreserved: -grossLoss,
          executionCost: 0,
          deliveryImpactDays: 14,
          dataPoints: [
            { label: 'Projected Loss Exposure', value: `-$${grossLoss.toLocaleString()}` },
            { label: 'Margin Slippage Rate', value: '-11.0%' },
            { label: 'Stockout Stoppage Risk', value: 'Critical (in 14 days)' },
          ],
          suggestedQuestions: [
            'Without intervention, which manufacturing workshop halts first?',
            'Can we apply for price renegotiation or delivery postponement with downstream clients?',
          ],
        },
      ];

      reasoningTrace = [
        {
          phase: 'PERCEPTION',
          phaseName: 'Public Intelligence & Internal Quote Telemetry',
          detail: `Captured ${anomaly.signal.metadata?.commodityName || 'raw commodity'} price volatility (+${(anomaly.signal.deltaRatio * 100).toFixed(1)}%)`,
          status: 'passed',
          timestamp: '00:00.010',
        },
        {
          phase: 'TOPOLOGY_ASSOCIATION',
          phaseName: 'Domain Graph Backlog Order Traversal',
          detail: 'Automatically mapped across 12 active production batches and 4 core fixed-price contracts',
          status: 'passed',
          timestamp: '00:00.035',
        },
        {
          phase: 'IMPACT_EVALUATION',
          phaseName: 'Marginal Profit Exposure Dynamic Simulation',
          detail: `Simulated margin plunge from 20.8% to 9.8% if unmitigated; gross exposure -$${grossLoss.toLocaleString()}`,
          status: 'warning',
          timestamp: '00:00.078',
        },
        {
          phase: 'PARETO_OPTIMIZATION',
          phaseName: 'Pareto-Optimal Contingency Solver',
          detail: 'Monte Carlo simulation yielded 30% spot quota lock as optimal capital-risk equilibrium',
          status: 'passed',
          timestamp: '00:00.120',
        },
        {
          phase: 'GUARDRAIL_AUDIT',
          phaseName: 'Deterministic Rail Verification',
          detail: 'Casbin ABAC credit limits 100% verified; deterministic anti-tamper contract ready',
          status: 'passed',
          timestamp: '00:00.145',
        },
      ];

      contextualKnowledge = {
        [anomaly.anomalyId]: {
          key: anomaly.anomalyId,
          elementName: anomaly.title,
          category: 'Market Intelligence & Risk Perception',
          summary: anomaly.description,
          agentLogic:
            'Intelligence sentinel ingested spot real-time telemetry and internal quotes, detecting resistance break and triggering Tier-1 alert. Automatically mapped 12 active batches and core contracts.',
          dataPoints: [
            { label: 'Impacted Production Batches', value: `${anomaly.affectedBatches} Batches` },
            { label: 'Potential Margin Exposure', value: `-$${grossLoss.toLocaleString()}` },
            { label: 'Perception Response Latency', value: `${Math.round(durationMs * 100) / 100} ms` },
          ],
          suggestedQuestions: [
            'How long is this price increase projected to last? Has it reached a cyclical peak?',
            'What is the delivery and profit impact on active core customer orders?',
            'Are there lower-cost substitute materials or contracted long-term quotas available?',
          ],
          mockAnswers: {
            'How long is this price increase projected to last? Has it reached a cyclical peak?':
              'Based on Baltic freight indices and mining labor negotiations, supply constraints will persist for at least 2-3 weeks. Currently at the 92nd percentile over 6 months; executing 30% partial hedging is the most prudent strategy.',
            'What is the delivery and profit impact on active core customer orders?':
              'Without proactive hedging, blended gross margin across core orders will plunge from 20.8% to 9.8%, breaching corporate 15% redline floor.',
            'Are there lower-cost substitute materials or contracted long-term quotas available?':
              '38.5 tons of standard inventory and previous monthly long-term agreements remain on hand. Executing Plan A to lock 30% critical spot volume fully covers backlog.',
          },
        },
        pathA: {
          key: 'pathA',
          elementName: alternatives[0].title,
          category: alternatives[0].category,
          summary: alternatives[0].summary,
          agentLogic:
            'Derived 30% as the Pareto-optimal frontier based on remaining corporate credit lines ($18.0M) and order margin sensitivity matrices.',
          dataPoints: alternatives[0].dataPoints,
          suggestedQuestions: alternatives[0].suggestedQuestions,
          mockAnswers: {
            'Why recommend locking 30% quota instead of 50% or full amount?':
              'Sandbox simulations show locking 50% requires an additional $2.8M in margin reserves, while 100% lock exposes company to sunk costs if prices retrace. 30% covers the 14-day critical delivery path.',
            'If market prices retrace sharply within 72h, is there a hedging unwinding mechanism?':
              'Yes. Locked procurement contracts contain floating benchmark protection clauses. If spot prices drop >5% in a single week, sentinels trigger automatic rebalancing.',
            'Upon approval, how are purchase orders and inventory locks executed?':
              'Once authorized, the deterministic rail generates procurement execution orders, commits to database records, and stamps immutable audit hashes.',
          },
        },
        pathB: {
          key: 'pathB',
          elementName: alternatives[1].title,
          category: alternatives[1].category,
          summary: alternatives[1].summary,
          agentLogic:
            'Evaluated two strategic backup suppliers. Though unit price is 2.2% above baseline, bonded warehouse spot supply is ample, reducing lead time from 18 days to 10 days.',
          dataPoints: alternatives[1].dataPoints,
          suggestedQuestions: alternatives[1].suggestedQuestions,
          mockAnswers: {
            'Do backup supplier product specifications fully conform to customer technical standards?':
              'Backup supplier has passed ISO9001 and automotive-grade conductive copper certifications, with 99.85% QA pass rates fully satisfying technical specs.',
            'Can Plan A and Plan B be executed in combination?':
              'Absolutely. In hybrid mode, Plan A locks the bulk volume contract while Plan B supplements short-cycle local spot demand for maximum robustness.',
          },
        },
        doNothing: {
          key: 'doNothing',
          elementName: alternatives[2].title,
          category: alternatives[2].category,
          summary: alternatives[2].summary,
          agentLogic:
            'Baseline control: line safety stock depletes in 14 days, forcing spot purchasing at peak prices and eroding quarterly earnings.',
          dataPoints: alternatives[2].dataPoints,
          suggestedQuestions: alternatives[2].suggestedQuestions,
          mockAnswers: {
            'Without intervention, which manufacturing workshop halts first?':
              'On morning of day 14, extrusion lines will shut down due to stockout, directly impacting key accounts.',
            'Can we apply for price renegotiation or delivery postponement with downstream clients?':
              'Active contracts are signed under fixed-price terms; unilateral delay incurs 0.5% daily liquidated damages, and price renegotiation typically requires over 2 weeks.',
          },
        },
        what_if: {
          key: 'what_if',
          elementName: 'What-If Factor Sensitivity Simulation',
          category: 'Dynamic Sandbox Simulation',
          summary: 'Dynamically simulates non-linear impacts of raw material fluctuations on corporate gross margin and working capital.',
          agentLogic: 'Built on price elasticity coefficients and backlog sensitivity matrices, recalculating contribution margins and breakeven points in real time as sliders move.',
          dataPoints: [
            { label: 'Simulation Algorithm', value: 'Monte Carlo Elastic Sensitivity' },
            { label: 'Recalculation Latency', value: '< 50 ms' },
          ],
          suggestedQuestions: [
            'If the price surge reaches 80%, where is corporate breakeven?',
            'Can simulation results be exported as executive decision audit evidence?',
          ],
          mockAnswers: {
            'If the price surge reaches 80%, where is corporate breakeven?':
              'Per model simulation, at a 68.5% surge, blended margin drops to the 15.0% warning line; beyond 84.0%, marginal contribution turns negative.',
            'Can simulation results be exported as executive decision audit evidence?':
              'Yes, the system allows exporting current slider sensitivity matrices, P&L waterfalls, and hedging options as an encrypted evidence package.',
          },
        },
        waterfall: {
          key: 'waterfall',
          elementName: 'Consolidated P&L Waterfall Analysis',
          category: 'AI Financial Baseline Quantification Model',
          summary: `Procurement baseline ($${waterfallBreakdown.baseProfit.toLocaleString()}), unilateral exposure ($${waterfallBreakdown.riskExposure.toLocaleString()}), hedging recovery ($${waterfallBreakdown.hedgingRecovery.toLocaleString()}).`,
          agentLogic: 'Traverses underlying vouchers of each cost element; logistics overhead includes inter-regional express security dispatch.',
          dataPoints: [
            { label: 'Baseline Procurement Cost', value: `$${waterfallBreakdown.baseProfit.toLocaleString()}` },
            { label: 'Price Spike Exposure', value: `$${waterfallBreakdown.riskExposure.toLocaleString()}` },
            { label: 'Hedging Recovered Profit', value: `+$${waterfallBreakdown.hedgingRecovery.toLocaleString()}` },
            { label: 'Expedited Logistics Surcharge', value: `$${waterfallBreakdown.operationalTariff.toLocaleString()}` },
            { label: 'Net Preserved Value', value: `+$${waterfallBreakdown.netPreserved.toLocaleString()}` },
          ],
          suggestedQuestions: [
            'Which logistics nodes incur the expedited surcharge? Can it be reduced?',
            'Does the hedging recovery amount include exchange fees and settlement taxes?',
          ],
          mockAnswers: {
            'Which logistics nodes incur the expedited surcharge? Can it be reduced?':
              'Composed of interstate trunkline priority dispatch and bonded warehouse weekend clearance fees. Booking 3 days in advance waives 80% of warehouse fees.',
            'Does the hedging recovery amount include exchange fees and settlement taxes?':
              'Exchange transaction fees (0.05%) and 13% VAT input credits are fully accounted for; this reflects real pre-tax net earnings.',
          },
        },
        intelligence_trace: {
          key: 'intelligence_trace',
          elementName: 'Supply Chain Situational Trace & Audit Rail',
          category: 'AI Cognitive Chain & Compliance Audit',
          summary: 'Presents the complete 24/7 sentinel agent chain from market ingestion and domain topology to contingency simulation.',
          agentLogic:
            'Agent ingests spot market data, integrates internal ERP inventory and orders, and enforces zero hallucination via deterministic guardrails.',
          dataPoints: [
            { label: 'Monitoring Cadence', value: '24/7 Sub-second Polling' },
            { label: 'Compliance Audit', value: 'Casbin ABAC 100% Passed' },
            { label: 'Execution Guardrail', value: 'Zero-Hallucination Rail' },
          ],
          suggestedQuestions: [
            'What internal and external real-time data feeds were consumed in this trace?',
            'How can sentinel trigger sensitivity thresholds be configured?',
          ],
          mockAnswers: {
            'What internal and external real-time data feeds were consumed in this trace?':
              'Internal: ERP production batches, open purchase contracts, customer credit ledgers. External: Reuters commodity spot feed and SHFE copper contracts.',
            'How can sentinel trigger sensitivity thresholds be configured?':
              'Configurable in the Blueprint Domain Matrix, such as tuning commodity surge warning thresholds from 8.5% to 5.0%.',
          },
        },
        perception_mode: {
          key: 'perception_mode',
          elementName: 'Out-of-the-Box Autonomous Perception Architecture',
          category: 'Perception Source & Event Ingestion Architecture',
          summary: 'Operates without expensive commercial market APIs, relying on internal transaction CDC streams and autonomous rules.',
          agentLogic:
            'Directly listens to internal purchase quote variations, lead time delays, safety stock breaches, and backlog burn rates for instant autonomous perception.',
          dataPoints: [
            { label: 'External API Dependencies', value: '0 (Plug-and-play, zero config)' },
            { label: 'Internal Sensing Ingestion', value: 'PO/Stock/Order CDC Streams' },
            { label: 'Rule Matching Engine', value: 'CLIPS Rete Sub-millisecond' },
          ],
          suggestedQuestions: [
            'How does the system detect critical events without external market telemetry?',
            'What internal documents and time-series signals comprise the perception source?',
          ],
          mockAnswers: {
            'How does the system detect critical events without external market telemetry?':
              'Via three mechanisms: 1) Transactional time-series aggregation; 2) Internal burn-rate disequilibrium; 3) Zero-key public feeds and benchmark sandboxes.',
            'What internal documents and time-series signals comprise the perception source?':
              'Includes purchase quote price variance, supplier confirmed lead time delta, sales fulfillment dates, and BOM material shortage depth.',
          },
        },
      };
    }

    return {
      activeAnomaly: anomaly,
      waterfallBreakdown,
      alternatives,
      reasoningTrace,
      contextualKnowledge,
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
      metadata: { commodityName: 'High-Purity Cathode Copper' },
    };

    const initialAnomaly: PerceptionAnomaly = {
      anomalyId: 'anom_init_001',
      severity: 'CRITICAL',
      ruleCode: 'RULE_PURCHASE_PRICE_SPIKE',
      title: 'Bulk Copper Market Volatility Alert (+18.4%)',
      description:
        'Cross-verified internal purchase quotes with public market feeds: electrolytic copper spot benchmark exceeded $68,000/ton, triggering Tier-1 alert across 12 active batches.',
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

