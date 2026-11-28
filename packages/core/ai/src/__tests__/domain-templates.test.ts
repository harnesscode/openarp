import { describe, it, expect, vi } from 'vitest';
import {
  matchDomainTemplate,
  getDomainTemplateById,
  ALL_DOMAIN_TEMPLATES,
  generatePageSchemaForArchetype,
  generateListPageSchema,
  generateDetailPageSchema,
  generateDashboardPageSchema,
  generateKanbanPageSchema,
  generateCalendarPageSchema,
  seedAppMockData,
} from '../index';

describe('Domain Template Registry & Matcher', () => {
  it('has 5 pre-registered enterprise domains', () => {
    expect(ALL_DOMAIN_TEMPLATES.length).toBe(5);
    const ids = ALL_DOMAIN_TEMPLATES.map((t) => t.id);
    expect(ids).toContain('crm');
    expect(ids).toContain('project_management');
    expect(ids).toContain('inventory_wms');
    expect(ids).toContain('finance_invoicing');
    expect(ids).toContain('hr_attendance');
  });

  it('matches CRM template from natural language query', () => {
    const matched = matchDomainTemplate('We need a customer relationship management CRM system for our sales team to track sales leads and deals');
    expect(matched).not.toBeNull();
    expect(matched?.id).toBe('crm');
    expect(matched?.collections.length).toBeGreaterThanOrEqual(4);
  });

  it('matches Project Management template from English queries', () => {
    const matched = matchDomainTemplate('Agile software development and collaborative project management platform to track tasks and sprint milestones');
    expect(matched).not.toBeNull();
    expect(matched?.id).toBe('project_management');

    const matchedEn = matchDomainTemplate('agile task tracking and project sprint management');
    expect(matchedEn?.id).toBe('project_management');
  });

  it('matches Inventory WMS template from keywords', () => {
    const matched = matchDomainTemplate('Build a warehouse inventory management system to track material stock and inbound outbound SKU transactions');
    expect(matched?.id).toBe('inventory_wms');
  });

  it('matches Finance template', () => {
    const matched = matchDomainTemplate('Enterprise financial invoicing, employee expense reimbursement and accounting approval');
    expect(matched?.id).toBe('finance_invoicing');
  });

  it('matches HR template', () => {
    const matched = matchDomainTemplate('Company employee roster and human resources attendance leave approval system');
    expect(matched?.id).toBe('hr_attendance');
  });

  it('fetches domain template by ID', () => {
    const t = getDomainTemplateById('crm');
    expect(t?.name).toContain('CRM');
  });
});

