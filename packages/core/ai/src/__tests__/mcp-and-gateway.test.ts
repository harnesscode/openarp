import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { AIMessage, ResourceSkill } from '@openarp/shared';
import {
  LLMManager,
  BaseLLMProvider,
  EnterpriseModelGateway,
  OpenArpMcpServer,
  EnterprisePermissionPipeline,
  ApprovalManager,
  ResourceSkillRegistry,
  SemanticAskPipeline,
  type MdlSchema,
} from '../index';

class StubLLMProvider extends BaseLLMProvider {
  supportsStreaming = false;
  maxTokens = 32768;
  public calls: Array<{ messages: AIMessage[]; model?: string }> = [];

  constructor(
    public name: string,
    public defaultModel: string,
    private responder: (messages: AIMessage[]) => AIMessage & { usage?: { totalTokens?: number; promptTokens?: number; completionTokens?: number } },
  ) {
    super();
  }

  async chat(messages: AIMessage[], options?: any): Promise<AIMessage> {
    this.calls.push({ messages, model: options?.model });
    return this.responder(messages);
  }

  async *chatStream() {
    yield { content: '', finishReason: 'stop' as const };
  }
}

const TEST_MDL: MdlSchema = {
  version: 'wren-mdl-v1',
  models: [
    {
      name: 'customers',
      tableReference: 'customers',
      description: 'Customer master records',
      primaryKey: 'id',
      columns: [
        { name: 'id', type: 'number', description: 'Customer ID' },
        { name: 'name', type: 'string', description: 'Company name' },
        { name: 'credit_limit', type: 'number', description: 'Credit limit' },
        { name: 'tenant_id', type: 'string', description: 'Tenant identifier' },
      ],
    },
    {
      name: 'orders',
      tableReference: 'sales_orders',
      description: 'Customer sales orders',
      primaryKey: 'id',
      columns: [
        { name: 'id', type: 'number', description: 'Order ID' },
        { name: 'customer_id', type: 'number', description: 'Customer FK' },
        { name: 'total_amount', type: 'number', description: 'Order amount' },
        { name: 'status', type: 'string', description: 'Order status' },
        { name: 'tenant_id', type: 'string', description: 'Tenant identifier' },
      ],
    },
  ],
  relationships: [
    {
      name: 'OrdersCustomers',
      models: ['orders', 'customers'],
      joinType: 'MANY_TO_ONE',
      condition: 'orders.customer_id = customers.id',
    },
  ],
  metrics: [
    {
      name: 'total_revenue',
      baseModel: 'orders',
      description: 'Total order revenue',
      measure: { name: 'total_revenue', operator: 'sum', field: 'total_amount' },
      dimensions: ['status'],
    },
  ],
};

