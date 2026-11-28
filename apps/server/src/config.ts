export function getConfig() {
  const edition = (process.env.OPENARP_EDITION?.toLowerCase() as 'ce' | 'ee' | 'saas') || 'ce';
  const dbUrl = process.env.DATABASE_URL || '';
  const isExternalPostgresUrl = dbUrl.startsWith('postgres://') || dbUrl.startsWith('postgresql://');

  // Default Community Edition (CE) to zero-config Embedded PGlite unless explicitly disabled
  const usePglite =
    process.env.USE_PGLITE !== undefined
      ? process.env.USE_PGLITE === 'true'
      : edition === 'ce' && !isExternalPostgresUrl;

  if (edition === 'ce' && process.env.SINGLE_USER_MODE === undefined) {
    process.env.SINGLE_USER_MODE = 'true';
  }

  return {
    database: {
      dialect: 'postgres' as const,
      usePglite,
      pgliteDataDir: process.env.PGLITE_DATA_DIR || (usePglite ? '.data/openarp-pglite' : undefined),
      pglitePort: process.env.PGLITE_PORT ? parseInt(process.env.PGLITE_PORT) : 5433,
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      username: process.env.DB_USER || 'openarp',
      password: process.env.DB_PASSWORD || 'openarp',
      database: process.env.DB_NAME || 'openarp',
      logging: process.env.DB_LOGGING === 'true',
    },
    server: {
      port: parseInt(process.env.PORT || '3000'),
      cors: true,
    },
    auth: {
      jwt: {
        secret: process.env.JWT_SECRET || 'openarp-dev-secret-change-in-production',
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
        refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
      },
    },
    ai: {
      defaultProvider: process.env.AI_DEFAULT_PROVIDER || 'openai',
      openai: {
        apiKey: process.env.OPENAI_API_KEY || '',
        baseURL: process.env.OPENAI_BASE_URL,
        model: process.env.OPENAI_MODEL || 'gpt-4o',
      },
      anthropic: {
        apiKey: process.env.ANTHROPIC_API_KEY || '',
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514',
      },
    },
    storage: {
      type: process.env.STORAGE_TYPE || 'local',
      localPath: process.env.STORAGE_LOCAL_PATH || './storage/uploads',
    },
    redis: {
      url: process.env.REDIS_URL || 'redis://localhost:6379',
    },
    edition,
  };
}

export type AppConfig = ReturnType<typeof getConfig>;
