import type { SkillContext } from '@openarp/shared';
import type { MdlSchema, SemanticCompileOptions } from '../semantic-sql/types';
import type { SemanticAskPipeline } from '../semantic-sql/ask-pipeline';
import type { ResourceSkillRegistry } from '../skills/resource-skill-registry';
import type { EnterprisePermissionPipeline, PipelineEvaluationResult } from '../permissions/permission-pipeline';
import type { ApprovalManager, ApprovalRequest } from '../permissions/approval';
import type { PreflightCheckContext } from '../permissions/preflight-guard';

export const MCP_PROTOCOL_VERSION = '2024-11-05';
export const MCP_SERVER_NAME = 'openarp-enterprise-mcp';

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, any>;
}

export interface JsonRpcError {
  code: number;
  message: string;
  data?: any;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: any;
  error?: JsonRpcError;
}

export interface McpToolDescriptor {
  name: string;
  description: string;
  inputSchema: Record<string, any>;
}

export interface McpResourceDescriptor {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

export interface McpAbacPolicy {
  scopeFilters?: Array<{ field: string; operator: string; value: any }>;
  maskedFields?: string[];
}

export interface McpServerContext {
  skillContext?: SkillContext;
  abac?: McpAbacPolicy;
  approvers?: string[];
  userId?: string;
  agentId?: string;
}

export interface OpenArpMcpServerOptions {
  schema: MdlSchema;
  semanticPipeline: SemanticAskPipeline;
  skillRegistry: ResourceSkillRegistry;
  permissionPipeline: EnterprisePermissionPipeline;
  approvalManager: ApprovalManager;
  defaultContext?: McpServerContext;
  serverVersion?: string;
}

export interface McpPendingApprovalReceipt {
  status: 'pending_approval';
  approvalId: string;
  approvalRequest: ApprovalRequest;
  evaluation: PipelineEvaluationResult;
  content: Array<{ type: 'text'; text: string }>;
  isError: false;
}

const SEMANTIC_QUERY_TOOL_NAME = 'openarp_semantic_query';
const MDL_SCHEMA_URI = 'mdl://schema';

/**
 * OpenArpMcpServer
 *
 * Standard JSON-RPC 2.0 Model Context Protocol (MCP) server exposing
 * OpenARP's Semantic SQL engine, runtime ResourceSkills, and MDL schema
 * behind the 5-tier EnterprisePermissionPipeline, ApprovalManager escrow,
 * and ABAC row/column enforcement.
 */
export class OpenArpMcpServer {
  private schema: MdlSchema;
  private semanticPipeline: SemanticAskPipeline;
  private skillRegistry: ResourceSkillRegistry;
  private permissionPipeline: EnterprisePermissionPipeline;
  private approvalManager: ApprovalManager;
  private defaultContext: McpServerContext;
  private serverVersion: string;

  constructor(options: OpenArpMcpServerOptions) {
    this.schema = options.schema;
    this.semanticPipeline = options.semanticPipeline;
    this.skillRegistry = options.skillRegistry;
    this.permissionPipeline = options.permissionPipeline;
    this.approvalManager = options.approvalManager;
    this.defaultContext = options.defaultContext ?? {};
    this.serverVersion = options.serverVersion ?? '1.0.0';
  }

  updateSchema(schema: MdlSchema): void {
    this.schema = schema;
    this.semanticPipeline.updateSchema(schema);
  }

