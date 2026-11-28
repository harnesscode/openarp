import path from 'node:path';
import fs from 'node:fs/promises';
import net from 'node:net';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

export interface PgliteDbExec {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[]; rowCount: number }>;
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

export interface PgliteServerHandle {
  server: PGLiteSocketServer;
  pglite: PGlite;
  port: number;
  host: string;
  dataDir?: string;
  connectionString: string;
}

let activePglite: PGlite | null = null;
let activeDataDir: string | undefined;
let activePgliteServer: PgliteServerHandle | null = null;

/**
 * Checks whether PGlite should be used instead of external Postgres.
 */
export function isPgliteRequested(): boolean {
  if (process.env.USE_PGLITE === 'false') return false;
  if (process.env.USE_PGLITE === 'true') return true;

  const dbUrl = process.env.DATABASE_URL || '';
  if (dbUrl.startsWith('pglite://') || dbUrl === 'pglite' || dbUrl === 'memory') return true;
  if (dbUrl.startsWith('postgres://') || dbUrl.startsWith('postgresql://')) return false;

  if (process.env.DB_DIALECT === 'pglite') return true;
  return false;
}

/**
 * Resolves the storage directory for PGlite database files.
 * Defaults to `.data/openarp-pglite` in the workspace root or in-memory if specified.
 */
export function resolvePgliteDataDir(customDir?: string): string | undefined {
  if (customDir === ':memory:' || customDir === 'memory') return undefined;
  if (customDir) return customDir;

  const envUrl = process.env.DATABASE_URL;
  if (envUrl === 'memory' || envUrl === 'pglite://memory') return undefined;
  if (envUrl && envUrl.startsWith('pglite://')) {
    const target = envUrl.replace('pglite://', '');
    if (target === 'memory' || target === ':memory:') return undefined;
    return target;
  }

  if (process.env.PGLITE_DATA_DIR) {
    if (process.env.PGLITE_DATA_DIR === 'memory' || process.env.PGLITE_DATA_DIR === ':memory:') {
      return undefined;
    }
    return path.resolve(process.cwd(), process.env.PGLITE_DATA_DIR);
  }

  if (process.env.NODE_ENV === 'test') {
    return undefined; // in-memory by default in test
  }
  return path.resolve(process.cwd(), '.data/openarp-pglite');
}

/**
 * Gets or creates the shared embedded PGlite instance.
 */
export async function getOrCreatePglite(dataDir?: string): Promise<PGlite> {
  const resolvedDir = resolvePgliteDataDir(dataDir);

  if (activePglite) {
    if (activeDataDir === resolvedDir) {
      return activePglite;
    }
    await closePglite();
  }

  if (resolvedDir) {
    await fs.mkdir(resolvedDir, { recursive: true });
  }

  activePglite = new PGlite(resolvedDir);
  activeDataDir = resolvedDir;
  await activePglite.waitReady;
  return activePglite;
}

/**
 * Closes the active PGlite instance and releases storage locks.
 */
export async function closePglite(): Promise<void> {
  if (activePglite) {
    const instance = activePglite;
    activePglite = null;
    activeDataDir = undefined;
    await instance.close();
  }
}

/**
 * Finds an available TCP port starting from the specified port.
 */
export async function findAvailablePort(startPort: number = 5433): Promise<number> {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(startPort, '127.0.0.1', () => {
      const { port } = server.address() as net.AddressInfo;
      server.close(() => resolve(port));
    });
    server.on('error', () => {
      resolve(findAvailablePort(startPort + 1));
    });
  });
}

/**
 * Starts an embedded PGlite socket server compatible with PostgreSQL wire protocol.
 */
export async function startPgliteServer(options?: {
  dataDir?: string;
  port?: number;
  host?: string;
  maxConnections?: number;
}): Promise<PgliteServerHandle> {
  const resolvedDir = resolvePgliteDataDir(options?.dataDir);

  if (activePgliteServer) {
    if (activePgliteServer.dataDir === resolvedDir) {
      return activePgliteServer;
    }
    await stopPgliteServer();
  }

  const pglite = await getOrCreatePglite(resolvedDir);
  const preferredPort = options?.port ?? parseInt(process.env.PGLITE_PORT || '5433');
  const port = await findAvailablePort(preferredPort);
  const host = options?.host || '127.0.0.1';

  const server = new PGLiteSocketServer({
    db: pglite,
    host,
    port,
    maxConnections: options?.maxConnections || 20,
  });

  await server.start();
  const connectionString = `postgres://postgres:postgres@${host}:${port}/openarp`;

  activePgliteServer = {
    server,
    pglite,
    port,
    host,
    dataDir: resolvedDir,
    connectionString,
  };

  return activePgliteServer;
}

/**
 * Stops the embedded PGlite socket server and releases resources.
 */
export async function stopPgliteServer(): Promise<void> {
  if (activePgliteServer) {
    const s = activePgliteServer;
    activePgliteServer = null;
    try {
      await s.server.stop();
    } catch (_) {}
  }
  await closePglite();
}

/**
 * Creates an Agent-Native compatible DbExec adapter wrapping PGlite.
 */
export async function createPgliteDbExec(dataDir?: string): Promise<PgliteDbExec> {
  const pglite = await getOrCreatePglite(dataDir);

  return {
    async query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[]; rowCount: number }> {
      const res = await pglite.query<T>(sql, params);
      const rows = (res.rows || []) as T[];
      const rowCount = rows.length > 0 ? rows.length : (res.affectedRows ?? 0);
      return {
        rows,
        rowCount,
      };
    },
    async exec(sql: string): Promise<void> {
      await pglite.exec(sql);
    },
    async close(): Promise<void> {
      await closePglite();
    },
  };
}
