/**
 * Enterprise Security: Tiered Permission Pipeline.
 *
 * Implements the 5-tier evaluation hierarchy:
 * 1. Global & Hardcoded Deny Rules (Protected Assets - Non-bypassable)
 * 2. Enterprise Policy Deny Rules
 * 3. Permission Mode Logic (default, acceptSafe, autoClassifier, dontAsk, bypassPermissions)
 * 4. Granular Allowlist Matching
 * 5. Interactive Human-in-the-Loop Escrow
 */

import { PreflightGuardEngine, type PreflightGuardResult, type PreflightCheckContext } from './preflight-guard';
import { DecoupledRiskClassifier, type OperationRiskAssessment } from './risk-classifier';
import { checkProtectedAsset } from './protected-assets';

export type PermissionMode =
  | 'default'          // Conservative: ask user on any unapproved write/high-risk
  | 'acceptSafe'       // Auto-accept readonly and scoped low-risk edits
  | 'autoClassifier'   // Dual-brain classifier evaluates risk and decides auto-approval
  | 'dontAsk'          // Auto-deny anything requiring interactive prompt
  | 'bypassPermissions'; // Bypass mode: auto-approve everything EXCEPT Protected Assets

export interface PipelineEvaluationResult {
  allowed: boolean;
  decision: 'allow' | 'deny' | 'ask';
  mode: PermissionMode;
  preflightResult: PreflightGuardResult;
  riskAssessment: OperationRiskAssessment;
  rationale: string;
  matchedRule?: string;
  auditSignature: string;
}

export class EnterprisePermissionPipeline {
  private mode: PermissionMode = 'default';
  private allowRules: Set<string> = new Set();
  private denyRules: Set<string> = new Set();


  constructor(options?: {
    mode?: PermissionMode;
    allowRules?: string[];
    denyRules?: string[];
  }) {
    if (options?.mode) this.mode = options.mode;
    if (options?.allowRules) {
      for (const r of options.allowRules) this.allowRules.add(r.toLowerCase());
    }
    if (options?.denyRules) {
      for (const r of options.denyRules) this.denyRules.add(r.toLowerCase());
    }
  }

  setMode(mode: PermissionMode) {
    this.mode = mode;
  }

  getMode(): PermissionMode {
    return this.mode;
  }

  addAllowRule(rulePattern: string) {
    this.allowRules.add(rulePattern.toLowerCase());
  }

  getAllowRules(): string[] {
    return Array.from(this.allowRules);
  }

  addDenyRule(rulePattern: string) {
    this.denyRules.add(rulePattern.toLowerCase());
  }

  getDenyRules(): string[] {
    return Array.from(this.denyRules);
  }


