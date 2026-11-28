import { CrmDomainStore, CRM_ACTION_CONTRACTS, type CustomerRecord } from './crm-slice';
import { DeterministicExecutionRail, type ExecutionContext, type ExecutionResult } from './deterministic-rail';

export interface GenerativeUIComponentDSL {
  type: string;
  props: Record<string, any>;
  children?: GenerativeUIComponentDSL[];
}

/**
 * Creates Generative UI OperationConfirmCard DSL for Human-In-The-Loop approval.
 */
export function createApprovalCardDSL(params: {
  approvalId: string;
  tool: string;
  input: {
    customerId: string;
    requestedLimit: number;
    reason: string;
  };
  customer?: CustomerRecord;
}): GenerativeUIComponentDSL {
  const { approvalId, input, customer } = params;
  const currentLimit = customer ? customer.creditLimit : 0;
  const marginStr = customer ? `${(customer.marginRate * 100).toFixed(1)}%` : 'Unknown';
  const isMarginWarning = customer ? customer.marginRate < 0.15 : false;

  return {
    type: 'OperationConfirmCard',
    props: {
      title: 'Customer Credit Limit Adjustment Approval Confirmation',
      urgency: 'high',
      status: 'pending_approval',
      action: 'grant_credit',
      summary: `Application to adjust credit limit for customer "${customer?.name || input.customerId}" to $${input.requestedLimit.toLocaleString()}`,
      diff: [
        { label: 'Customer Code', value: customer?.code || input.customerId },
        { label: 'Current Credit Limit', value: `$${currentLimit.toLocaleString()}` },
        { label: 'Proposed Credit Limit', value: `$${input.requestedLimit.toLocaleString()}`, highlight: true },
        {
          label: 'Margin Health',
          value: `${marginStr} ${isMarginWarning ? '(Low Margin Warning)' : '(Healthy)'}`,
          status: isMarginWarning ? 'warning' : 'ok',
        },
        { label: 'Application Reason', value: input.reason || 'Routine business credit requirement' },
      ],
      approvalPayload: {
        approvalId,
        customerId: input.customerId,
        requestedLimit: input.requestedLimit,
        reason: input.reason,
      },
    },
  };
}

/**
 * Creates Generative UI ActionSuccessCard DSL after Deterministic Rail commits ACID transaction.
 */
export function createSuccessCardDSL(result: ExecutionResult): GenerativeUIComponentDSL {
  return {
    type: 'ActionSuccessCard',
    props: {
      title: 'Credit Adjustment Transaction Safely Committed',
      status: 'completed',
      transactionId: result.transactionId,
      customerName: result.updatedCustomer?.name,
      newCreditLimit: `$${result.updatedCustomer?.creditLimit.toLocaleString()}`,
      auditLogId: result.auditEntry?.id,
      timestamp: result.auditEntry?.approvedAt?.toISOString() || new Date().toISOString(),
      followUpSuggestion: 'Credit limit has taken effect immediately and synced to the financial AR system. It is recommended to dispatch a formal credit approval notice to the account manager.',
    },
  };
}

/**
 * Generates Narrow Host Tools for Pi Harness adhering to the Narrow Host Tools principle.
 */
export function createCrmNarrowTools(
  store: CrmDomainStore,
  deterministicRail: DeterministicExecutionRail
) {
  return {
    analyze_customer_margin: {
      description: CRM_ACTION_CONTRACTS.analyze_customer_margin.description,
      parameters: {
        type: 'object',
        properties: {
          customerId: { type: 'string', description: 'Customer unique code or name, e.g. CUST_001 or Hongda Technology' },
          customerName: { type: 'string', description: 'Customer full name' },
        },
      },
      execute: async (args: { customerId?: string; customerName?: string }) => {
        const query = args.customerId || args.customerName || 'Hongda Technology';
        const customer = store.getCustomer(query);
        if (!customer) {
          return {
            found: false,
            message: `No matching customer record found: ${query}`,
          };
        }

        const isWarning = customer.marginRate < 0.15;
        return {
          found: true,
          customer: {
            id: customer.id,
            name: customer.name,
            code: customer.code,
            creditLimit: customer.creditLimit,
            rating: customer.rating,
          },
          financialMetrics: {
            marginRate: `${(customer.marginRate * 100).toFixed(1)}%`,
            rating: customer.rating,
            marginStatus: isWarning ? 'warning_low_margin' : 'healthy',
            warning: isWarning ? '[Risk Warning] Customer current margin is below the 15% baseline; credit limit increase requires CFO special review.' : 'Financial status healthy',
          },
          suggestedAction: isWarning
            ? 'Recommend capping single adjustment within $2,000,000 and closely monitoring payment cycles.'
            : 'Standard credit limit can be granted according to credit rating.',
        };
      },
    },

    grant_credit: {
      description: CRM_ACTION_CONTRACTS.grant_credit.description,
      parameters: {
        type: 'object',
        properties: {
          customerId: { type: 'string', description: 'Target customer ID, e.g. CUST_001' },
          requestedLimit: { type: 'number', description: 'Proposed new credit limit amount (USD)' },
          reason: { type: 'string', description: 'Business justification for adjustment' },
        },
        required: ['customerId', 'requestedLimit', 'reason'],
      },
      // In Pi Harness, calling a mutation tool under allow-reads will trigger approval-request before execution
      execute: async (args: { customerId: string; requestedLimit: number; reason: string }, context?: any) => {
        // If reached directly (e.g. approved execution), call the deterministic rail
        const execContext: ExecutionContext = {
          userEmail: context?.userEmail || 'architect@openarp.io',
          userRole: context?.userRole || 'finance_director',
          tenantId: context?.tenantId || 'default',
        };

        const result = await deterministicRail.executeCreditGrant(args, execContext);
        if (!result.success) {
          return {
            isError: true,
            error: result.error,
            errorCode: result.errorCode,
          };
        }

        return {
          success: true,
          transactionId: result.transactionId,
          updatedCustomer: result.updatedCustomer,
          cardDSL: createSuccessCardDSL(result),
        };
      },
    },
  };
}
