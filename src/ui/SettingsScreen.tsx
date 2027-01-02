import { useRef, useState } from 'react';
import { formatDate } from '../domain/dates';
import type { Rulebook } from '../rules/types';
import type { Settings } from '../domain/types';
import { validateBackup, type Backup } from '../storage/storage';
import { SetupScreen } from './SetupScreen';
import { Icon, type IconName } from './Icon';
import { DocTypeEditor } from './DocTypeEditor';
import { COUNTS_AS_LABELS } from '../import/documentTypes';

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
  // A backup file that has been read and checked, waiting for the trainee to confirm the restore.
  const [pending, setPending] = useState<Backup | null>(null);
  // The document type being edited, or waiting for "Remove" to be confirmed.
  const [editingType, setEditingType] = useState<string | null>(null);
  const [removingType, setRemovingType] = useState<string | null>(null);
  const docTypes = settings.documentTypes ?? [];
  const saveTypes = (documentTypes: typeof docTypes) => onSaveSettings({ ...settings, documentTypes });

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

  async function pick(file: File) {
    try {
      setPending(validateBackup(JSON.parse(await file.text())));
      setMsg('');
    } catch (e) {
      setMsg(`Not restored: ${(e as Error).message}`);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function restore() {
    if (!pending) return;
    await restoreBackup(pending);
    setFormKey((k) => k + 1);
    setMsg(`Restored ${pending.records.length} entries from the backup.`);
    setPending(null);
  }

  return (
    <div className="stack">
      <h2 className="page-title">Settings</h2>
      <SetupScreen
        key={formKey}
        settings={settings}
        onSave={(s) =>
          // The form only owns the training details; keep everything else as it is now.
          onSaveSettings({
            ...settings,
            updatedAt: s.updatedAt,
            grade: s.grade,
            gradeStartDate: s.gradeStartDate,
            ltftPercent: s.ltftPercent,
            ltftPeriods: s.ltftPeriods,
            oopPeriods: s.oopPeriods,
            lastArcpDate: s.lastArcpDate,
            nextArcpDate: s.nextArcpDate,
            cctDate: s.cctDate,
            missingWindowWeeks: s.missingWindowWeeks,
          })
        }
      />

      <section className="panel">
        <CardTitle icon="download">Backup</CardTitle>
        <p className="muted">
          Everything is saved only in this browser on this device. Clearing browser data deletes it, so download a backup
          now and then. To use another device or browser, restore the backup there.
        </p>
        <div className="row">
          <button className="primary" onClick={download}>
            <Icon name="download" /> Download backup
          </button>
          <label className="button">
            <Icon name="upload" /> Restore backup
            <input ref={fileRef} type="file" accept="application/json,.json" className="visually-hidden" onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />
          </label>
          <span className="small muted">
            {settings.lastBackupAt ? `Last backup ${formatDate(settings.lastBackupAt.slice(0, 10))}.` : 'No backup downloaded yet.'}
          </span>
        </div>
        {pending && (
          <div className="callout c-behind" role="alertdialog" aria-labelledby="restore-msg">
            <Icon name="triangle" size={20} />
            <div className="grow">
              <p id="restore-msg">
                <strong>
                  Replace everything with this backup{pending.exportedAt ? ` from ${formatDate(pending.exportedAt.slice(0, 10))}` : ''} ({pending.records.length}{' '}
                  {pending.records.length === 1 ? 'entry' : 'entries'})?
                </strong>{' '}
                The entries and set up currently in the app will be removed. Download a backup
                first if you might need them.
              </p>
              <div className="row">
                <button className="primary" onClick={restore}>Yes, restore</button>
                <button onClick={() => setPending(null)} autoFocus>Cancel</button>
              </div>
            </div>
          </div>
        )}
        <p role="status">{msg}</p>
      </section>

      <section className="panel">
        <CardTitle icon="shield">Privacy</CardTitle>
        <p className="muted">
          Nothing you enter leaves this device. The app has no server, no analytics and loads nothing from other sites.
        </p>
        <h4>Words marked "Not identifying"</h4>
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
      </section>

      <section className="panel">
        <CardTitle icon="upload">Document types</CardTitle>
        <p className="muted small">
          Kinds of Kaizen form you have taught the app. Each holds only the form’s name, its headings and what each heading holds, never your
          answers. A new one is added when you import a form the app doesn’t know.
        </p>
        {docTypes.length === 0 ? (
          <p className="small muted">None yet.</p>
        ) : (
          <ul className="doctype-list">
            {docTypes.map((d) => (
              <li key={d.id}>
                <div className="row">
                  <strong className="grow">{d.name}</strong>
                  <span className="small muted">
                    {COUNTS_AS_LABELS[d.countsAs]} · {d.fields.length} fields · added {formatDate(d.createdAt.slice(0, 10))} · used {d.used ?? 0}{' '}
                    {(d.used ?? 0) === 1 ? 'time' : 'times'}
                  </span>
                  <button onClick={() => setEditingType(editingType === d.id ? null : d.id)} aria-expanded={editingType === d.id}>
                    Edit
                  </button>
                  <button className="danger" onClick={() => setRemovingType(d.id)}>
                    Remove
                  </button>
                </div>
                {removingType === d.id && (
                  <div className="row" role="alert">
                    <span className="small">Remove “{d.name}”? Entries already imported with it are kept; new forms like it will be drafted again.</span>
                    <button className="danger solid" onClick={async () => { await saveTypes(docTypes.filter((x) => x.id !== d.id)); setRemovingType(null); }}>
                      Remove it
                    </button>
                    <button onClick={() => setRemovingType(null)}>Keep it</button>
                  </div>
                )}
                {editingType === d.id && (
                  <DocTypeEditor
                    draft={d}
                    saveLabel="Save changes"
                    onSave={async (changed) => {
                      await saveTypes(docTypes.map((x) => (x.id === d.id ? { ...x, ...changed } : x)));
                      setEditingType(null);
                    }}
                    onCancel={() => setEditingType(null)}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <CardTitle icon="book">Rulebook {rulebook.trainingYear}</CardTitle>
        <p className="muted">
          Used for ARCPs from {formatDate(rulebook.validFrom)} to {formatDate(rulebook.validTo)}. Status: {rulebook.status}.{' '}
          {rulebook.summary}
        </p>
        <details>
          <summary>Sources ({rulebook.sources.length})</summary>
          <ul>
            {rulebook.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noreferrer noopener">
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section className="panel danger-zone">
        <CardTitle icon="trash">Danger zone</CardTitle>
        {confirming ? (
          <div className="row">
            <span>This removes every entry and your set up from this browser. It cannot be undone. Download a backup first if you might need it.</span>
            <button
              className="danger solid"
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
          <button className="danger" onClick={() => setConfirming(true)}>
            <Icon name="trash" /> Delete all my data
          </button>
        )}
      </section>
    </div>
  );
}

function CardTitle({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <h3 className="card-title with-icon">
      <span className="icon-circle">
        <Icon name={icon} size={18} />
      </span>
      {children}
    </h3>
  );
}