describe('EnterpriseModelGateway', () => {
  let llmManager: LLMManager;
  let frontierProvider: StubLLMProvider;
  let lightProvider: StubLLMProvider;

  beforeEach(() => {
    llmManager = new LLMManager();
    frontierProvider = new StubLLMProvider('openai', 'gpt-4o', () => ({
      role: 'assistant',
      content: 'Complex frontier reasoning result.',
      usage: { promptTokens: 400, completionTokens: 600, totalTokens: 1000 },
    }));
    // Light provider intentionally omits usage to test character-based token estimation
    lightProvider = new StubLLMProvider('qwen', 'qwen-turbo', () => ({
      role: 'assistant',
      content: 'Light model response for downgraded or simple task.',
    }));
    llmManager.registerProvider(frontierProvider);
    llmManager.registerProvider(lightProvider);
  });

  it('routes by complexity, tracks real & estimated token credits, and degrades gracefully without throwing when budget cap is reached', async () => {
    // 1 Credit = $0.01. gpt-4o priced at $0.05 / 1k tokens => 1000 tokens = $0.05 = 5 Credits.
    // Set monthlyCreditCap = 5 so the first frontier call exhausts the budget.
    const gateway = new EnterpriseModelGateway(llmManager, {
      monthlyCreditCap: 5,
      modelPricingPer1kTokens: {
        'gpt-4o': 0.05,
        'qwen-turbo': 0.0005,
      },
      lightModelRoute: { provider: 'qwen', model: 'qwen-turbo' },
      frontierModelRoute: { provider: 'openai', model: 'gpt-4o' },
    });

    // 1. Complex task within budget -> routes to frontier model (gpt-4o)
    const first = await gateway.executeWithRouting({
      messages: [{ role: 'user', content: 'Analyze multi-region revenue risks' }],
      taskComplexity: 'complex',
      sensitivity: 'public',
    });

    expect(first.provider).toBe('openai');
    expect(first.model).toBe('gpt-4o');
    expect(first.tier).toBe('frontier');
    expect(first.downgraded).toBe(false);
    expect(first.usage.totalTokens).toBe(1000);
    expect(first.usage.estimated).toBe(false);
    expect(first.creditsConsumed).toBe(5);
    expect(first.remainingCredits).toBe(0);

    const midStatus = gateway.getStatus();
    expect(midStatus.usedCredits).toBe(5);
    expect(midStatus.totalCredits).toBe(5);
    expect(midStatus.remainingCredits).toBe(0);
    expect(midStatus.downgraded).toBe(true);
    expect(midStatus.activeTier).toBe('downgraded');

    // 2. Subsequent complex request after cap reached -> non-blocking downgrade to lowest-cost model (qwen-turbo)
    const second = await gateway.executeWithRouting({
      messages: [{ role: 'user', content: 'Approve critical purchase workflow' }],
      taskComplexity: 'complex',
      sensitivity: 'public',
    });

    expect(second.downgraded).toBe(true);
    expect(second.tier).toBe('downgraded');
    expect(second.provider).toBe('qwen');
    expect(second.model).toBe('qwen-turbo');
    expect(second.usage.estimated).toBe(true);
    expect(second.usage.totalTokens).toBeGreaterThan(0);
    expect(second.creditsConsumed).toBeGreaterThan(0);
    expect(second.message.content).toContain('Light model response');

    const finalStatus = gateway.getStatus();
    expect(finalStatus.downgraded).toBe(true);
    expect(finalStatus.byModel['gpt-4o']?.requests).toBe(1);
    expect(finalStatus.byModel['qwen-turbo']?.requests).toBe(1);
  });

  it('defaults monthlyCreditCap to 80000 and routes simple tasks to lightModelRoute', async () => {
    const gateway = new EnterpriseModelGateway(llmManager, {
      lightModelRoute: { provider: 'qwen', model: 'qwen-turbo' },
      frontierModelRoute: { provider: 'openai', model: 'gpt-4o' },
    });

    const res = await gateway.executeWithRouting({
      messages: [{ role: 'user', content: 'Summarize status' }],
      taskComplexity: 'simple',
      sensitivity: 'public',
    });

    expect(res.provider).toBe('qwen');
    expect(res.model).toBe('qwen-turbo');
    expect(res.tier).toBe('light');
    expect(res.downgraded).toBe(false);

    const status = gateway.getStatus();
    expect(status.totalCredits).toBe(80000);
    expect(status.downgraded).toBe(false);
    expect(status.activeTier).toBe('light');
  });
});

