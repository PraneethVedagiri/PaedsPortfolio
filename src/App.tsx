import { useEffect, useMemo, useRef, useState } from 'react';
import { todayIso } from './domain/dates';
import { capabilityCoverage, runGapCheck } from './domain/gapCheck';
import { rulebookFor } from './rules';
import { nowStamp } from './storage/storage';
import { CapabilitiesScreen } from './ui/CapabilitiesScreen';
import { DashboardScreen } from './ui/DashboardScreen';
import { EntriesScreen } from './ui/EntriesScreen';
import { ImportScreen } from './ui/ImportScreen';
import { SettingsScreen } from './ui/SettingsScreen';
import { SetupScreen } from './ui/SetupScreen';
import { usePortfolio } from './ui/usePortfolio';

export type Tab = 'dashboard' | 'import' | 'entries' | 'capabilities' | 'settings';
const TABS: [Tab, string][] = [
  ['dashboard', 'Dashboard'],
  ['import', 'Import'],
  ['entries', 'Entries'],
  ['capabilities', 'Capabilities'],
  ['settings', 'Settings'],
];

export function App() {
  const p = usePortfolio();
  const [tab, setTab] = useState<Tab>('dashboard');
  // Unsaved work on the current screen (an import review or an entry form), as a short description.
  const [dirty, setDirty] = useState<string | null>(null);
  const [leavingTo, setLeavingTo] = useState<Tab | null>(null);
  // A one-off confirmation shown at the top of the next screen.
  const [flash, setFlash] = useState('');
  const [startAdding, setStartAdding] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const today = todayIso();
  const { rulebook } = rulebookFor(p.settings?.nextArcpDate);

  const report = useMemo(
    () => (p.settings ? runGapCheck(rulebook, p.settings, p.records, today) : null),
    [rulebook, p.settings, p.records, today],
  );
  const coverage = useMemo(() => capabilityCoverage(rulebook, p.records), [rulebook, p.records]);

  // Warn before closing the browser tab with unsaved work.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (p.error) return <main className="panel"><p className="problems">{p.error}</p></main>;
  if (!p.ready) return <main className="panel"><p>Loading…</p></main>;

  const go = (next: Tab, opts: { force?: boolean; message?: string; add?: boolean } = {}) => {
    if (dirty && !opts.force && next !== tab) {
      setLeavingTo(next);
      return;
    }
    setDirty(null);
    setLeavingTo(null);
    setFlash(opts.message ?? '');
    setStartAdding(!!opts.add);
    setTab(next);
    mainRef.current?.focus();
    window.scrollTo(0, 0);
  };

  // First run: one thing to do, so show only the set up form.
  if (!p.settings) {
    return (
      <>
        <header>
          <h1>Paeds Portfolio</h1>
        </header>
        <main>
          <SetupScreen
            welcome
            settings={null}
            onSave={async (s) => {
              await p.saveSettings(s);
              go('dashboard', { force: true, message: 'Saved your training details. You can change them any time in Settings.' });
            }}
          />
        </main>
        <footer className="muted small">Your data stays in this browser on this device. Nothing is sent anywhere.</footer>
      </>
    );
  }
  const settings = p.settings;

  return (
    <>
      <header>
        <h1>Paeds Portfolio</h1>
        <nav aria-label="Screens" className="tabs">
          {TABS.map(([id, label]) => (
            <button key={id} className={tab === id ? 'tab active' : 'tab'} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>
              {label}
            </button>
          ))}
        </nav>
      </header>
      <main ref={mainRef} tabIndex={-1}>
        {leavingTo && (
          <div className="panel leave" role="alertdialog" aria-labelledby="leave-msg">
            <p id="leave-msg">
              <strong>You have {dirty} that is not saved.</strong> Leave and discard it?
            </p>
            <div className="row">
              <button className="primary" autoFocus onClick={() => setLeavingTo(null)}>Stay</button>
              <button className="danger" onClick={() => go(leavingTo, { force: true })}>Discard and leave</button>
            </div>
          </div>
        )}
        {flash && (
          <p className="panel note flash" role="status">
            {flash}{' '}
            <button className="link" onClick={() => setFlash('')}>Dismiss</button>
          </p>
        )}
        {tab === 'dashboard' && report && (
          <DashboardScreen
            settings={settings}
            rulebook={rulebook}
            report={report}
            coverage={coverage}
            hasEntries={p.records.length > 0}
            onGo={(t, add) => go(t, { add })}
          />
        )}
        {tab === 'capabilities' && <CapabilitiesScreen coverage={coverage} rulebook={rulebook} grade={settings.grade} />}
        {tab === 'entries' && (
          <EntriesScreen
            records={p.records}
            rulebook={rulebook}
            learning={settings.matcherLearning ?? {}}
            allowList={settings.guardAllowList ?? []}
            startAdding={startAdding}
            onDirtyChange={(d) => setDirty(d ? 'an entry' : null)}
            onLearn={async (matcherLearning) => {
              await p.saveSettings({ ...settings, matcherLearning });
            }}
            onSave={p.putRecord}
            onDelete={p.deleteRecord}
          />
        )}
        {tab === 'import' && (
          <ImportScreen
            settings={settings}
            records={p.records}
            onDirtyChange={(d) => setDirty(d ? 'an import in progress' : null)}
            onImport={async (rs, patch) => {
              await p.putRecords(rs);
              await p.saveSettings({ ...settings, ...patch });
              go('dashboard', {
                force: true,
                message: `Imported ${rs.length} ${rs.length === 1 ? 'entry' : 'entries'} from Kaizen. The PDF and every name in it have been discarded.`,
              });
            }}
          />
        )}
        {tab === 'settings' && (
          <SettingsScreen
            settings={settings}
            rulebook={rulebook}
            onSaveSettings={p.saveSettings}
            onAllowListChange={async (list) => {
              await p.saveSettings({ ...settings, guardAllowList: list });
            }}
            exportBackup={async () => {
              const b = await p.exportBackup();
              await p.saveSettings({ ...settings, lastBackupAt: nowStamp() });
              return b;
            }}
            restoreBackup={p.restoreBackup}
            deleteAll={p.deleteAll}
          />
        )}
      </main>
      <footer className="muted small">Your data stays in this browser on this device. Nothing is sent anywhere.</footer>
    </>
  );
}