  /**
   * Main evaluation pipeline running all 5 tiers in order of precedence.
   */
  evaluate(context: PreflightCheckContext): PipelineEvaluationResult {
    const timestamp = Date.now();
    const actionKey = context.actionName.toLowerCase();

    // ── Tier 1: Hardcoded Protected Asset Defense (Absolute Non-Bypassable) ──
    const protectedCheck = checkProtectedAsset({
      collection: context.targetCollection,
      fields: context.targetFields || (context.payload ? Object.keys(context.payload) : undefined),
      operation: context.actionName,
      path: context.targetPath,
    });

    if (protectedCheck && protectedCheck.isBlocked) {
      const preflight = PreflightGuardEngine.inspect(context);
      return {
        allowed: false,
        decision: 'deny',
        mode: this.mode,
        preflightResult: preflight,
        riskAssessment: {
          autoApprovable: false,
          riskTier: 'critical',
          blastRadius: 'system_wide',
          isIrreversible: true,
          score: 100,
          rationale: protectedCheck.reason,
          suggestedAction: 'hard_deny',
        },
        rationale: `[Tier 1 Hard Deny] 触发系统绝对保护边界防御，即使在 ${this.mode} 模式下也坚决阻断。`,
        auditSignature: `audit-${timestamp}-hard-deny-${actionKey}`,
      };
    }

    // Run structural preflight guard
    const preflight = PreflightGuardEngine.inspect(context);
    if (!preflight.passed) {
      return {
        allowed: false,
        decision: 'deny',
        mode: this.mode,
        preflightResult: preflight,
        riskAssessment: {
          autoApprovable: false,
          riskTier: 'critical',
          blastRadius: 'scoped_entity',
          isIrreversible: true,
          score: preflight.riskScore,
          rationale: preflight.explanation,
          suggestedAction: 'hard_deny',
        },
        rationale: `[Tier 1 Preflight Deny] ${preflight.violations.map((v) => v.reason).join('; ')}`,
        auditSignature: `audit-${timestamp}-preflight-deny-${actionKey}`,
      };
    }

function matchRulePattern(pattern: string, key: string): boolean {
  if (pattern === key) return true;
  if (pattern === '*') return true;
  if (pattern.includes('*')) {
    const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp(`^${escaped}$`, 'i').test(key);
  }
  return false;
}

    // ── Tier 2: Explicit Enterprise Deny Rules ──
    const matchedDeny = Array.from(this.denyRules).find((r) =>
      matchRulePattern(r, actionKey) ||
      matchRulePattern(r, `${context.targetCollection}:${actionKey}`)
    );
    if (matchedDeny) {
      return {
        allowed: false,
        decision: 'deny',
        mode: this.mode,
        preflightResult: preflight,
        riskAssessment: {
          autoApprovable: false,
          riskTier: 'high',
          blastRadius: 'scoped_entity',
          isIrreversible: true,
          score: 90,
          rationale: '命中了租户或企业策略明确声明的 Deny 规则。',
          suggestedAction: 'hard_deny',
        },
        matchedRule: matchedDeny,
        rationale: `[Tier 2 Enterprise Deny] 动作 [${context.actionName}] 命中了组织显式黑名单策略 (企业 Deny 策略命中)。`,
        auditSignature: `audit-${timestamp}-policy-deny-${actionKey}`,
      };
    }

    // ── Tier 3: Mode & Decoupled Classifier Evaluation ──
    const risk = DecoupledRiskClassifier.classify({
      actionName: context.actionName,
      targetEntity: context.targetCollection,
      payload: context.payload,
    });

    // Sub-mode: bypassPermissions (Bypass Mode)
    if (this.mode === 'bypassPermissions') {
      return {
        allowed: true,
        decision: 'allow',
        mode: this.mode,
        preflightResult: preflight,
        riskAssessment: risk,
        rationale: `[Tier 3 Bypass Mode] 处于开发调试放行模式，且未侵犯底层核心受保护资产，准予执行。`,
        auditSignature: `audit-${timestamp}-bypass-allow-${actionKey}`,
      };
    }

    // Sub-mode: acceptSafe
    if (this.mode === 'acceptSafe' && risk.riskTier === 'low') {
      return {
        allowed: true,
        decision: 'allow',
        mode: this.mode,
        preflightResult: preflight,
        riskAssessment: risk,
        rationale: `[Tier 3 AcceptSafe Mode] 检测为只读安全操作，自动免确认放行。`,
        auditSignature: `audit-${timestamp}-acceptsafe-allow-${actionKey}`,
      };
    }

    // Sub-mode: autoClassifier (Dual-Brain Risk Classifier)
    if (this.mode === 'autoClassifier') {

      if (risk.autoApprovable && preflight.riskScore < 50) {
        return {
          allowed: true,
          decision: 'allow',
          mode: this.mode,
          preflightResult: preflight,
          riskAssessment: risk,
          rationale: `[Tier 3 AutoClassifier] 独立判别分类器评定为低/中风险受控操作 (${risk.rationale})，自动批准执行。`,
          auditSignature: `audit-${timestamp}-autoclassifier-allow-${actionKey}`,
        };
      }
    }

    // ── Tier 4: Granular Allowlists ──
    const matchedAllow = Array.from(this.allowRules).find((r) =>
      matchRulePattern(r, actionKey) ||
      matchRulePattern(r, `${context.targetCollection}:${actionKey}`)
    );
    if (matchedAllow) {
      return {
        allowed: true,
        decision: 'allow',
        mode: this.mode,
        preflightResult: preflight,
        riskAssessment: risk,
        matchedRule: matchedAllow,
        rationale: `[Tier 4 Allowlist] 动作 [${context.actionName}] 命中了项目白名单规则。`,
        auditSignature: `audit-${timestamp}-allowlist-allow-${actionKey}`,
      };
    }

    // Sub-mode: dontAsk (Auto-Deny)
    if (this.mode === 'dontAsk') {
      return {
        allowed: false,
        decision: 'deny',
        mode: this.mode,
        preflightResult: preflight,
        riskAssessment: risk,
        rationale: `[Tier 3 dontAsk Mode] 动作不在白名单中，且当前设置 dontAsk 模式已启用，自动阻断。`,
        auditSignature: `audit-${timestamp}-dontask-deny-${actionKey}`,
      };
    }


    // ── Tier 5: Human-in-the-Loop Interactive Escrow ──
    return {
      allowed: false,
      decision: 'ask',
      mode: this.mode,
      preflightResult: preflight,
      riskAssessment: risk,
      rationale: `[Tier 5 Interactive Ask] 动作 [${context.actionName}] 涉及关键流转变更 (${risk.rationale})，挂起并等待人工授权确认。`,
      auditSignature: `audit-${timestamp}-ask-prompt-${actionKey}`,
    };
  }
}
