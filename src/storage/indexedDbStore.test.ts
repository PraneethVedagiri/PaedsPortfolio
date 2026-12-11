import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { course, event, settings } from '../test/fixtures';
import { IndexedDbStore } from './indexedDbStore';
import { validateBackup } from './storage';

describe('IndexedDB store', () => {
  it('saves, lists, deletes and wipes', async () => {
    const store = await IndexedDbStore.open(new IDBFactory());
    await store.saveSettings(settings());
    const e = event({ type: 'CBD' });
    await store.putRecord(e);
    await store.putRecord(course({ course: 'NLS' }));
    expect(await store.listRecords()).toHaveLength(2);
    await store.deleteRecord(e.id);
    expect(await store.listRecords()).toHaveLength(1);
    await store.deleteAll();
    expect(await store.listRecords()).toHaveLength(0);
    expect(await store.getSettings()).toBeNull();
  });

  it('a backup restored in another browser gives the same data', async () => {
    const a = await IndexedDbStore.open(new IDBFactory());
    await a.saveSettings(settings({ grade: 'ST3' }));
    await a.putRecord(event({ type: 'ESTR' }));
    const json = JSON.stringify(await a.exportBackup());

    const b = await IndexedDbStore.open(new IDBFactory());
    await b.restoreBackup(validateBackup(JSON.parse(json)));
    expect((await b.getSettings())?.grade).toBe('ST3');
    expect(await b.listRecords()).toEqual(await a.listRecords());
  });

  it('rejects files that are not backups', () => {
    expect(() => validateBackup({ hello: 1 })).toThrow();
  });
});