  /**
   * Dispatches a standard JSON-RPC 2.0 MCP request.
   */
  async handleRequest(
    request: JsonRpcRequest,
    context?: McpServerContext,
  ): Promise<JsonRpcResponse> {
    const id = request?.id ?? null;

    if (!request || request.jsonrpc !== '2.0' || typeof request.method !== 'string') {
      return this.errorResponse(id, -32600, 'Invalid Request: expected JSON-RPC 2.0 envelope');
    }

    const effectiveContext: McpServerContext = {
      ...this.defaultContext,
      ...context,
      skillContext: {
        ...this.defaultContext.skillContext,
        ...context?.skillContext,
      },
      abac: {
        scopeFilters: [
          ...(this.defaultContext.abac?.scopeFilters ?? []),
          ...(context?.abac?.scopeFilters ?? []),
        ],
        maskedFields: [
          ...(this.defaultContext.abac?.maskedFields ?? []),
          ...(context?.abac?.maskedFields ?? []),
        ],
      },
    };

    try {
      switch (request.method) {
        case 'initialize':
          return this.successResponse(id, this.handleInitialize());
        case 'notifications/initialized':
          return this.successResponse(id, {});
        case 'tools/list':
          return this.successResponse(id, this.handleToolsList(effectiveContext));
        case 'tools/call':
          return await this.handleToolsCall(id, request.params, effectiveContext);
        case 'resources/list':
          return this.successResponse(id, this.handleResourcesList());
        case 'resources/read':
          return this.handleResourcesRead(id, request.params);
        default:
          return this.errorResponse(id, -32601, `Method not found: ${request.method}`);
      }
    } catch (err: any) {
      return this.errorResponse(id, -32603, err?.message ?? 'Internal server error');
    }
  }

  private handleInitialize() {
    return {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
      },
      serverInfo: {
        name: MCP_SERVER_NAME,
        version: this.serverVersion,
      },
    };
  }

