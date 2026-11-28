import type { Context, Next } from 'koa';
import { AIPermissionManager } from './ai-permission-manager';
import { EnterprisePermissionPipeline } from './permission-pipeline';
import type { PreflightCheckContext } from './preflight-guard';

/**
 * Koa middleware enforcing the 5-tier EnterprisePermissionPipeline,
 * per-user daily limits, and collection/field-level AI data scope.
 */
export function aiPermissionMiddleware(
  permissionManager: AIPermissionManager,
  pipeline?: EnterprisePermissionPipeline,
) {
  // Default to acceptSafe when no explicit pipeline is injected so read-only
  // requests pass cleanly while mutations still escalate for approval.
  const activePipeline = pipeline || new EnterprisePermissionPipeline({ mode: 'acceptSafe' });

  return async (ctx: Context & { state: any; action: any; request: any }, next: Next) => {
    // Only apply to AI-related routes
    if (!ctx.path.startsWith('/api/ai/')) {
      await next();
      return;
    }

    const user = ctx.state.currentUser;
    if (!user) {
      ctx.status = 401;
      ctx.body = {
        errors: [
          { message: 'Authentication required for AI operations', code: 'UNAUTHORIZED' },
        ],
      };
      return;
    }

    // 5-tier Enterprise Permission Pipeline evaluation
    const body = ctx.request?.body || {};
    const targetCollection = ctx.action?.params?.collection || body.collection || body.targetCollection;
    const queryStr = typeof body.query === 'string' ? body.query.trim() : '';
    const isMutatingSql = /^\s*(insert|update|delete|drop|alter|truncate|create|grant|revoke)\b/i.test(queryStr);
    const proposedAction =
      body.actionName ||
      ctx.action?.name ||
      (ctx.method === 'POST' || body.command || body.code || isMutatingSql ? 'execute' : 'read');

    const evalContext: PreflightCheckContext = {
      actionName: proposedAction,
      toolType: body.query ? 'sql' : 'api',
      queryOrCommand: body.query || body.command || body.code,
      targetCollection,
      targetPath: body.path || body.filePath,
      payload: body.data || body.payload,
    };
    if (Array.isArray(body.fields)) {
      evalContext.targetFields = body.fields;
    }

    const evaluation = activePipeline.evaluate(evalContext);

    if (evaluation.decision === 'deny') {
      ctx.status = 403;
      ctx.body = {
        errors: [
          {
            message: evaluation.rationale,
            code: 'PERMISSION_DENIED',
            auditSignature: evaluation.auditSignature,
          },
        ],
        evaluation,
      };
      return;
    }

    if (evaluation.decision === 'ask') {
      ctx.status = 202;
      ctx.body = {
        status: 'pending_approval',
        message: evaluation.rationale,
        evaluation,
      };
      return;
    }

    ctx.state.permissionEvaluation = evaluation;


    // Check daily limit
    if (!permissionManager.checkDailyLimit(user.id)) {
      ctx.status = 429;
      ctx.body = {
        errors: [
          { message: 'Daily AI operation limit reached', code: 'RATE_LIMITED' },
        ],
      };
      return;
    }

    // Apply data scope restrictions for queries
    if (ctx.action?.params?.collection) {
      const scope = permissionManager.getAIDataScope(user, ctx.action.params.collection);

      // If no readable collections, deny access
      if (scope.readableCollections.length === 0) {
        ctx.status = 403;
        ctx.body = {
          errors: [
            { message: 'Access denied to this collection', code: 'FORBIDDEN' },
          ],
        };
        return;
      }

      // Restrict fields via blacklist
      const blacklist = permissionManager.getFieldBlacklist(user, ctx.action.params.collection);
      if (blacklist.length > 0) {
        if (ctx.action.params.fields && Array.isArray(ctx.action.params.fields)) {
          // Filter out blacklisted fields from the requested fields
          ctx.action.params.fields = ctx.action.params.fields.filter(
            (f: string) => !blacklist.includes(f),
          );
        }
        // Also set blacklist on params so the data layer can enforce it
        if (!ctx.action.params.blacklist) {
          ctx.action.params.blacklist = {};
        }
        ctx.action.params.blacklist[ctx.action.params.collection] = blacklist;
      }

      // Restrict page size
      if (
        ctx.action.params.pageSize &&
        ctx.action.params.pageSize > scope.maxRowsPerQuery
      ) {
        ctx.action.params.pageSize = scope.maxRowsPerQuery;
      }
    }

    await next();
    permissionManager.incrementUsage(user.id);
  };
}

