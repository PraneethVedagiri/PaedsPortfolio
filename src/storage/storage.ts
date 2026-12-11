import type { PortfolioRecord, Settings } from '../domain/types';

// All saving goes through this one interface. Version 1 stores everything in this
// browser's IndexedDB. Adding accounts and sync later means writing another
// implementation of this interface that also talks to a server; the screens stay the same.

export interface Backup {
  app: 'paeds-portfolio';
  format: 1;
  exportedAt: string;
  settings: Settings | null;
  records: PortfolioRecord[];
}

export interface PortfolioStore {
  getSettings(): Promise<Settings | null>;
  saveSettings(settings: Settings): Promise<void>;
  listRecords(): Promise<PortfolioRecord[]>;
  putRecord(record: PortfolioRecord): Promise<void>;
  /** Saves several records in one transaction (used by PDF import). */
  putRecords(records: PortfolioRecord[]): Promise<void>;
  deleteRecord(id: string): Promise<void>;
  /** Removes everything. */
  deleteAll(): Promise<void>;
  exportBackup(): Promise<Backup>;
  /** Replaces everything with the backup's contents. */
  restoreBackup(backup: Backup): Promise<void>;
}

export function newId(): string {
  return crypto.randomUUID();
}

export function nowStamp(): string {
  return new Date().toISOString();
}

/** Checks a parsed backup file has the expected shape before it replaces anything. */
export function validateBackup(data: unknown): Backup {
  const b = data as Partial<Backup> | null;
  if (!b || b.app !== 'paeds-portfolio' || b.format !== 1 || !Array.isArray(b.records)) {
    throw new Error('This file is not a Paeds Portfolio backup.');
  }
  for (const r of b.records) {
    if (!r || typeof r.id !== 'string' || !['event', 'course', 'exam'].includes((r as PortfolioRecord).kind)) {
      throw new Error('The backup contains a record the app does not recognise.');
    }
  }
  return { app: 'paeds-portfolio', format: 1, exportedAt: b.exportedAt ?? '', settings: b.settings ?? null, records: b.records };
}
