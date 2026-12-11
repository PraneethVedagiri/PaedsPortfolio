import type { PortfolioRecord, Settings } from '../domain/types';
import { nowStamp, type Backup, type PortfolioStore } from './storage';

const DB_NAME = 'paeds-portfolio';
const DB_VERSION = 1;
const SETTINGS = 'settings';
const RECORDS = 'records';
const SETTINGS_KEY = 'settings';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export function openDb(factory: IDBFactory = indexedDB): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = factory.open(DB_NAME, DB_VERSION);
    open.onupgradeneeded = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains(SETTINGS)) db.createObjectStore(SETTINGS);
      if (!db.objectStoreNames.contains(RECORDS)) db.createObjectStore(RECORDS, { keyPath: 'id' });
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

export class IndexedDbStore implements PortfolioStore {
  private constructor(private db: IDBDatabase) {}

  static async open(factory?: IDBFactory): Promise<IndexedDbStore> {
    return new IndexedDbStore(await openDb(factory));
  }

  async getSettings(): Promise<Settings | null> {
    const tx = this.db.transaction(SETTINGS, 'readonly');
    const s = await req(tx.objectStore(SETTINGS).get(SETTINGS_KEY));
    return (s as Settings | undefined) ?? null;
  }

  async saveSettings(settings: Settings): Promise<void> {
    const tx = this.db.transaction(SETTINGS, 'readwrite');
    tx.objectStore(SETTINGS).put({ ...settings, updatedAt: nowStamp() }, SETTINGS_KEY);
    await done(tx);
  }

  async listRecords(): Promise<PortfolioRecord[]> {
    const tx = this.db.transaction(RECORDS, 'readonly');
    return (await req(tx.objectStore(RECORDS).getAll())) as PortfolioRecord[];
  }

  async putRecord(record: PortfolioRecord): Promise<void> {
    const tx = this.db.transaction(RECORDS, 'readwrite');
    tx.objectStore(RECORDS).put({ ...record, updatedAt: nowStamp() });
    await done(tx);
  }

  async putRecords(records: PortfolioRecord[]): Promise<void> {
    const tx = this.db.transaction(RECORDS, 'readwrite');
    const store = tx.objectStore(RECORDS);
    for (const r of records) store.put({ ...r, updatedAt: nowStamp() });
    await done(tx);
  }

  async deleteRecord(id: string): Promise<void> {
    const tx = this.db.transaction(RECORDS, 'readwrite');
    tx.objectStore(RECORDS).delete(id);
    await done(tx);
  }

  async deleteAll(): Promise<void> {
    const tx = this.db.transaction([SETTINGS, RECORDS], 'readwrite');
    tx.objectStore(SETTINGS).clear();
    tx.objectStore(RECORDS).clear();
    await done(tx);
  }

  async exportBackup(): Promise<Backup> {
    return {
      app: 'paeds-portfolio',
      format: 1,
      exportedAt: nowStamp(),
      settings: await this.getSettings(),
      records: await this.listRecords(),
    };
  }

  async restoreBackup(backup: Backup): Promise<void> {
    // One transaction, so a failed restore leaves the old data in place.
    const tx = this.db.transaction([SETTINGS, RECORDS], 'readwrite');
    const settings = tx.objectStore(SETTINGS);
    const records = tx.objectStore(RECORDS);
    settings.clear();
    records.clear();
    if (backup.settings) settings.put(backup.settings, SETTINGS_KEY);
    for (const r of backup.records) records.put(r);
    await done(tx);
  }
}