  private handleToolsList(context: McpServerContext): { tools: McpToolDescriptor[] } {
    const semanticTool: McpToolDescriptor = {
      name: SEMANTIC_QUERY_TOOL_NAME,
      description:
        'Execute a read-only natural language analytical query against the OpenARP MDL semantic layer with ABAC row-level and column-level enforcement.',
      inputSchema: {
        type: 'object',
        properties: {
          question: {
            type: 'string',
            description: 'Natural language analytical question to translate into safe SQL.',
          },
          scopeFilters: {
            type: 'array',
            description: 'Optional ABAC row-level scope filters.',
          },
          maskedFields: {
            type: 'array',
            description: 'Optional ABAC column-level fields to mask.',
          },
        },
        required: ['question'],
      },
    };

    const skillTools: McpToolDescriptor[] = this.skillRegistry
      .getAvailableTools(context.skillContext ?? {})
      .map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.parameters,
      }));

    return {
      tools: [semanticTool, ...skillTools],
    };
  }

  private async handleToolsCall(
    id: string | number | null,
    params: Record<string, any> | undefined,
    context: McpServerContext,
  ): Promise<JsonRpcResponse> {
    const toolName = params?.name;
    if (typeof toolName !== 'string' || toolName.trim().length === 0) {
      return this.errorResponse(id, -32602, 'Invalid params: "name" must be a non-empty string');
    }

    const args: Record<string, any> =
      params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};

    const isSemanticQuery = toolName === SEMANTIC_QUERY_TOOL_NAME;

    // 1. Evaluate 5-tier EnterprisePermissionPipeline before executing any tool
    const evalContext: PreflightCheckContext = {
      actionName: isSemanticQuery ? 'query_semantic_sql' : toolName,
      toolType: isSemanticQuery ? 'sql' : 'skill',
      queryOrCommand: args.query || args.command || args.code || args.question,
      targetCollection: args.collection || args.targetCollection || args.model,
      targetPath: args.path || args.filePath,
      // Only treat args as mutation payload for non-semantic-query tools or explicit data payloads
      payload: isSemanticQuery ? args.data || args.payload : args,
    };

    const evaluation = this.permissionPipeline.evaluate(evalContext);

    if (evaluation.decision === 'deny') {
      return this.errorResponse(id, -32003, `Permission denied: ${evaluation.rationale}`, {
        blocked: true,
        decision: evaluation.decision,
        evaluation,
      });
    }

    if (evaluation.decision === 'ask') {
      const triggeredBy =
        context.userId ??
        (context.skillContext?.userId !== undefined
          ? String(context.skillContext.userId)
          : 'mcp-client');
      const approvers =
        context.approvers && context.approvers.length > 0 ? context.approvers : ['admin'];

      const approvalRequest = await this.approvalManager.createRequest({
        contentType: 'mcp_tool',
        generatedBy: context.agentId ?? MCP_SERVER_NAME,
        triggeredBy,
        content: {
          toolName,
          arguments: args,
          evaluation,
        },
        approvers,
      });

      const receipt: McpPendingApprovalReceipt = {
        status: 'pending_approval',
        approvalId: approvalRequest.id,
        approvalRequest,
        evaluation,
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              status: 'pending_approval',
              approvalId: approvalRequest.id,
              message: evaluation.rationale,
              auditSignature: evaluation.auditSignature,
            }),
          },
        ],
        isError: false,
      };

      return this.successResponse(id, receipt);
    }

    // 2. Execute allowed tool
    if (isSemanticQuery) {
      const question = typeof args.question === 'string' ? args.question : args.prompt;
      if (typeof question !== 'string' || question.trim().length === 0) {
        return this.errorResponse(
          id,
          -32602,
          'Invalid params: "arguments.question" is required for openarp_semantic_query',
        );
      }

      // Server-side ABAC policies are always enforced and combined with any additive constraints
      const abacOptions: SemanticCompileOptions = {
        scopeFilters: [
          ...(context.abac?.scopeFilters ?? []),
          ...(Array.isArray(args.scopeFilters) ? args.scopeFilters : []),
        ],
        maskedFields: [
          ...(context.abac?.maskedFields ?? []),
          ...(Array.isArray(args.maskedFields) ? args.maskedFields : []),
        ],
      };

      const queryResult = await this.semanticPipeline.ask(question, abacOptions);
      return this.successResponse(id, {
        data: queryResult,
        evaluation,
        content: [
          {
            type: 'text',
            text: JSON.stringify(queryResult),
          },
        ],
        isError: false,
      });
    }

    if (!this.skillRegistry.has(toolName)) {
      return this.errorResponse(id, -32601, `Tool not found: ${toolName}`);
    }

    const skillResult = await this.skillRegistry.execute(
      toolName,
      args,
      context.skillContext ?? {},
    );

    if (skillResult.type === 'confirmation') {
      const triggeredBy =
        context.userId ??
        (context.skillContext?.userId !== undefined
          ? String(context.skillContext.userId)
          : 'mcp-client');
      const approvers =
        context.approvers && context.approvers.length > 0 ? context.approvers : ['admin'];

      const approvalRequest = await this.approvalManager.createRequest({
        contentType: 'mcp_tool',
        generatedBy: context.agentId ?? MCP_SERVER_NAME,
        triggeredBy,
        content: {
          toolName,
          arguments: args,
          confirmationRequest: skillResult.request,
          evaluation,
        },
        approvers,
      });

      return this.successResponse(id, {
        status: 'pending_approval',
        approvalId: approvalRequest.id,
        approvalRequest,
        confirmationRequest: skillResult.request,
        evaluation,
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              status: 'pending_approval',
              approvalId: approvalRequest.id,
              confirmationId: skillResult.request.confirmationId,
              message: skillResult.request.humanReadableAction,
            }),
          },
        ],
        isError: false,
      });
    }

    return this.successResponse(id, {
      data: skillResult.result,
      evaluation,
      content: [
        {
          type: 'text',
          text: JSON.stringify(skillResult.result),
        },
      ],
      isError: false,
    });
  }

  private handleResourcesList(): { resources: McpResourceDescriptor[] } {
    return {
      resources: [
        {
          uri: MDL_SCHEMA_URI,
          name: 'OpenARP MDL Schema',
          description:
            'Active Modeling Definition Language (MDL) schema defining models, relationships, and metrics.',
          mimeType: 'application/json',
        },
      ],
    };
  }

  private handleResourcesRead(
    id: string | number | null,
    params: Record<string, any> | undefined,
  ): JsonRpcResponse {
    const uri = params?.uri;
    if (uri !== MDL_SCHEMA_URI) {
      return this.errorResponse(
        id,
        -32602,
        `Resource not found: ${String(uri)}`,
      );
    }

    return this.successResponse(id, {
      contents: [
        {
          uri: MDL_SCHEMA_URI,
          mimeType: 'application/json',
          text: JSON.stringify(this.schema, null, 2),
        },
      ],
    });
  }

  private successResponse(id: string | number | null, result: any): JsonRpcResponse {
    return {
      jsonrpc: '2.0',
      id,
      result,
    };
  }

  private errorResponse(
    id: string | number | null,
    code: number,
    message: string,
    data?: any,
  ): JsonRpcResponse {
    return {
      jsonrpc: '2.0',
      id,
      error: data !== undefined ? { code, message, data } : { code, message },
    };
  }
}