describe('Page Archetypes Generator', () => {
  const mockFields = [
    { name: 'name', type: 'string', title: 'Name' },
    { name: 'amount', type: 'decimal', title: 'Amount' },
    { name: 'status', type: 'string', title: 'Status', enumOptions: [{ label: 'In Progress', value: 'in_progress' }] },
    { name: 'createdAt', type: 'datetime', title: 'Created At' },
  ];

  it('generates enhanced List Page schema with filter panel and table actions', () => {
    const schema: any = generateListPageSchema('Order Management', {
      collectionName: 'app_test_orders',
      fields: mockFields,
    });

    expect(schema['x-component']).toBe('Page');
    expect(schema.properties.filterPanel).toBeDefined();
    expect(schema.properties.filterPanel['x-component']).toBe('FilterBlock');
    expect(schema.properties.grid.properties.col1.properties.tableCard.properties.table).toBeDefined();
    expect(schema.properties.grid.properties.col1.properties.tableCard.properties.actionBar).toBeDefined();
  });

  it('generates Detail Page schema with description grid', () => {
    const schema: any = generateDetailPageSchema('Customer Profile', {
      collectionName: 'app_test_customers',
      fields: mockFields,
      relatedCollections: [{ name: 'app_test_contacts', title: 'Contacts' }],
    });

    expect(schema['x-component']).toBe('Page');
    expect(schema.properties.grid.properties.colHeader).toBeDefined();
    expect(schema.properties.grid.properties.colTabs).toBeDefined();
  });

  it('generates Dashboard Page schema with dynamic KPIs and charts based on fields', () => {
    const schema: any = generateDashboardPageSchema('Sales Cockpit Dashboard', {
      collectionName: 'app_test_deals',
      fields: mockFields,
    });

    expect(schema['x-component']).toBe('Page');
    expect(schema.properties.gridTop.properties.statCard1).toBeDefined();
    // Dynamic KPI recognizes amount field
    const stat1Props = schema.properties.gridTop.properties.statCard1.properties.stat1['x-component-props'];
    expect(stat1Props.field).toBe('amount');
    expect(stat1Props.aggregation).toBe('sum');
    expect(schema.properties.gridMid.properties.colChart1.properties.trendChartCard).toBeDefined();
  });

  it('generates Kanban Page schema', () => {
    const schema: any = generateKanbanPageSchema('Agile Task Kanban', {
      collectionName: 'app_test_tasks',
      fields: mockFields,
    });

    expect(schema['x-component']).toBe('Page');
    const kanbanProps = schema.properties.grid.properties.col1.properties.kanbanCard.properties.kanban['x-component-props'];
    expect(kanbanProps['x-component']).toBeUndefined();
    expect(kanbanProps.groupBy).toBe('status');
  });

  it('generates Calendar Page schema', () => {
    const schema: any = generateCalendarPageSchema('Schedule Calendar', {
      collectionName: 'app_test_schedules',
      fields: mockFields,
    });

    expect(schema['x-component']).toBe('Page');
    const calProps = schema.properties.grid.properties.col1.properties.calCard.properties.calendar['x-component-props'];
    expect(calProps.dateField).toBe('createdAt');
  });

  it('dispatches appropriate archetypes via generatePageSchemaForArchetype', () => {
    const dash = generatePageSchemaForArchetype('Project Overview Dashboard', { fields: mockFields });
    expect(dash.properties.gridTop).toBeDefined();

    const kanban = generatePageSchemaForArchetype('Sales Deal Kanban Board', { fields: mockFields });
    expect(kanban.properties.grid.properties.col1.properties.kanbanCard).toBeDefined();

    const list = generatePageSchemaForArchetype('User Management Directory', { fields: mockFields });
    expect(list.properties.filterPanel).toBeDefined();
  });
});

describe('Intelligent Mock Data Seeding', () => {
  it('seeds records into collections maintaining foreign keys', async () => {
    const createdRecords: Record<string, any[]> = {
      app_crm_customers: [],
      app_crm_deals: [],
    };

    const mockDb = {
      getRepository: vi.fn((colName: string) => {
        if (!createdRecords[colName]) createdRecords[colName] = [];
        return {
          count: vi.fn(async () => createdRecords[colName].length),
          find: vi.fn(async () => createdRecords[colName]),
          create: vi.fn(async ({ values }) => {
            const id = createdRecords[colName].length + 1;
            const item = { id, ...values };
            createdRecords[colName].push(item);
            return item;
          }),
        };
      }),
    };

    const crmTemplate = getDomainTemplateById('crm')!;
    const collectionsToSeed = [
      {
        name: 'app_crm_customers',
        fields: crmTemplate.collections.find((c) => c.name === 'customers')?.fields,
      },
      {
        name: 'app_crm_deals',
        fields: crmTemplate.collections.find((c) => c.name === 'deals')?.fields,
      },
    ];

    const results = await seedAppMockData(mockDb, collectionsToSeed, crmTemplate);
    expect(results.length).toBe(2);
    expect(createdRecords['app_crm_customers'].length).toBeGreaterThan(0);
    expect(createdRecords['app_crm_deals'].length).toBeGreaterThan(0);

    // Verify deals customer_id points to existing customer ID
    const customerIds = createdRecords['app_crm_customers'].map((c) => c.id);
    const dealsWithCustomer = createdRecords['app_crm_deals'].filter((d) => d.customer_id != null);
    for (const deal of dealsWithCustomer) {
      expect(customerIds).toContain(deal.customer_id);
    }
  });
});
