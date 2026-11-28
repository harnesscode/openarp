import { Context, Next } from 'koa';
import { AuthManager } from './auth-manager';

/**
 * Middleware that authenticates the request and sets ctx.state.currentUser / ctx.state.currentRole.
 * Does not block unauthenticated requests — use requireAuth() for that.
 */
export function authMiddleware(authManager: AuthManager) {
  return async (ctx: Context & { state: any }, next: Next) => {
    let user = await authManager.authenticate(ctx);
    const isSingleUserMode = process.env.SINGLE_USER_MODE === 'true' || process.env.SINGLE_USER_MODE === '1';
    if (!user && isSingleUserMode) {
      user = {
        id: 1,
        name: 'Local Admin',
        username: 'admin',
        email: 'admin@openarp.local',
        role: 'root',
        roles: [{ name: 'root' }],
      } as any;
    }
    ctx.state.currentUser = user;
    // Support both plain `role` string field and `roles` array association
    ctx.state.currentRole = (user as any)?.role ?? user?.roles?.[0]?.name;
    await next();
  };
}

/**
 * Middleware that requires authentication.
 * Returns 401 if no currentUser is set on ctx.state.
 */
export function requireAuth() {
  return async (ctx: Context & { state: any }, next: Next) => {
    const isSingleUserMode = process.env.SINGLE_USER_MODE === 'true' || process.env.SINGLE_USER_MODE === '1';
    if (!ctx.state.currentUser) {
      if (isSingleUserMode) {
        ctx.state.currentUser = {
          id: 1,
          name: 'Local Admin',
          username: 'admin',
          email: 'admin@openarp.local',
          role: 'root',
          roles: [{ name: 'root' }],
        };
        ctx.state.currentRole = 'root';
        await next();
        return;
      }
      ctx.status = 401;
      ctx.body = { errors: [{ message: 'Authentication required', code: 'UNAUTHORIZED' }] };
      return;
    }
    await next();
  };
}
