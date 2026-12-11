import { useMemo, useState } from 'react';
import { todayIso } from './domain/dates';
import { capabilityCoverage, runGapCheck } from './domain/gapCheck';
import { rulebookFor } from './rules';
import { CapabilitiesScreen } from './ui/CapabilitiesScreen';
import { DashboardScreen } from './ui/DashboardScreen';
import { EntriesScreen } from './ui/EntriesScreen';
import { SettingsScreen } from './ui/SettingsScreen';
import { SetupScreen } from './ui/SetupScreen';
import { usePortfolio } from './ui/usePortfolio';

type Tab = 'dashboard' | 'capabilities' | 'entries' | 'setup' | 'settings';
const TABS: [Tab, string][] = [
  ['dashboard', 'Dashboard'],
  ['capabilities', 'Capabilities'],
  ['entries', 'Entries'],
  ['setup', 'Set up'],
  ['settings', 'Settings'],
];

export function App() {
  const p = usePortfolio();
  const [tab, setTab] = useState<Tab>('dashboard');
  const today = todayIso();
  const { rulebook } = rulebookFor(p.settings?.nextArcpDate);

  const report = useMemo(
    () => (p.settings ? runGapCheck(rulebook, p.settings, p.records, today) : null),
    [rulebook, p.settings, p.records, today],
  );
  const coverage = useMemo(() => capabilityCoverage(rulebook, p.records), [rulebook, p.records]);

  if (p.error) return <main className="panel"><p className="problems">{p.error}</p></main>;
  if (!p.ready) return <main className="panel"><p>Loading…</p></main>;

  const active: Tab = !p.settings && (tab === 'dashboard') ? 'setup' : tab;

  return (
    <>
      <header>
        <h1>Paeds Portfolio</h1>
        <nav aria-label="Screens">
          {TABS.map(([id, label]) => (
            <button key={id} className={active === id ? 'tab active' : 'tab'} aria-current={active === id ? 'page' : undefined} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </nav>
      </header>
      <main>
        {!p.settings && active !== 'setup' && active !== 'settings' && (
          <p className="panel note">Start in Set up: enter your grade and ARCP dates.</p>
        )}
        {active === 'setup' && (
          <SetupScreen
            key={p.settings?.updatedAt ?? 'new'}
            settings={p.settings}
            onSave={async (s) => {
              await p.saveSettings(s);
              setTab('dashboard');
            }}
          />
        )}
        {active === 'dashboard' && p.settings && report && (
          <DashboardScreen settings={p.settings} rulebook={rulebook} report={report} coverage={coverage} />
        )}
        {active === 'capabilities' && <CapabilitiesScreen coverage={coverage} rulebook={rulebook} grade={p.settings?.grade} />}
        {active === 'entries' && (
          <EntriesScreen records={p.records} rulebook={rulebook} onSave={p.putRecord} onDelete={p.deleteRecord} />
        )}
        {active === 'settings' && (
          <SettingsScreen
            rulebook={rulebook}
            exportBackup={p.exportBackup}
            restoreBackup={p.restoreBackup}
            deleteAll={p.deleteAll}
          />
        )}
      </main>
      <footer className="muted small">Your data stays in this browser on this device. Nothing is sent anywhere.</footer>
    </>
  );
}
