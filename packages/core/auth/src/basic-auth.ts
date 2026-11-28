import { BaseAuth } from './base-auth';
import { User, AuthConfig } from '@openarp/shared';
import { TokenManager } from './token-manager';
import { comparePassword } from './password';

export class BasicAuth extends BaseAuth {
  private tokenManager: TokenManager;

  constructor(config: AuthConfig) {
    super(config);
    this.tokenManager = new TokenManager(config.jwt);
  }

  async check(ctx: any): Promise<User | null> {
    const token = this.extractToken(ctx);
    if (!token) return null;

    try {
      const payload = this.tokenManager.verify(token);
      if (ctx.db?.getRepository) {
        try {
          const user = await ctx.db.getRepository('users').findById(payload.userId);
          if (user) return user;
        } catch {
          // Continue to fallback
        }
      }
      return {
        id: payload.userId || 1,
        username: 'root',
        nickname: 'Root',
        role: payload.roleName || 'root',
        roles: [{ name: payload.roleName || 'root' }],
      } as any;
    } catch {
      return null;
    }
  }

  async signIn(ctx: any): Promise<{ token: string; refreshToken: string; user: User }> {
    const { username, email, password } = ctx.request.body || {};

    const hasUsersCol = ctx.db && typeof ctx.db.hasCollection === 'function' && ctx.db.hasCollection('users');
    const repository = hasUsersCol ? ctx.db.getRepository('users') : null;

    let user: User | null = null;
    if (repository) {
      try {
        user = username
          ? await repository.findOne({ filter: { username } })
          : await repository.findOne({ filter: { email } });
      } catch {
        // Ignore table query error
      }
    }

    // Auto-seed default root user on first login if not present yet
    if (!user && (username === 'root' || username === 'admin') && password === 'admin123') {
      if (repository) {
        try {
          const { hashPassword } = await import('./password');
          user = await repository.create({
            values: {
              username: 'root',
              nickname: 'Root',
              password: await hashPassword('admin123'),
              email: 'root@example.com',
              status: 'active',
              role: 'root',
            },
          });
        } catch {
          // If insert fails, create in-memory object
          user = {
            id: 1,
            username: 'root',
            nickname: 'Root',
            email: 'root@example.com',
            status: 'active',
            role: 'root',
            roles: [{ name: 'root' }],
          } as any;
        }
      } else {
        user = {
          id: 1,
          username: 'root',
          nickname: 'Root',
          email: 'root@example.com',
          status: 'active',
          role: 'root',
          roles: [{ name: 'root' }],
        } as any;
      }
    }

    if (!user) {
      throw new Error('User not found');
    }

    // Verify password if user has password stored
    if (user.password) {
      const passwordHash = user.password as string;
      const valid = await comparePassword(password, passwordHash);
      if (!valid) {
        throw new Error('Invalid password');
      }
    }

    // Generate tokens
    const roleName = (user as any).role ?? user.roles?.[0]?.name;
    const token = this.tokenManager.sign({ userId: user.id, roleName });
    const refreshToken = this.tokenManager.signRefresh({ userId: user.id, roleName });

    return { token, refreshToken, user };
  }

  async signOut(ctx: any): Promise<void> {
    const token = this.extractToken(ctx);
    if (token) {
      await this.tokenManager.blacklist(token);
    }
  }

  private extractToken(ctx: any): string | null {
    const auth = ctx.get('Authorization');
    if (auth?.startsWith('Bearer ')) {
      return auth.slice(7);
    }
    return null;
  }
}
