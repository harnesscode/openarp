import { describe, it, expect, vi } from 'vitest';
import {
  computeBlueprintDiff,
  IncrementalCompiler,
} from '../index';

describe('Blueprint Diff & Incremental Compiler (ARP 3.2)', () => {
  const oldBlueprint = {
    collections: [
      {
        name: 'orders',
        title: 'Orders',
        fields: [
          { name: 'order_no', type: 'string', title: 'Order No.' },
          { name: 'amount', type: 'decimal', title: 'Amount' },
        ],
      },
    ],
    menus: [{ title: 'Order Management', type: 'page', collection: 'orders' }],
    workflows: [{ title: 'Order Payment Success Notification', trigger: { type: 'record_created' } }],
  };

  const newBlueprint = {
    collections: [
      {
        name: 'orders',
        title: 'Orders',
        fields: [
          { name: 'order_no', type: 'string', title: 'Order No.' },
          { name: 'amount', type: 'decimal', title: 'Amount' },
          { name: 'priority', type: 'string', title: 'Priority' }, // Added field!
        ],
      },
      {
        name: 'deliveries', // Added collection!
        title: 'Deliveries',
        fields: [{ name: 'tracking_no', type: 'string', title: 'Tracking No.' }],
      },
    ],
    menus: [
      { title: 'Order Management', type: 'page', collection: 'orders' },
      { title: 'Delivery Records', type: 'page', collection: 'deliveries' }, // Added page!
    ],
    workflows: [{ title: 'Order Payment Success Notification', trigger: { type: 'record_created' } }],
  };

  it('detects added collections, modified fields, and added pages', () => {
    const diff = computeBlueprintDiff(oldBlueprint, newBlueprint);
    expect(diff.hasChanges).toBe(true);
    expect(diff.hasBreakingChanges).toBe(false);

    expect(diff.collections.added.length).toBe(1);
    expect(diff.collections.added[0].name).toBe('deliveries');

    expect(diff.collections.modified.length).toBe(1);
    expect(diff.collections.modified[0].name).toBe('orders');
    expect(diff.collections.modified[0].addedFields.length).toBe(1);
    expect(diff.collections.modified[0].addedFields[0].name).toBe('priority');

    expect(diff.pages.added.length).toBe(1);
    expect(diff.pages.added[0].title).toBe('Delivery Records');
  });

  it('detects breaking changes when collections or fields are dropped', () => {
    const brokenBlueprint = {
      collections: [], // orders removed!
      menus: [],
    };
    const diff = computeBlueprintDiff(oldBlueprint, brokenBlueprint);
    expect(diff.hasBreakingChanges).toBe(true);
    expect(diff.breakingReasons.length).toBeGreaterThan(0);
  });

  it('applies non-destructive incremental changes using ALTER TABLE simulation', async () => {
    const createdFields: any[] = [];
    const mockDb = {
      getRepository: vi.fn((name: string) => ({
        create: vi.fn(async ({ values }) => {
          if (name === 'fields') createdFields.push(values);
          return { id: 1, ...values };
        }),
      })),
      syncCollection: vi.fn(async (colName, opts) => {
        expect(opts.alter).toBe(true); // Non-destructive ALTER TABLE
      }),
    };

    const diff = computeBlueprintDiff(oldBlueprint, newBlueprint);
    const compiler = new IncrementalCompiler(mockDb);

    const result = await compiler.applyDiff('my_store_app', diff);
    expect(result.status).toBe('success');
    expect(result.addedCollections).toContain('app_my_store_app_deliveries');
    expect(result.alteredCollections).toContain('app_my_store_app_orders');
    expect(result.addedFieldsCount).toBeGreaterThanOrEqual(1);

    // Verify priority field was created
    const priorityField = createdFields.find((f) => f.name === 'priority');
    expect(priorityField).toBeDefined();
    expect(priorityField.collectionName).toBe('app_my_store_app_orders');
  });
});
