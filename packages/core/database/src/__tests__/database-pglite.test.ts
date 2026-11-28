import { describe, it, expect, afterEach } from 'vitest';
import { Database } from '../database';

describe('Database with Embedded PGlite', () => {
  let db: Database | null = null;

  afterEach(async () => {
    if (db) {
      await db.close();
      db = null;
    }
  });

  it('connects to embedded PGlite, syncs meta tables, and performs collection CRUD', async () => {
    db = new Database({
      dialect: 'postgres',
      usePglite: true,
      pgliteDataDir: ':memory:',
      logging: false,
    });

    await db.connect();
    expect(db.isPglite).toBe(true);

    db.collection({
      name: 'customers',
      fields: [
        { name: 'name', type: 'string' },
        { name: 'credit_limit', type: 'bigInt' },
      ],
    });

    await db.sync();

    const repo = db.getRepository('customers');
    const created = await repo.create({
      values: {
        name: 'Acme Corp',
        credit_limit: 1000000,
      },
    });

    expect(created.id).toBeDefined();
    expect(created.name).toBe('Acme Corp');

    const found = await repo.findOne({ filter: { name: 'Acme Corp' } });
    expect(found?.name).toBe('Acme Corp');
    expect(Number(found?.credit_limit)).toBe(1000000);
  });
});
