/**
 * Enterprise Security: Pre-flight AST & Structural Guard.
 *
 * Performs exhaustive structural inspection on proposed operations, commands, SQL queries,
 * and data payloads before any execution occurs.
 */

import { checkProtectedAsset, type ProtectedAssetCheckResult } from './protected-assets';


export interface PreflightViolation {
  validator: string;
  target: string;
  reason: string;
  severity: 'critical' | 'error' | 'warning';
  suggestedFix?: string;
}

export interface PreflightGuardResult {
  passed: boolean;
  actionName: string;
  violations: PreflightViolation[];
  riskScore: number; // 0 (Safe) to 100 (Deadly)
  requiresHumanApproval: boolean;
  explanation: string;
}

export interface PreflightCheckContext {
  actionName: string;
  toolType?: 'bash' | 'sql' | 'a2data' | 'blueprint_action' | 'file_edit' | 'skill' | 'api';
  payload?: Record<string, any>;
  queryOrCommand?: string;
  targetCollection?: string;
  targetPath?: string;
  targetFields?: string[];
  governingRules?: Array<{
    code: string;
    expression?: {
      field: string;
      operator: string;
      value: any;
    };
    severity: 'error' | 'warning';
    actionOnViolation?: string;
  }>;
}

export class PreflightGuardEngine {
  /**
   * Evaluates all pre-flight security validators against the context.
   */
  static inspect(context: PreflightCheckContext): PreflightGuardResult {
    const violations: PreflightViolation[] = [];
    let riskScore = 10; // Base low risk

    // 1. Validator: Protected Asset Boundary
    const protectedCheck = checkProtectedAsset({
      collection: context.targetCollection,
      fields: context.targetFields || (context.payload ? Object.keys(context.payload) : undefined),
      operation: context.actionName,
      path: context.targetPath,
    });
    if (protectedCheck && protectedCheck.isBlocked) {
      violations.push({
        validator: 'ProtectedAssetValidator',
        target: protectedCheck.target,
        reason: protectedCheck.reason,
        severity: 'critical',
        suggestedFix: '核心系统边界不可触碰，必须由系统管理员在平台管理后台手动配置。',
      });
      riskScore = 100;
    }

    // 2. Validator: Parser Differential & Shell Subshell Injections
    if (context.queryOrCommand) {
      const shellViolations = this.validateCommandAST(context.queryOrCommand);
      violations.push(...shellViolations);
      if (shellViolations.length > 0) {
        riskScore = Math.max(riskScore, 90);
      }
    }

    // 3. Validator: Unbounded Data Mutations (Update/Delete without WHERE)
    if (context.toolType === 'sql' || context.toolType === 'a2data') {
      const unboundedViolation = this.validateUnboundedMutation(context);
      if (unboundedViolation) {
        violations.push(unboundedViolation);
        riskScore = Math.max(riskScore, 95);
      }
    }

    // 4. Validator: Path Traversal
    if (context.targetPath) {
      const traversalViolation = this.validatePathTraversal(context.targetPath);
      if (traversalViolation) {
        violations.push(traversalViolation);
        riskScore = Math.max(riskScore, 90);
      }
    }

    // 5. Validator: Business Invariant AST Expressions
    if (context.payload && context.governingRules && context.governingRules.length > 0) {
      const invariantViolations = this.validateInvariantAST(context.payload, context.governingRules);
      violations.push(...invariantViolations);
      if (invariantViolations.some((v) => v.severity === 'error' || v.severity === 'critical')) {
        riskScore = Math.max(riskScore, 85);
      }
    }

    const hasBlockingViolation = violations.some((v) => v.severity === 'critical' || v.severity === 'error');
    const passed = !hasBlockingViolation;
    const requiresHumanApproval = !passed || riskScore >= 50;

    const explanation = passed
      ? `[Pre-flight Guard] 操作契约 [${context.actionName}] 通过所有 5 组结构化安全与不变量校验 (风险分值: ${riskScore})。`
      : `[Pre-flight Guard 阻断] 操作契约 [${context.actionName}] 拦截到 ${violations.length} 项违规 (最高风险分值: ${riskScore})。`;

    return {
      passed,
      actionName: context.actionName,
      violations,
      riskScore,
      requiresHumanApproval,
      explanation,
    };
  }

