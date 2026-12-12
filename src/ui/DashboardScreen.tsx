import { useState } from 'react';
import { formatDate } from '../domain/dates';
import { STATUS_LABELS, type CoverageReport, type GapReport, type GapStatus } from '../domain/gapCheck';
import { buildGapSummary } from '../domain/gapSummary';
import { EVENT_TYPE_LABELS, type Settings } from '../domain/types';
import type { RequirementGroup, Rulebook } from '../rules/types';
import type { Tab } from '../App';

interface Props {
  settings: Settings;
  rulebook: Rulebook;
  report: GapReport;
  coverage: CoverageReport;
  hasEntries: boolean;
  /** Moves to another screen; add opens a new entry form straight away. */
  onGo(tab: Tab, add?: boolean): void;
}

const NEXT_LIMIT = 5;
const ACTIONABLE: GapStatus[] = ['missing', 'behind', 'cantTell'];

function daysSince(stamp: string | undefined): number | null {
  if (!stamp) return null;
  return Math.floor((Date.now() - new Date(stamp).getTime()) / 86_400_000);
}

const GROUPS: RequirementGroup[] = ['Assessments', 'Procedures (DOPS)', 'Courses and exams', 'Supervisor reports'];
const ORDER: GapStatus[] = ['missing', 'behind', 'cantTell', 'onTrack', 'done', 'notNeeded'];

export const JUDGEMENT_LINE =
  'This app counts evidence against published minimums. The ARCP panel makes a professional judgement on whether the evidence is sufficient.';

export function StatusBadge({ status }: { status: GapStatus }) {
  return <span className={`badge s-${status}`}>{STATUS_LABELS[status]}</span>;
}

