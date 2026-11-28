import type { Context, Next } from 'koa';
import { AIPermissionManager } from './ai-permission-manager';
import { EnterprisePermissionPipeline } from './permission-pipeline';
import { checkProtectedAsset } from './protected-assets';
import { PreflightGuardEngine } from './preflight-guard';

export function aiPermissionMiddleware(
  permissionManager: AIPermissionManager,
  pipeline?: EnterprisePermissionPipeline,
) {
  const activePipeline = pipeline || new EnterprisePermissionPipeline({ mode: 'default' });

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

    // Hard Deny: Check Protected Assets on target collection / payload
    const body = ctx.request?.body || {};
    const targetCollection = ctx.action?.params?.collection || body.collection || body.targetCollection;
    const proposedAction = body.actionName || ctx.action?.name || (ctx.method === 'POST' ? 'execute' : 'read');

    const protectedCheck = checkProtectedAsset({
      collection: targetCollection,
      fields: body.fields || (body.data ? Object.keys(body.data) : undefined),
      operation: proposedAction,
      path: body.path || body.filePath,
    });

    if (protectedCheck && protectedCheck.isBlocked) {
      ctx.status = 403;
      ctx.body = {
        errors: [
          {
            message: protectedCheck.reason,
            code: 'PROTECTED_ASSET_DENY',
            target: protectedCheck.target,
            category: protectedCheck.category,
            severity: protectedCheck.severity,
          },
        ],
      };
      return;
    }

    // Pre-flight AST & Structural Guard for incoming queries or code
    if (body.query || body.command || body.code) {
      const preflight = PreflightGuardEngine.inspect({
        actionName: proposedAction,
        toolType: body.query ? 'sql' : 'bash',
        queryOrCommand: body.query || body.command || body.code,
        targetCollection,
        payload: body.data || body.payload,
      });

      if (!preflight.passed && preflight.riskScore >= 90) {
        ctx.status = 403;
        ctx.body = {
          errors: [
            {
              message: `[Preflight Guard] 操作被拒绝: ${preflight.explanation}`,
              code: 'PREFLIGHT_DENY',
              violations: preflight.violations,
              riskScore: preflight.riskScore,
            },
          ],
        };
        return;
      }
    }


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

