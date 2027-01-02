import { useEffect, useMemo, useRef, useState } from 'react';
import { todayIso } from './domain/dates';
import { setDocTypeNames } from './domain/types';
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
import { Icon, type IconName } from './ui/Icon';
import { formatDate } from './domain/dates';

export type Tab = 'dashboard' | 'import' | 'entries' | 'capabilities' | 'settings';
const TABS: [Tab, string, IconName][] = [
  ['dashboard', 'Dashboard', 'grid'],
  ['import', 'Import', 'upload'],
  ['entries', 'Entries', 'list'],
  ['capabilities', 'Capabilities', 'target'],
  ['settings', 'Settings', 'sliders'],
];

function Brand({ children }: { children?: React.ReactNode }) {
  return (
    <div className="brandbar">
      <div className="wrap">
        <span className="logo">
          <Icon name="logo" size={20} />
        </span>
        <h1>Paeds Portfolio</h1>
        {children}
      </div>
    </div>
  );
}

const FOOTER = (
  <footer className="muted small">
    <Icon name="shield" size={14} /> Your data stays in this browser on this device. Nothing is sent anywhere.
  </footer>
);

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

  // Print everything: open every collapsed section first.
  useEffect(() => {
    const open = () => document.querySelectorAll('details').forEach((d) => (d.open = true));
    window.addEventListener('beforeprint', open);
    return () => window.removeEventListener('beforeprint', open);
  }, []);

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
          <Brand />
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
        {FOOTER}
      </>
    );
  }
  const settings = p.settings;
  setDocTypeNames(settings?.documentTypes);

  return (
    <>
      <header>
        <Brand>
          <span className="context-pill">
            {settings.grade} · ARCP {formatDate(settings.nextArcpDate)}
            {report ? ` · ${Math.max(0, report.daysToArcp)} days` : ''}
          </span>
        </Brand>
        <div className="tabbar">
          <nav aria-label="Screens" className="wrap tabs">
            {TABS.map(([id, label, icon]) => (
              <button key={id} className={tab === id ? 'tab active' : 'tab'} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>
                <Icon name={icon} />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main ref={mainRef} tabIndex={-1}>
        {leavingTo && (
          <div className="callout c-behind leave" role="alertdialog" aria-labelledby="leave-msg">
            <Icon name="triangle" size={20} />
            <div className="grow">
            <p id="leave-msg">
              <strong>You have {dirty} that is not saved.</strong> Leave and discard it?
            </p>
            <div className="row">
              <button className="primary" autoFocus onClick={() => setLeavingTo(null)}>Stay</button>
              <button className="danger" onClick={() => go(leavingTo, { force: true })}>Discard and leave</button>
            </div>
            </div>
          </div>
        )}
        {flash && (
          <div className="callout c-done flash" role="status">
            <Icon name="check" size={20} />
            <span className="grow">{flash}</span>
            <button className="link" onClick={() => setFlash('')}>Dismiss</button>
          </div>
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
        {tab === 'capabilities' && (
          <CapabilitiesScreen coverage={coverage} rulebook={rulebook} grade={settings.grade} onAdd={() => go('entries', { add: true })} onImport={() => go('import')} />
        )}
        {tab === 'entries' && (
          <EntriesScreen
            records={p.records}
            rulebook={rulebook}
            learning={settings.matcherLearning ?? {}}
            allowList={settings.guardAllowList ?? []}
            startAdding={startAdding}
            onSaved={
              startAdding
                ? (what) => go('dashboard', { force: true, message: `Saved ${what}. The dashboard below includes it.` })
                : undefined
            }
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
            onSaveDocType={async (type) => {
              await p.saveSettings({ ...settings, documentTypes: [...(settings.documentTypes ?? []), type] });
            }}
            onImport={async (rs, patch) => {
              await p.putRecords(rs);
              await p.saveSettings({ ...settings, ...patch });
              go('dashboard', {
                force: true,
                message: `Imported ${rs.length} ${rs.length === 1 ? 'entry' : 'entries'} from Kaizen. The PDF files and every name in them have been discarded.`,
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
      {FOOTER}
    </>
  );
}
