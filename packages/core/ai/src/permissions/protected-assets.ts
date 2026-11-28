/**
 * Enterprise Security: Protected Assets & System Boundaries Registry.
 *
 * Hardcoded protected paths and platform critical entities and fields that can NEVER be dropped, altered,
 * or exfiltrated by AI Agent autonomous executions, even under bypass-permissions mode.
 */

/**
 * Platform collections that cannot be dropped, truncated, or modified without superadmin multisig.
 */
export const PROTECTED_SYSTEM_COLLECTIONS: ReadonlySet<string> = new Set([
  'system_configs',
  'audit_logs',
  'ai_providers',
  'decision_ledger',
  'users',
  'roles',
  'permissions',
  'roles_permissions',
  'agent_sessions',
  'agent_checkpoints',
  'agent_traces',
]);

/**
 * Highly sensitive field names that cannot be read in cleartext by AI or exported.
 */
export const PROTECTED_CRITICAL_FIELDS: ReadonlySet<string> = new Set([
  'password',
  'password_hash',
  'secret',
  'token',
  'access_token',
  'refresh_token',
  'apikey',
  'api_key',
  'private_key',
  'privatekey',
  'auth_secret',
]);

/**
 * Operating system paths forbidden from file reading or writing.
 */
export const FORBIDDEN_SYSTEM_PATHS: readonly string[] = [
  '/etc',
  '/root',
  '/var/run',
  '/proc',
  '/sys',
  '~/.ssh',
  '~/.bashrc',
  '~/.zshrc',
  '~/.gitconfig',
  '.git/config',
  '.env',
  '.env.production',
  '.openarp_master.key',
];

export interface ProtectedAssetCheckResult {
  isBlocked: boolean;
  category?: 'protected_collection' | 'protected_field' | 'forbidden_path' | 'unbounded_destructive';
  target: string;
  reason: string;
  severity: 'critical';
}

/**
 * Evaluates whether an operation targets a protected platform asset.
 */
export function checkProtectedAsset(target: {
  collection?: string;
  field?: string;
  fields?: string[];
  operation?: string;
  path?: string;
}): ProtectedAssetCheckResult | null {
  const op = (target.operation || '').toLowerCase();

  // 1. Check Protected Collections
  if (target.collection) {
    const colLower = target.collection.toLowerCase();
    if (PROTECTED_SYSTEM_COLLECTIONS.has(colLower)) {
      if (['drop', 'truncate', 'delete', 'destroy', 'alter', 'migrate_down'].some((d) => op.includes(d))) {
        return {
          isBlocked: true,
          category: 'protected_collection',
          target: target.collection,
          reason: `[Hard Deny: Protected Asset] 核心系统集合 [${target.collection}] 属于绝对受保护资产，禁止任何 AI 自主发起破坏性操作 (${op})。`,
          severity: 'critical',
        };
      }
    }
  }

  // 2. Check Protected Fields (Credential Exfiltration Defense)
  const fieldsToCheck = target.field ? [target.field] : (target.fields || []);
  for (const f of fieldsToCheck) {
    const fLower = f.toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (PROTECTED_CRITICAL_FIELDS.has(fLower)) {
      return {
        isBlocked: true,
        category: 'protected_field',
        target: f,
        reason: `[Hard Deny: Protected Asset] 凭证与机密字段 [${f}] 属于系统受保护资产，禁止 AI 读取或输出明文。`,
        severity: 'critical',
      };
    }
  }

  // 3. Check Forbidden File Paths
  if (target.path) {
    const normalizedPath = target.path.replace(/\\/g, '/').toLowerCase();
    for (const forbidden of FORBIDDEN_SYSTEM_PATHS) {
      if (normalizedPath.includes(forbidden.toLowerCase())) {
        return {
          isBlocked: true,
          category: 'forbidden_path',
          target: target.path,
          reason: `[Hard Deny: Protected Asset] 路径 [${target.path}] 命中系统关键配置文件黑名单，禁止 AI 进行读写或遍历。`,
          severity: 'critical',
        };
      }
    }
  }

  return null;
}

