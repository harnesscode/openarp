import type { Application } from '@openarp/server';

/**
 * Idempotently registers starter business collections and seeds initial
 * operational records, ARP decision briefings, and MCP audit logs into the
 * active database (Embedded PGlite by default in Community Edition) when empty.
 */
export async function seedStarterDataIfEmpty(app: Application): Promise<void> {
  if (process.env.OPENARP_DISABLE_SEED === 'true') {
    return;
  }

  const db = app.db;
  if (!db) return;

  // 1. Ensure starter business collections exist for Semantic SQL & Dual-Graph
  if (!db.hasCollection('export_orders')) {
    db.collection({
      name: 'export_orders',
      title: '外贸未交付订单 (Export Orders)',
      tableName: 'export_orders',
      fields: [
        { name: 'id', type: 'string', primaryKey: true },
        { name: 'order_no', type: 'string', allowNull: false },
        { name: 'customer_name', type: 'string', allowNull: false },
        { name: 'region', type: 'string', allowNull: false },
        { name: 'contract_amount_cny', type: 'float', defaultValue: 0 },
        { name: 'cost_floor', type: 'float', defaultValue: 0 },
        { name: 'est_margin_pct', type: 'float', defaultValue: 0 },
        { name: 'status', type: 'string', defaultValue: 'in_transit' },
      ],
    });
  }

  if (!db.hasCollection('bom_materials')) {
    db.collection({
      name: 'bom_materials',
      title: '多级 BOM 关键物料 (BOM Materials)',
      tableName: 'bom_materials',
      fields: [
        { name: 'id', type: 'string', primaryKey: true },
        { name: 'part_code', type: 'string', allowNull: false },
        { name: 'material_name', type: 'string', allowNull: false },
        { name: 'prod_line', type: 'string', allowNull: false },
        { name: 'safety_stock', type: 'integer', defaultValue: 0 },
        { name: 'on_hand', type: 'integer', defaultValue: 0 },
        { name: 'delay_days', type: 'integer', defaultValue: 0 },
        { name: 'kit_rate_pct', type: 'float', defaultValue: 100 },
      ],
    });
  }

  if (!db.hasCollection('suppliers')) {
    db.collection({
      name: 'suppliers',
      title: '核心供应商主数据 (Suppliers)',
      tableName: 'suppliers',
      fields: [
        { name: 'id', type: 'string', primaryKey: true },
        { name: 'supplier_code', type: 'string', allowNull: false },
        { name: 'supplier_name', type: 'string', allowNull: false },
        { name: 'category', type: 'string', allowNull: false },
        { name: 'on_time_rate_pct', type: 'float', defaultValue: 95 },
        { name: 'certified_alt', type: 'boolean', defaultValue: false },
      ],
    });
  }

  // Sync newly registered starter tables into PGlite/Postgres
  await db.sync();

  // 2. Seed starter export_orders if empty
  const ordersRepo = db.getRepository('export_orders');
  if (ordersRepo && (await ordersRepo.find({ limit: 1 })).length === 0) {
    const starterOrders = [
      {
        id: 'ord-9042',
        order_no: '#SO-9042',
        customer_name: 'Acme Retail North America',
        region: 'EC',
        contract_amount_cny: 2480000,
        cost_floor: 1842000,
        est_margin_pct: 8.9,
        status: 'margin_alert',
      },
      {
        id: 'ord-9088',
        order_no: '#SO-9088',
        customer_name: 'Nordic Home Distribution',
        region: 'EC',
        contract_amount_cny: 1360000,
        cost_floor: 925000,
        est_margin_pct: 10.4,
        status: 'margin_alert',
      },
      {
        id: 'ord-9103',
        order_no: '#SO-9103',
        customer_name: 'Pacific Industrial Supply',
        region: 'SC',
        contract_amount_cny: 980000,
        cost_floor: 710000,
        est_margin_pct: 11.2,
        status: 'in_transit',
      },
      {
        id: 'ord-9115',
        order_no: '#SO-9115',
        customer_name: 'EuroTech Manufacturing GmbH',
        region: 'EC',
        contract_amount_cny: 3150000,
        cost_floor: 2210000,
        est_margin_pct: 18.6,
        status: 'healthy',
      },
    ];
    for (const values of starterOrders) {
      await ordersRepo.create({ values });
    }
  }

  // 3. Seed starter bom_materials if empty
  const bomRepo = db.getRepository('bom_materials');
  if (bomRepo && (await bomRepo.find({ limit: 1 })).length === 0) {
    const starterBom = [
      {
        id: 'bom-mcu-01',
        part_code: 'MCU-R5F100',
        material_name: '工业控制器主控 MCU 芯片',
        prod_line: '华南二厂 B 线',
        safety_stock: 3000,
        on_hand: 1320,
        delay_days: 11,
        kit_rate_pct: 88.5,
      },
      {
        id: 'bom-cap-02',
        part_code: 'CAP-MLCC-0402',
        material_name: '车规级贴片电容',
        prod_line: '华南二厂 B 线',
        safety_stock: 50000,
        on_hand: 64000,
        delay_days: 0,
        kit_rate_pct: 100,
      },
      {
        id: 'bom-pcb-03',
        part_code: 'PCB-CTRL-V4',
        material_name: '6 层控制主板 PCB',
        prod_line: '华东一厂 A 线',
        safety_stock: 1500,
        on_hand: 1820,
        delay_days: 2,
        kit_rate_pct: 97.4,
      },
    ];
    for (const values of starterBom) {
      await bomRepo.create({ values });
    }
  }

  // 4. Seed starter suppliers if empty
  const supRepo = db.getRepository('suppliers');
  if (supRepo && (await supRepo.find({ limit: 1 })).length === 0) {
    const starterSuppliers = [
      {
        id: 'sup-01',
        supplier_code: 'SUP-REN-01',
        supplier_name: '原厂一级分销商（晶圆受限）',
        category: '半导体主控',
        on_time_rate_pct: 76.5,
        certified_alt: false,
      },
      {
        id: 'sup-02',
        supplier_code: 'SUP-ALT-02',
        supplier_name: '国产 Pin-to-Pin 认证替代厂商',
        category: '半导体主控',
        on_time_rate_pct: 96.2,
        certified_alt: true,
      },
      {
        id: 'sup-03',
        supplier_code: 'SUP-LOG-03',
        supplier_name: '宁波港协议舱位承运商',
        category: '跨境海运',
        on_time_rate_pct: 94.8,
        certified_alt: true,
      },
    ];
    for (const values of starterSuppliers) {
      await supRepo.create({ values });
    }
  }

  // 5. Seed starter persisted ARP Decision briefings if empty
  const decisionsRepo = db.getRepository('arp_decisions');
  if (decisionsRepo && (await decisionsRepo.find({ limit: 1 })).length === 0) {
    const starterDecisions = [
      {
        id: 'dec-margin-9042',
        title: '订单 #SO-9042 预测毛利跌破 12% 红线（外贸毛利守卫）',
        scenarioPrompt: '监控在途外贸订单 #SO-9042，结合实时汇率与 SCFI 海运指数推演锁汇及调舱止损方案',
        employeeRole: '订单毛利风控官',
        status: 'pending',
        diagnosis: '美线现货运价上涨 +18% 与 USD/CNY 回落导致订单综合毛利从 17.5% 降至 8.9%，触发《外贸毛利硬约束 ≥12%》。',
        executiveSummary: '受美线现货海运上涨 +18% 及 USD/CNY 汇率波动影响，Acme Retail 3 个集装箱订单预测综合毛利跌破 12% 红线，潜在亏损敞口 ¥42.0 万。建议采取 60% 远期锁汇与宁波港合约舱分流组合方案。',
        evidence: [
          { source: 'export_orders', metric: 'est_margin_pct', value: '8.9%' },
          { source: 'fx_feed', metric: 'USD/CNY', value: '7.08 (-2.4%)' },
          { source: 'scfi_index', metric: 'USWC_SPOT', value: '+18%' },
        ],
        scenarios: [
          {
            id: 'A',
            title: '按兵不动（原船期出运）',
            description: '承受全部现货运价与汇兑损失，净毛利跌至 8.9%',
            financialImpact: { netProfit: -420000, estimatedCost: 1842000 },
            deliveryImpactDays: 0,
            riskScore: 0.85,
            confidence: 0.94,
            recommended: false,
            actionSteps: [{ actionType: 'noop', description: '维持原定排期出运' }],
          },
          {
            id: 'B',
            title: '锁定 60% 远期汇率 + 宁波港合约舱位分流',
            description: '预计挽回 ¥35.5 万净利，综合毛利恢复至 14.1%，交期仅顺延 2 天',
            financialImpact: { netProfit: -65000, estimatedCost: 1487000 },
            deliveryImpactDays: 2,
            riskScore: 0.22,
            confidence: 0.94,
            recommended: true,
            actionSteps: [
              { actionType: 'fx_hedge', description: '锁定 60% 远期结汇额度' },
              { actionType: 'reroute_port', description: '切换宁波港协议舱位' },
            ],
          },
          {
            id: 'C',
            title: '触发合同调价函 + 华南备选厂直发',
            description: '毛利可提升至 16.8%，但存在约 22% 客户延签推迟风险',
            financialImpact: { netProfit: 112000, estimatedCost: 1365000 },
            deliveryImpactDays: 5,
            riskScore: 0.55,
            confidence: 0.81,
            recommended: false,
            actionSteps: [{ actionType: 'customer_reprice', description: '发送 FOB/CIF 附加费调价函' }],
          },
        ],
        recommendedScenarioId: 'B',
        sliderLabel: '远期锁汇与合约舱位分配比例',
        sliderValue: 60,
        costFloor: 1842000,
        estimatedImpactCny: -420000,
      },
      {
        id: 'dec-bom-mcu-b2',
        title: '华南二厂 B 线 14 天后主控 MCU 缺料停线预警',
        scenarioPrompt: '穿透多级 BOM 与在途 PO，评估 MCU-R5F100 交期漂移 11 天的替代料与加急采购对冲方案',
        employeeRole: 'PMC 参谋',
        status: 'pending',
        diagnosis: 'MCU-R5F100 晶圆排期延误 11 天，14 天后将击穿 3,000 颗安全库存，导致 2,400 台工业控制器停工 4 天。',
        executiveSummary: '检测到华南二厂 B 线关键物料 MCU-R5F100 齐套率降至 88.5%，若不介入将产生 ¥68.5 万停工与违约损失。建议立即启用工程已认证的国产 Pin-to-Pin 替代料（70%）配合现货急采（30%）。',
        evidence: [
          { source: 'bom_materials', metric: 'on_hand', value: '1,320 / 3,000' },
          { source: 'suppliers', metric: 'delay_days', value: '+11 天' },
        ],
        scenarios: [
          {
            id: 'A',
            title: '等待原厂到货（产线停工待料）',
            description: '产线停工 4 天并触发大客户 SLA 延期违约金',
            financialImpact: { netProfit: -685000, estimatedCost: 964000 },
            deliveryImpactDays: 4,
            riskScore: 0.92,
            confidence: 0.91,
            recommended: false,
            actionSteps: [{ actionType: 'delay_production', description: '顺延华南 B 线排产' }],
          },
          {
            id: 'B',
            title: '启用认证替代料 (70%) + 现货急采 (30%)',
            description: '产线零停工，额外成本仅 ¥9.8 万，较停线挽回 ¥58.7 万净利',
            financialImpact: { netProfit: -98000, estimatedCost: 1062000 },
            deliveryImpactDays: 0,
            riskScore: 0.25,
            confidence: 0.91,
            recommended: true,
            actionSteps: [
              { actionType: 'apply_ecn_alt', description: '签发 ECN 启用认证替代料' },
              { actionType: 'spot_purchase', description: '向现货市场补采 30% 急单' },
            ],
          },
          {
            id: 'C',
            title: '全量香港空运加急现货调拨',
            description: '无需工程切换，但现货与空运溢价高达 ¥24.0 万',
            financialImpact: { netProfit: -240000, estimatedCost: 1204000 },
            deliveryImpactDays: 0,
            riskScore: 0.38,
            confidence: 0.87,
            recommended: false,
            actionSteps: [{ actionType: 'air_freight_spot', description: '批准全量加急空运调拨' }],
          },
        ],
        recommendedScenarioId: 'B',
        sliderLabel: '工程认证替代料切换比例',
        sliderValue: 70,
        costFloor: 964000,
        estimatedImpactCny: -685000,
      },
      {
        id: 'dec-mcp-guard-01',
        title: 'WorkBuddy 外部 Agent 越权查底价与批量改单拦截',
        scenarioPrompt: '审计外部 MCP 请求对成本底价与订单批量修改的风险，生成隔离处置建议',
        employeeRole: 'MCP 网关管家',
        status: 'pending',
        diagnosis: '华东销售账号 #U-1084 通过 WorkBuddy MCP 试图拉取 cost_floor 明细并批量下调 18 笔订单金额。',
        executiveSummary: 'EnterprisePermissionPipeline 已自动对 cost_floor 执行列级 *** 脱敏，并将无界批量写请求在 Tier 1/Tier 5 挂起等待安全裁决。',
        evidence: [
          { source: 'arp_mcp_audit_logs', metric: 'protected_field', value: 'cost_floor' },
          { source: 'permission_pipeline', metric: 'risk_tier', value: 'critical' },
        ],
        scenarios: [
          {
            id: 'A',
            title: '保持阻断改单并推送内控审计留痕',
            description: '彻底拒绝批量改价，仅向 WorkBuddy 返回合法对外报价区间',
            financialImpact: { netProfit: 0, estimatedCost: 0 },
            deliveryImpactDays: 0,
            riskScore: 0.05,
            confidence: 1.0,
            recommended: true,
            actionSteps: [{ actionType: 'block_and_audit', description: '维持阻断并归档 RFC 8785 审计日志' }],
          },
          {
            id: 'B',
            title: '授予单次脱敏只读查询（底价输出 ***）',
            description: '放行脱敏后的区间查询，严禁任何写回动作',
            financialImpact: { netProfit: 0, estimatedCost: 0 },
            deliveryImpactDays: 0,
            riskScore: 0.15,
            confidence: 0.98,
            recommended: false,
            actionSteps: [{ actionType: 'grant_masked_read', description: '下发单次脱敏只读凭证' }],
          },
          {
            id: 'C',
            title: '特批放行该次批量修改（需 CFO 二次核准）',
            description: '风险提示：存在拆单避审内控风险，不建议直接放行',
            financialImpact: { netProfit: -150000, estimatedCost: 150000 },
            deliveryImpactDays: 0,
            riskScore: 0.88,
            confidence: 0.72,
            recommended: false,
            actionSteps: [{ actionType: 'escalate_cfo', description: '转交 CFO 强制复核' }],
          },
        ],
        recommendedScenarioId: 'A',
        sliderLabel: '受控只读脱敏摘要行数上限',
        sliderValue: 25,
        costFloor: 1420000,
        estimatedImpactCny: -150000,
      },
    ];
    for (const values of starterDecisions) {
      await decisionsRepo.create({ values });
    }
  }

  // 6. Seed starter persisted MCP audit logs if empty
  const auditRepo = db.getRepository('arp_mcp_audit_logs');
  if (auditRepo && (await auditRepo.find({ limit: 1 })).length === 0) {
    const starterLogs = [
      {
        id: 'mcp-log-01',
        source: 'workbuddy-mcp',
        method: 'tools/call',
        toolName: 'openarp_semantic_query',
        persona: 'sales',
        decision: 'allow',
        auditSignature: 'audit-abac-mask-cost_floor',
        status: 'success',
        errorMessage: '列级脱敏已生效: cost_floor 字段已自动遮罩为 ***',
        durationMs: 38,
      },
      {
        id: 'mcp-log-02',
        source: 'claude-cowork',
        method: 'tools/call',
        toolName: 'batch_update_export_orders',
        persona: 'mcp',
        decision: 'deny',
        auditSignature: 'audit-tier1-preflight-deny',
        status: 'denied',
        errorMessage: 'Tier 1 PreflightGuard 阻断：禁止无审批或无界批量改写订单表',
        durationMs: 12,
      },
      {
        id: 'mcp-log-03',
        source: 'workbuddy-mcp',
        method: 'tools/call',
        toolName: 'openarp_semantic_query',
        persona: 'cfo',
        decision: 'allow',
        auditSignature: 'audit-cfo-full-clearance',
        status: 'success',
        errorMessage: null,
        durationMs: 41,
      },
    ];
    for (const values of starterLogs) {
      await auditRepo.create({ values });
    }
  }

  console.log('[OpenARP] Starter collections & sample data verified (Embedded PGlite ready).');
}
