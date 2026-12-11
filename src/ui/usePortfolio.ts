import { useCallback, useEffect, useState } from 'react';
import type { PortfolioRecord, Settings } from '../domain/types';
import { IndexedDbStore } from '../storage/indexedDbStore';
import type { Backup, PortfolioStore } from '../storage/storage';

export interface Portfolio {
  ready: boolean;
  error?: string;
  settings: Settings | null;
  records: PortfolioRecord[];
  saveSettings(s: Settings): Promise<void>;
  putRecord(r: PortfolioRecord): Promise<void>;
  putRecords(r: PortfolioRecord[]): Promise<void>;
  deleteRecord(id: string): Promise<void>;
  deleteAll(): Promise<void>;
  exportBackup(): Promise<Backup>;
  restoreBackup(b: Backup): Promise<void>;
}

export function usePortfolio(): Portfolio {
  const [store, setStore] = useState<PortfolioStore | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [records, setRecords] = useState<PortfolioRecord[]>([]);
  const [error, setError] = useState<string>();

  const reload = useCallback(async (s: PortfolioStore) => {
    setSettings(await s.getSettings());
    setRecords(await s.listRecords());
  }, []);

  useEffect(() => {
    IndexedDbStore.open()
      .then(async (s) => {
        await reload(s);
        setStore(s);
      })
      .catch((e) => setError(`This browser's storage is not available: ${e?.message ?? e}`));
  }, [reload]);

  const need = () => {
    if (!store) throw new Error('Storage is not ready');
    return store;
  };

  return {
    ready: !!store,
    error,
    settings,
    records,
    async saveSettings(s) {
      await need().saveSettings(s);
      await reload(need());
    },
    async putRecord(r) {
      await need().putRecord(r);
      await reload(need());
    },
    async putRecords(rs) {
      await need().putRecords(rs);
      await reload(need());
    },
    async deleteRecord(id) {
      await need().deleteRecord(id);
      await reload(need());
    },
    async deleteAll() {
      await need().deleteAll();
      await reload(need());
    },
    exportBackup: () => need().exportBackup(),
    async restoreBackup(b) {
      await need().restoreBackup(b);
      await reload(need());
    },
  };
}
