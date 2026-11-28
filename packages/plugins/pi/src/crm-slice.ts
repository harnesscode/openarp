import { z } from 'zod';

export interface CustomerRecord {
  id: string;
  name: string;
  code: string;
  creditLimit: number;
  marginRate: number; // e.g. 0.142 for 14.2%
  rating: 'AAA' | 'AA' | 'A' | 'B' | 'C';
  status: 'active' | 'suspended';
  updatedAt: Date;
}

export interface CreditGrantAuditEntry {
  id: string;
  customerId: string;
  customerName: string;
  operatorEmail: string;
  operatorRole: string;
  previousLimit: number;
  newLimit: number;
  reason: string;
  approvedAt: Date;
  transactionId: string;
}

/**
 * In-memory Mock CRM Domain Store for Vertical Slice.
 * In production this maps to PostgreSQL 'customers' and 'audit_logs' tables.
 */
export class CrmDomainStore {
  private customers: Map<string, CustomerRecord> = new Map();
  private auditLogs: CreditGrantAuditEntry[] = [];

  constructor() {
    this.seed();
  }

  private seed() {
    this.customers.set('CUST_001', {
      id: 'CUST_001',
      name: 'Hongda Technology',
      code: 'HD-TECH-88',
      creditLimit: 500000,
      marginRate: 0.142, // 14.2% (Low margin warning)
      rating: 'A',
      status: 'active',
      updatedAt: new Date(),
    });

    this.customers.set('CUST_002', {
      id: 'CUST_002',
      name: 'Blue Ocean Industrial',
      code: 'LH-IND-02',
      creditLimit: 1200000,
      marginRate: 0.285, // 28.5% (Healthy)
      rating: 'AA',
      status: 'active',
      updatedAt: new Date(),
    });
  }

  getCustomer(idOrName: string): CustomerRecord | undefined {
    if (this.customers.has(idOrName)) {
      return this.customers.get(idOrName);
    }
    for (const c of this.customers.values()) {
      if (c.name.includes(idOrName) || c.code === idOrName) {
        return c;
      }
    }
    return undefined;
  }

  updateCreditLimit(id: string, newLimit: number): CustomerRecord {
    const cust = this.customers.get(id);
    if (!cust) throw new Error(`Customer ${id} not found.`);
    cust.creditLimit = newLimit;
    cust.updatedAt = new Date();
    this.customers.set(id, cust);
    return cust;
  }

  recordAudit(entry: CreditGrantAuditEntry): void {
    this.auditLogs.push(entry);
  }

  getAuditLogs(): CreditGrantAuditEntry[] {
    return [...this.auditLogs];
  }
}

/**
 * Action Contract definitions for CRM Slice.
 */
export const CRM_ACTION_CONTRACTS = {
  analyze_customer_margin: {
    actionName: 'analyze_customer_margin',
    description: 'Query customer financial margin metrics, historical trends, and risk warnings (read-only safe operation)',
    isMutation: false,
    parametersSchema: z.object({
      customerId: z.string().optional().describe('Customer ID or unique code'),
      customerName: z.string().optional().describe('Customer name, e.g. Hongda Technology'),
    }),
  },
  grant_credit: {
    actionName: 'grant_credit',
    description: 'Adjust and grant new credit limit to customer. Notice: Enterprise financial risk write operation, requires human approval!',
    isMutation: true,
    requiresApproval: true,
    parametersSchema: z.object({
      customerId: z.string().describe('Customer unique identifier, e.g. CUST_001'),
      requestedLimit: z.number().positive().describe('Requested new credit limit amount (USD)'),
      reason: z.string().describe('Business rationale and justification for credit limit adjustment'),
    }),
  },
};