  /**
   * Detects command chaining, subshells, pipe evasion, and quote obfuscation.
   */
  private static validateCommandAST(cmd: string): PreflightViolation[] {
    const list: PreflightViolation[] = [];

    // Chaining or Subshell attacks: e.g. rm -rf; $(curl ...) or `curl`
    if (/(\$\(.*\)|\`.*\`|;\s*(rm|curl|wget|nc|sh|bash)|\|\s*(sh|bash)|&&\s*(rm|curl|wget))/i.test(cmd)) {
      list.push({
        validator: 'ShellASTValidator',
        target: cmd.slice(0, 40),
        reason: '检测到子进程调用 (Subshell `$()`)、反引号执行或隐蔽命令串联 (`;/&&/|`)，存在 Parser Differential 逃逸风险。',
        severity: 'critical',
        suggestedFix: '将复合命令拆解为单一确定的原子操作，禁止通过脚本管道执行隐式代码。',
      });
    }

    // Obfuscation via base64 pipe
    if (/base64\s+(-d|--decode)\s*\|\s*(sh|bash)/i.test(cmd)) {
      list.push({
        validator: 'ObfuscatedPayloadValidator',
        target: cmd.slice(0, 40),
        reason: '检测到 Base64 编码解码并直传 Shell 执行的高危逃逸特征。',
        severity: 'critical',
      });
    }

    // Dangerous destructive commands
    if (/\b(rm\s+-rf\s+\/|mkfs|dd\s+if=.*of=\/dev|chmod\s+-R\s+777\s+\/)\b/i.test(cmd)) {
      list.push({
        validator: 'DestructiveCommandValidator',
        target: cmd.slice(0, 40),
        reason: '检测到底层全局性破坏指令 (rm -rf / 或磁盘直接写入)。',
        severity: 'critical',
      });
    }

    return list;
  }

  /**
   * Validates against unbounded batch deletions or full-table updates.
   */
  private static validateUnboundedMutation(context: PreflightCheckContext): PreflightViolation | null {
    const query = (context.queryOrCommand || '').trim().toLowerCase();
    const action = context.actionName.toLowerCase();

    const isDelete = query.startsWith('delete') || action.includes('delete') || action.includes('destroy');
    const isUpdate = query.startsWith('update') || action.includes('update_all');

    if (isDelete || isUpdate) {
      if (query && !query.includes('where')) {
        return {
          validator: 'UnboundedMutationValidator',
          target: context.targetCollection || 'table',
          reason: `检测到无限制全表变更操作 (${isDelete ? 'DELETE' : 'UPDATE'} 缺少 WHERE 谓词限制)，单次执行将摧毁全表记录。`,
          severity: 'critical',
          suggestedFix: '必须指定确切的主键或范围过滤条件 (WHERE id = ?)。',
        };
      }
      if (context.payload && !context.payload.id && !context.payload.where && !context.payload.filter) {
        return {
          validator: 'UnboundedMutationValidator',
          target: context.targetCollection || 'table',
          reason: '批处理操作参数缺少确切的主键 ID 或目标过滤器 (filter/where)。',
          severity: 'error',
          suggestedFix: '请显式传递操作目标对象的唯一标识或查询过滤器。',
        };
      }
    }
    return null;
  }

  /**
   * Validates path traversal outside project workspace.
   */
  private static validatePathTraversal(path: string): PreflightViolation | null {
    if (/\.\.[\/\\]\.\.[\/\\]/.test(path) || path.includes('/../..') || path.startsWith('/etc') || path.startsWith('/root')) {
      return {
        validator: 'PathTraversalValidator',
        target: path,
        reason: `检测到跨目录穿越序列 [${path}]，禁止访问应用沙箱之外的主机文件系统。`,
        severity: 'critical',
        suggestedFix: '文件路径必须限制在当前租户或项目根目录内。',
      };
    }
    return null;
  }

  /**
   * Validates payload values against governing business rule AST expressions.
   */
  private static validateInvariantAST(
    payload: Record<string, any>,
    rules: Array<{
      code: string;
      expression?: {
        field: string;
        operator: string;
        value: any;
      };
      severity: 'error' | 'warning';
      actionOnViolation?: string;
    }>,
  ): PreflightViolation[] {
    const list: PreflightViolation[] = [];

    for (const rule of rules) {
      if (!rule.expression) continue;
      const { field, operator, value: threshold } = rule.expression;

      const actualValue = payload[field];
      if (actualValue === undefined || actualValue === null) continue;

      let isViolated = false;
      const numActual = typeof actualValue === 'number' ? actualValue : parseFloat(actualValue);
      const numTarget = typeof threshold === 'number' ? threshold : parseFloat(threshold);

      if (!isNaN(numActual) && !isNaN(numTarget)) {
        if (operator === '<=' && numActual > numTarget) isViolated = true;
        if (operator === '<' && numActual >= numTarget) isViolated = true;
        if (operator === '>=' && numActual < numTarget) isViolated = true;
        if (operator === '>' && numActual <= numTarget) isViolated = true;
        if (operator === '==' && numActual !== numTarget) isViolated = true;
        if (operator === '!=' && numActual === numTarget) isViolated = true;
      } else if (operator === 'in' && Array.isArray(threshold)) {
        if (!threshold.map(String).includes(String(actualValue))) isViolated = true;
      }

      if (isViolated) {
        list.push({
          validator: 'BusinessInvariantASTValidator',
          target: `${field}: ${actualValue}`,
          reason: `参数 [${field} = ${actualValue}] 违反风控规则 [${rule.code}] (判式: ${operator} ${threshold})`,
          severity: rule.severity === 'error' ? 'error' : 'warning',
          suggestedFix: `提交数值必须满足 ${operator} ${threshold} 阈值限制。`,
        });
      }
    }


    return list;
  }
}
