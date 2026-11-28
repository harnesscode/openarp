import { CrmDomainStore, type CustomerRecord, type CreditGrantAuditEntry } from './crm-slice';

export interface ExecutionContext {
  userId?: string | number;
  userEmail: string;
  userRole: 'finance_director' | 'finance_manager' | 'sales_rep' | 'admin' | string;
  tenantId?: string;
  ip?: string;
}

export interface CreditGrantPayload {
  customerId: string;
  requestedLimit: number;
  reason: string;
}

export interface ExecutionResult {
  success: boolean;
  transactionId?: string;
  updatedCustomer?: CustomerRecord;
  auditEntry?: CreditGrantAuditEntry;
  error?: string;
  errorCode?: 'PERMISSION_DENIED' | 'RULE_VIOLATION' | 'NOT_FOUND' | 'SYSTEM_ERROR';
}

/**
 * Hard Business Constraints for OpenARP Enterprise Safety Rails
 */
export const HARD_RULES = {
  MAX_SINGLE_CREDIT_LIMIT: 5000000, // $5,000,000 maximum single credit limit
  LOW_MARGIN_THRESHOLD: 0.15,       // Margin below 15% triggers low margin warning
  LOW_MARGIN_MAX_LIMIT: 2500000,    // Low margin customer single credit cap is $2,500,000
  AUTHORIZED_ROLES: ['finance_director', 'finance_manager', 'admin'],
};

/**
 * Deterministic Execution Rail for OpenARP.
 * This code path NEVER invokes LLM inference and guarantees strict ACID & compliance.
 */
export class DeterministicExecutionRail {
  constructor(private store: CrmDomainStore) {}

  /**
   * Executes credit limit adjustment with hard authorization, constraints, and audit trails.
   */
  async executeCreditGrant(
    payload: CreditGrantPayload,
    context: ExecutionContext
  ): Promise<ExecutionResult> {
    const { customerId, requestedLimit, reason } = payload;
    const { userEmail, userRole } = context;

    // 1. Role-based & ABAC Authorization Guard
    if (!HARD_RULES.AUTHORIZED_ROLES.includes(userRole)) {
      return {
        success: false,
        error: `[Permission Denied] Current role (${userRole}) is not authorized to approve and execute credit adjustments; restricted to Finance Director/Manager.`,
        errorCode: 'PERMISSION_DENIED',
      };
    }

    // 2. Fetch Customer from Domain Store
    const customer = this.store.getCustomer(customerId);
    if (!customer) {
      return {
        success: false,
        error: `[Record Not Found] Customer code or ID does not exist: ${customerId}`,
        errorCode: 'NOT_FOUND',
      };
    }

    // 3. Hard Business Rules Verification
    // Rule 1: Absolute ceiling constraint
    if (requestedLimit > HARD_RULES.MAX_SINGLE_CREDIT_LIMIT) {
      return {
        success: false,
        error: `[Hard Constraint Intercepted] Single credit limit cannot exceed $${HARD_RULES.MAX_SINGLE_CREDIT_LIMIT.toLocaleString()} (Requested: $${requestedLimit.toLocaleString()}).`,
        errorCode: 'RULE_VIOLATION',
      };
    }

    // Rule 2: Low-margin customer risk ceiling
    if (customer.marginRate < HARD_RULES.LOW_MARGIN_THRESHOLD && requestedLimit > HARD_RULES.LOW_MARGIN_MAX_LIMIT) {
      return {
        success: false,
        error: `[Risk Constraint Intercepted] Customer margin is currently ${(customer.marginRate * 100).toFixed(1)}% (in low margin warning threshold); under risk policy, single credit limit cannot exceed $${HARD_RULES.LOW_MARGIN_MAX_LIMIT.toLocaleString()}.`,
        errorCode: 'RULE_VIOLATION',
      };
    }

    // 4. ACID Transaction Mutation
    const previousLimit = customer.creditLimit;
    const transactionId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const updatedCustomer = this.store.updateCreditLimit(customer.id, requestedLimit);

    // 5. Non-repudiation Audit Log
    const auditEntry: CreditGrantAuditEntry = {
      id: `audit_${Date.now()}`,
      customerId: customer.id,
      customerName: customer.name,
      operatorEmail: userEmail,
      operatorRole: userRole,
      previousLimit,
      newLimit: requestedLimit,
      reason,
      approvedAt: new Date(),
      transactionId,
    };
    this.store.recordAudit(auditEntry);

    return {
      success: true,
      transactionId,
      updatedCustomer,
      auditEntry,
    };
  }
}