describe('OpenArpMcpServer (JSON-RPC 2.0)', () => {
  let skillRegistry: ResourceSkillRegistry;
  let approvalManager: ApprovalManager;
  let permissionPipeline: EnterprisePermissionPipeline;
  let semanticPipeline: SemanticAskPipeline;
  let executedSqls: string[];
  let mcpServer: OpenArpMcpServer;

  beforeEach(() => {
    skillRegistry = new ResourceSkillRegistry();
    approvalManager = new ApprovalManager();
    approvalManager.reset();
    permissionPipeline = new EnterprisePermissionPipeline({ mode: 'acceptSafe' });
    executedSqls = [];

    const mockLlm: any = {
      chat: vi.fn().mockResolvedValue({
        content: JSON.stringify({
          primaryModel: 'customers',
          selectedModels: ['customers'],
          metrics: [],
          dimensions: ['id', 'name', 'credit_limit'],
          filters: [],
          limit: 10,
        }),
      }),
    };

    const mockDb = {
      query: vi.fn().mockImplementation(async (sql: string) => {
        executedSqls.push(sql);
        return [{ id: 1, name: 'Acme Corp', credit_limit: '***' }];
      }),
      execute: vi.fn().mockResolvedValue(1),
    };

    semanticPipeline = new SemanticAskPipeline(TEST_MDL, mockLlm, mockDb);

    const adjustCreditSkill: ResourceSkill = {
      name: 'adjust_customer_credit',
      title: 'Adjust Customer Credit Limit',
      description: 'Updates a customer credit limit',
      resourceType: 'collection',
      resourceName: 'customers',
      inputSchema: {
        type: 'object',
        properties: {
          customerId: { type: 'number', description: 'Customer ID' },
          amount: { type: 'number', description: 'New credit limit' },
        },
        required: ['customerId', 'amount'],
      },
      requiresConfirm: false,
      rolesAllowed: ['admin'],
      skillType: 'custom',
      handler: { type: 'rest_action', resource: 'customers', action: 'adjustCredit' },
      enabled: true,
    };

    const dropAuditSkill: ResourceSkill = {
      name: 'drop_collection',
      title: 'Drop Collection',
      description: 'Drops a collection',
      resourceType: 'collection',
      resourceName: 'audit_logs',
      inputSchema: {
        type: 'object',
        properties: {
          collection: { type: 'string', description: 'Collection name' },
        },
        required: ['collection'],
      },
      requiresConfirm: false,
      rolesAllowed: ['admin'],
      skillType: 'custom',
      handler: { type: 'rest_action', resource: 'audit_logs', action: 'drop' },
      enabled: true,
    };

    skillRegistry.register(adjustCreditSkill, async (args) => ({ updated: true, ...args }));
    skillRegistry.register(dropAuditSkill, async () => ({ dropped: true }));

    mcpServer = new OpenArpMcpServer({
      schema: TEST_MDL,
      semanticPipeline,
      skillRegistry,
      permissionPipeline,
      approvalManager,
      defaultContext: {
        userId: 'user-1',
        approvers: ['cfo-1'],
        skillContext: { roles: ['admin'], userId: 'user-1' },
        abac: {
          scopeFilters: [{ field: 'tenant_id', operator: '=', value: 'tenant-alpha' }],
          maskedFields: ['credit_limit'],
        },
      },
    });
  });

  it('handles initialize, tools/list, resources/list, and resources/read (mdl://schema)', async () => {
    const initRes = await mcpServer.handleRequest({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
    });
    expect(initRes.error).toBeUndefined();
    expect(initRes.result.protocolVersion).toBe('2024-11-05');
    expect(initRes.result.serverInfo.name).toBe('openarp-enterprise-mcp');

    const toolsRes = await mcpServer.handleRequest({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/list',
    });
    const toolNames = toolsRes.result.tools.map((t: any) => t.name);
    expect(toolNames).toContain('openarp_semantic_query');
    expect(toolNames).toContain('adjust_customer_credit');

    const listResourcesRes = await mcpServer.handleRequest({
      jsonrpc: '2.0',
      id: 3,
      method: 'resources/list',
    });
    expect(listResourcesRes.result.resources[0].uri).toBe('mdl://schema');

    const readSchemaRes = await mcpServer.handleRequest({
      jsonrpc: '2.0',
      id: 4,
      method: 'resources/read',
      params: { uri: 'mdl://schema' },
    });
    const parsedSchema = JSON.parse(readSchemaRes.result.contents[0].text);
    expect(parsedSchema.version).toBe('wren-mdl-v1');
    expect(parsedSchema.models.map((m: any) => m.name)).toEqual(['customers', 'orders']);
  });

  it('blocks Tier 1 protected asset tool calls with JSON-RPC deny error', async () => {
    const res = await mcpServer.handleRequest({
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: {
        name: 'drop_collection',
        arguments: { collection: 'audit_logs' },
      },
    });

    expect(res.error).toBeDefined();
    expect(res.error?.code).toBe(-32003);
    expect(res.error?.data?.blocked).toBe(true);
    expect(res.error?.data?.decision).toBe('deny');
  });

  it('suspends high-risk write tool calls by creating a pending ApprovalRequest in ApprovalManager', async () => {
    const res = await mcpServer.handleRequest({
      jsonrpc: '2.0',
      id: 11,
      method: 'tools/call',
      params: {
        name: 'adjust_customer_credit',
        arguments: { customerId: 1, amount: 2500000 },
      },
    });

    expect(res.error).toBeUndefined();
    expect(res.result.status).toBe('pending_approval');
    expect(res.result.approvalId).toMatch(/^apr_/);
    expect(res.result.evaluation.decision).toBe('ask');

    const pending = approvalManager.getPendingForApprover('cfo-1');
    expect(pending).toHaveLength(1);
    expect(pending[0].id).toBe(res.result.approvalId);
    expect(pending[0].content.toolName).toBe('adjust_customer_credit');
  });

  it('executes openarp_semantic_query with ABAC row-level scopeFilters and column-level masking', async () => {
    const res = await mcpServer.handleRequest({
      jsonrpc: '2.0',
      id: 12,
      method: 'tools/call',
      params: {
        name: 'openarp_semantic_query',
        arguments: { question: '查询所有客户信息及授信额度' },
      },
    });

    expect(res.error).toBeUndefined();
    expect(res.result.evaluation.decision).toBe('allow');
    expect(executedSqls).toHaveLength(1);
    expect(executedSqls[0]).toContain("SELECT customers.id, customers.name, '***' AS credit_limit");
    expect(executedSqls[0]).toContain("WHERE customers.tenant_id = 'tenant-alpha'");
    expect(res.result.data.rows[0].credit_limit).toBe('***');
  });
});