export function DashboardScreen({ settings, rulebook, report, coverage, hasEntries, onGo }: Props) {
  const [copyMsg, setCopyMsg] = useState('');
  const [showAllNext, setShowAllNext] = useState(false);
  const zeroCaps = coverage.domains.reduce((a, d) => a + d.zeroCount, 0);
  const next = report.results
    .filter((r) => ACTIONABLE.includes(r.status))
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  const backupAge = daysSince(settings.lastBackupAt);
  const jump = (status: GapStatus) => {
    setShowAllNext(true);
    // Wait for the full list to render before moving focus to the first item of that status.
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`#next-steps [data-status="${status}"]`)?.focus());
  };

  async function copySummary() {
    try {
      const text = buildGapSummary(settings.grade, rulebook, report, coverage);
      await navigator.clipboard.writeText(text);
      setCopyMsg('Copied. It holds only requirement names, statuses, counts and capability codes.');
    } catch (e) {
      setCopyMsg(`Could not copy: ${(e as Error).message}`);
    }
  }

  return (
    <section className="panel dashboard">
      <h2>
        Dashboard <span className="muted">{settings.grade}, rulebook {rulebook.trainingYear}</span>
      </h2>
      <p className="judgement">{JUDGEMENT_LINE}</p>

      <div className="tiles">
        <div className="tile">
          <div className="num">{report.daysToArcp >= 0 ? report.daysToArcp : 0}</div>
          <div>days to ARCP ({formatDate(settings.nextArcpDate)})</div>
        </div>
        {ACTIONABLE.map((st) => {
          const n = report.counts[st];
          const body = (
            <>
              <div className="num">{n}</div>
              <div>{STATUS_LABELS[st]}</div>
            </>
          );
          return n > 0 ? (
            <button key={st} className={`tile t-${st}`} onClick={() => jump(st)} title={`Show the ${STATUS_LABELS[st].toLowerCase()} items`}>
              {body}
            </button>
          ) : (
            <div key={st} className="tile">{body}</div>
          );
        })}
        <button className="tile" onClick={() => onGo('capabilities')} title="Open Capabilities">
          <div className="num">{zeroCaps}</div>
          <div>key capabilities with no evidence</div>
        </button>
      </div>
      <p className="muted small">
        Data:{' '}
        {settings.lastImport
          ? `Kaizen PDF${settings.lastImport.generatedOn ? ` generated ${formatDate(settings.lastImport.generatedOn)}` : ''}, imported ${formatDate(settings.lastImport.importedAt.slice(0, 10))}, plus anything entered by hand.`
          : 'entered by hand.'}{' '}
        ARCP window {formatDate(report.window.start)} to {formatDate(report.window.end)}; {report.usedYears.toFixed(2)} of a
        whole-time year used so far. "1 per grade" is judged per ARCP window until your deanery confirms otherwise.
      </p>
      {report.concerns.length > 0 && (
        <div className="concerns">
          <h3>Significant concerns raised</h3>
          <p className="small">Make sure each one has been discussed with your educational supervisor before ARCP.</p>
          <ul>
            {report.concerns.map(({ event }) => (
              <li key={event.id}>
                {EVENT_TYPE_LABELS[event.type]}, {formatDate(event.date)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(backupAge === null || backupAge > 30) && hasEntries && (
        <p className="small warn noprint">
          {backupAge === null ? 'You have not downloaded a backup yet.' : `Your last backup was ${backupAge} days ago.`}{' '}
          Everything is kept only in this browser.{' '}
          <button className="link" onClick={() => onGo('settings')}>Download a backup in Settings</button>
        </p>
      )}

      {!hasEntries && (
        <div className="next-steps empty-state">
          <h3>No evidence yet</h3>
          <p>Add your evidence to see where you stand. Importing the Kaizen PDF is quickest.</p>
          <div className="row">
            <button className="primary" onClick={() => onGo('import')}>Import your Kaizen PDF</button>
            <button onClick={() => onGo('entries', true)}>Add an entry by hand</button>
          </div>
        </div>
      )}

      {hasEntries && (
        <div className="next-steps" id="next-steps">
          <h3>Next steps</h3>
          {next.length === 0 ? (
            <p>Nothing is missing or behind. Keep adding evidence as you go.</p>
          ) : (
            <>
              <ol>
                {(showAllNext ? next : next.slice(0, NEXT_LIMIT)).map((r) => (
                  <li key={r.requirement.id} tabIndex={-1} data-status={r.status}>
                    <StatusBadge status={r.status} /> <strong>{r.requirement.label}</strong>: {r.reason}
                  </li>
                ))}
              </ol>
              <div className="row noprint">
                {next.length > NEXT_LIMIT && (
                  <button className="link" onClick={() => setShowAllNext(!showAllNext)}>
                    {showAllNext ? 'Show fewer' : `Show all ${next.length}`}
                  </button>
                )}
                <span className="small muted">Add the evidence in Kaizen and import again, or</span>
                <button className="link" onClick={() => onGo('entries', true)}>add an entry by hand</button>
              </div>
            </>
          )}
        </div>
      )}

      {GROUPS.map((g) => {
        const all = report.results
          .filter((r) => r.requirement.group === g)
          .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
        if (!all.length) return null;
        const rows = all.filter((r) => r.status !== 'notNeeded');
        const notNeeded = all.filter((r) => r.status === 'notNeeded');
        return (
          <div key={g} className="group">
            <h3>{g}</h3>
            {rows.length > 0 && (
            <table className="list">
              <thead>
                <tr>
                  <th>Requirement</th>
                  <th>Status</th>
                  <th>Count</th>
                  <th>Why</th>
                  <th className="noprint">Source</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.requirement.id} className={`row-${r.status}`}>
                    <td>
                      {r.requirement.label}
                      {r.requirement.confidence === 'Uncertain' && (
                        <span className="uncertain" title={r.requirement.uncertainNote}> (Uncertain)</span>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="count">{r.countText ?? ''}</td>
                    <td className="small">
                      {r.reason}
                      {r.requirement.uncertainNote && <span className="muted"> {r.requirement.uncertainNote}</span>}
                    </td>
                    <td className="small noprint count">
                      <a href={r.source.url} target="_blank" rel="noreferrer noopener">
                        RCPCH{r.source.page ? ` p.${r.source.page}` : ''}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            )}
            {notNeeded.length > 0 && (
              <details className="not-needed">
                <summary className="small muted">
                  Not needed at {settings.grade} ({notNeeded.length})
                </summary>
                <ul className="small">
                  {notNeeded.map((r) => (
                    <li key={r.requirement.id}>
                      {r.requirement.label}
                      {r.countText ? ` (${r.countText})` : ''}: <span className="muted">{r.reason}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        );
      })}

      <div className="row noprint">
        <button onClick={copySummary}>Copy gap summary</button>
        <button onClick={() => window.print()}>Print</button>
        <span role="status" className="small">{copyMsg}</span>
      </div>
    </section>
  );
}
