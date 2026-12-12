import { useRef, useState } from 'react';
import { formatDate } from '../domain/dates';
import type { Rulebook } from '../rules/types';
import type { Settings } from '../domain/types';
import { validateBackup, type Backup } from '../storage/storage';
import { SetupScreen } from './SetupScreen';

interface Props {
  settings: Settings;
  rulebook: Rulebook;
  onSaveSettings(s: Settings): Promise<void>;
  onAllowListChange(list: string[]): Promise<void>;
  exportBackup(): Promise<Backup>;
  restoreBackup(b: Backup): Promise<void>;
  deleteAll(): Promise<void>;
}

export function SettingsScreen({ settings, rulebook, onSaveSettings, onAllowListChange, exportBackup, restoreBackup, deleteAll }: Props) {
  const allowList = settings.guardAllowList ?? [];
  const [msg, setMsg] = useState('');
  const [confirming, setConfirming] = useState(false);
  // Bumped after a restore so the training form shows the restored details.
  const [formKey, setFormKey] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  async function download() {
    const backup = await exportBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `paeds-portfolio-backup-${backup.exportedAt.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg('Backup downloaded. Treat this file as confidential and keep it somewhere safe.');
  }

  async function restore(file: File) {
    try {
      const backup = validateBackup(JSON.parse(await file.text()));
      await restoreBackup(backup);
      setFormKey((k) => k + 1);
      setMsg(`Restored ${backup.records.length} entries from the backup.`);
    } catch (e) {
      setMsg(`Not restored: ${(e as Error).message}`);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <>
    <SetupScreen
      key={formKey}
      settings={settings}
      onSave={(s) =>
        // The form only owns the training details; keep everything else as it is now.
        onSaveSettings({
          ...s,
          guardAllowList: settings.guardAllowList,
          matcherLearning: settings.matcherLearning,
          lastImport: settings.lastImport,
          lastBackupAt: settings.lastBackupAt,
        })
      }
    />
    <section className="panel">
      <h2>Data and privacy</h2>

      <h3>Backup</h3>
      <p className="muted">
        Everything is saved only in this browser on this device. Clearing browser data deletes it, so download a backup
        now and then. To use another device or browser, restore the backup there.
      </p>
      <div className="row">
        <button onClick={download}>Download backup</button>
        <label className="button">
          Restore backup
          <input ref={fileRef} type="file" accept="application/json,.json" className="visually-hidden" onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
        </label>
      </div>
      <p className="small muted">
        Restoring replaces everything currently in the app.{' '}
        {settings.lastBackupAt ? `Last backup downloaded ${formatDate(settings.lastBackupAt.slice(0, 10))}.` : 'No backup downloaded yet.'}
      </p>
      <p role="status">{msg}</p>

      <h3>Rulebook {rulebook.trainingYear}</h3>
      <p className="muted">
        Used for ARCPs from {formatDate(rulebook.validFrom)} to {formatDate(rulebook.validTo)}. Status: {rulebook.status}.{' '}
        {rulebook.summary}
      </p>
      <ul>
        {rulebook.sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noreferrer noopener">
              {s.title}
            </a>
          </li>
        ))}
      </ul>

      <h3>Words marked "Not identifying"</h3>
      <p className="muted small">The privacy check skips these words. Remove any you no longer want skipped.</p>
      {allowList.length === 0 ? (
        <p className="small muted">None yet.</p>
      ) : (
        <p className="chips">
          {allowList.map((w) => (
            <button key={w} className="chip" title="Remove" onClick={() => onAllowListChange(allowList.filter((x) => x !== w))}>
              {w} ×
            </button>
          ))}
        </p>
      )}

      <h3>Privacy</h3>
      <p className="muted">
        Nothing you enter leaves this device. The app has no server, no analytics and loads nothing from other sites.
      </p>

      <div className="danger-zone">
      <h3>Danger zone</h3>
      {confirming ? (
        <div className="row">
          <span>This removes every entry and your set up from this browser. It cannot be undone. Download a backup first if you might need it.</span>
          <button
            className="danger"
            onClick={async () => {
              await deleteAll();
              setConfirming(false);
              setMsg('All data deleted.');
            }}
          >
            Yes, delete everything
          </button>
          <button onClick={() => setConfirming(false)}>Cancel</button>
        </div>
      ) : (
        <button className="danger" onClick={() => setConfirming(true)}>Delete all my data</button>
      )}

      </div>
    </section>
    </>
  );
}
