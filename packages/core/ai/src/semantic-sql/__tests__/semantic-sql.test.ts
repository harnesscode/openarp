import { describe, it, expect, vi } from 'vitest';
import {
  MdlSchema,
  MdlGraphResolver,
  SemanticSqlCompiler,
  SemanticRagService,
  SemanticAskPipeline,
} from '../index';

const SAMPLE_MDL: MdlSchema = {
  version: 'wren-mdl-v1',
  models: [
    {
      name: 'customers',
      tableReference: 'customers',
      description: 'Customer master accounts and credit profiles',
      primaryKey: 'id',
      columns: [
        { name: 'id', type: 'number', description: 'Customer ID' },
        { name: 'name', type: 'string', description: 'Company name', synonyms: ['客户名', '企业名称'] },
        { name: 'credit_limit', type: 'number', description: 'Credit limit amount', synonyms: ['授信额度'] },
        { name: 'status', type: 'string', description: 'Account status' },
      ],
    },
    {
      name: 'orders',
      tableReference: 'sales_orders',
      description: 'Sales order master records',
      primaryKey: 'id',
      columns: [
        { name: 'id', type: 'number', description: 'Order ID' },
        { name: 'customer_id', type: 'number', description: 'Foreign key to customers' },
        { name: 'order_no', type: 'string', description: 'Order serial number' },
        { name: 'total_amount', type: 'number', description: 'Total monetary value of order', synonyms: ['订单金额', '总价'] },
        { name: 'status', type: 'string', description: 'Order status' },
      ],
    },
  ],
  relationships: [
    {
      name: 'OrdersCustomers',
      models: ['orders', 'customers'],
      joinType: 'MANY_TO_ONE',
      condition: 'orders.customer_id = customers.id',
      description: 'Order belongs to customer',
    },
  ],
  metrics: [
    {
      name: 'total_revenue',
      baseModel: 'orders',
      description: 'Sum of all order amounts',
      measure: { name: 'total_revenue', operator: 'sum', field: 'total_amount' },
      dimensions: ['status'],
    },
  ],
};

describe('WrenAI-Aligned TypeScript Semantic SQL Engine', () => {
  it('MdlGraphResolver resolves correct Join path between connected models', () => {
    const resolver = new MdlGraphResolver(SAMPLE_MDL);
    const path = resolver.findJoinPath('orders', 'customers');
    expect(path).toHaveLength(1);
    expect(path[0].name).toBe('OrdersCustomers');
    expect(path[0].condition).toBe('orders.customer_id = customers.id');
  });

  it('SemanticRagService accurately retrieves models and metrics for natural language query', () => {
    const rag = new SemanticRagService(SAMPLE_MDL);
    const result = rag.retrieveRelevantContext('查一下所有订单金额大于5000的客户名');
    expect(result.matchedModels.map((m) => m.name)).toContain('orders');
    expect(result.matchedModels.map((m) => m.name)).toContain('customers');
    expect(result.compactPromptContext).toContain('Model: customers');
    expect(result.compactPromptContext).toContain('Model: orders');
  });

  it('SemanticSqlCompiler compiles structured intent into safe PostgreSQL SELECT query', () => {
    const compiler = new SemanticSqlCompiler(SAMPLE_MDL);
    const sql = compiler.compile({
      primaryModel: 'orders',
      selectedModels: ['orders', 'customers'],
      metrics: ['total_revenue'],
      dimensions: ['orders.status', 'customers.name'],
      filters: [
        { field: 'orders.status', operator: '=', value: 'shipped' },
        { field: 'orders.total_amount', operator: '>', value: 1000 },
      ],
      orderBy: { field: 'total_revenue', direction: 'DESC' },
      limit: 25,
    });

    expect(sql).toContain('SELECT orders.status, customers.name, SUM(orders.total_amount) AS total_revenue');
    expect(sql).toContain('FROM sales_orders AS orders');
    expect(sql).toContain('LEFT JOIN customers AS customers ON orders.customer_id = customers.id');
    expect(sql).toContain("WHERE orders.status = 'shipped' AND orders.total_amount > 1000");
    expect(sql).toContain('GROUP BY orders.status, customers.name');
    expect(sql).toContain('ORDER BY total_revenue DESC');
    expect(sql).toContain('LIMIT 25;');
  });

  it('SemanticSqlCompiler strictly blocks dangerous DDL and write statements', () => {
    const compiler = new SemanticSqlCompiler(SAMPLE_MDL);
    expect(() => {
      // simulate malicious prompt inject
      compiler.compile({
        primaryModel: 'orders',
        selectedModels: ['orders'],
        metrics: [],
        dimensions: ['id'],
        filters: [{ field: 'id; DROP TABLE users; --', operator: '=', value: 1 }],
      });
    }).toThrow(/Security Violation/);
  });

  it('SemanticAskPipeline detects CRUD intent and supports create/update/delete with dry-run and SQL generation', async () => {
    const mockLlm: any = {
      chat: vi.fn().mockResolvedValue({
        content: JSON.stringify({
          action: 'create',
          model: 'customers',
          values: { name: 'Acme Corp', credit_limit: 1000000 },
        }),
      }),
    };
    const executedSqls: string[] = [];
    const mockDb = {
      query: vi.fn().mockResolvedValue([]),
      execute: vi.fn().mockImplementation(async (sql: string) => {
        executedSqls.push(sql);
        return 1;
      }),
    };

    const pipeline = new SemanticAskPipeline(SAMPLE_MDL, mockLlm, mockDb);

    // Intent detection
    expect(pipeline.isCrudIntent('请新增一个客户信息')).toBe(true);
    expect(pipeline.isCrudIntent('修改订单 ORD-001 状态为 shipped')).toBe(true);
    expect(pipeline.isCrudIntent('删除客户 123')).toBe(true);
    expect(pipeline.isCrudIntent('统计各个客户的总销售额')).toBe(false);

    // Dry-run create
    const dryRunResult = await pipeline.handleCrud({
      action: 'create',
      model: 'customers',
      values: { name: 'Acme Corp', credit_limit: 1000000 },
      dryRun: true,
    });
    expect(dryRunResult.executed).toBe(false);
    expect(dryRunResult.requiresConfirmation).toBe(true);
    expect(dryRunResult.sql).toContain('INSERT INTO customers');
    expect(executedSqls.length).toBe(0);

    // Confirmed create
    const executeResult = await pipeline.handleCrud({
      action: 'create',
      model: 'customers',
      values: { name: 'Acme Corp', credit_limit: 1000000 },
      dryRun: false,
    });
    expect(executeResult.executed).toBe(true);
    expect(executedSqls.length).toBe(1);
    expect(executedSqls[0]).toContain('INSERT INTO customers');

    // Dry-run update
    const updateDryRun = await pipeline.handleCrud({
      action: 'update',
      model: 'customers',
      values: { status: 'frozen' },
      filter: { id: 1 },
      dryRun: true,
    });
    expect(updateDryRun.executed).toBe(false);
    expect(updateDryRun.sql).toContain('UPDATE customers SET status = \'frozen\' WHERE id = 1');

    // askOrMutate router
    const askOrMutateResult = await pipeline.askOrMutate('新增客户 Acme Corp');
    expect(askOrMutateResult.resultType).toBe('crud');
  });
});
