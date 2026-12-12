import { useState } from 'react';
import { formatDate } from '../domain/dates';
import { STATUS_LABELS, type CoverageReport, type GapReport, type GapStatus, type RequirementResult } from '../domain/gapCheck';
import { buildGapSummary } from '../domain/gapSummary';
import { EVENT_TYPE_LABELS, type Settings } from '../domain/types';
import type { RequirementGroup, Rulebook } from '../rules/types';
import type { Tab } from '../App';
import { Icon, type IconName } from './Icon';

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
/** Order of the segments in the status bar and its legend. */
const BAR: GapStatus[] = ['missing', 'behind', 'cantTell', 'onTrack', 'done'];

function daysSince(stamp: string | undefined): number | null {
  if (!stamp) return null;
  return Math.floor((Date.now() - new Date(stamp).getTime()) / 86_400_000);
}

const GROUPS: RequirementGroup[] = ['Assessments', 'Procedures (DOPS)', 'Courses and exams', 'Supervisor reports'];
const ORDER: GapStatus[] = ['missing', 'behind', 'cantTell', 'onTrack', 'done', 'notNeeded'];

export const STATUS_ICONS: Record<GapStatus, IconName> = {
  done: 'check',
  onTrack: 'clock',
  behind: 'triangle',
  missing: 'alert',
  cantTell: 'help',
  notNeeded: 'minus',
};

export const JUDGEMENT_LINE =
  'This app counts evidence against published minimums. The ARCP panel makes a professional judgement on whether the evidence is sufficient.';

export function StatusBadge({ status }: { status: GapStatus }) {
  return (
    <span className={`badge s-${status}`}>
      <Icon name={STATUS_ICONS[status]} size={12} />
      {STATUS_LABELS[status]}
    </span>
  );
}

/** Progress ring: share of applicable requirements that are done or on track. */
function Ring({ met, total }: { met: number; total: number }) {
  const c = 2 * Math.PI * 52;
  const share = total ? met / total : 0;
  return (
    <div className="ring" role="img" aria-label={`${met} of ${total} requirements met or on track`}>
      <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="52" className="ring-track" />
        <circle cx="60" cy="60" r="52" className="ring-fill" strokeDasharray={`${c * share} ${c}`} />
      </svg>
      <div className="ring-label">
        <span className="ring-num">
          {met}
          <span className="ring-of">/{total}</span>
        </span>
        <span className="ring-cap">met or on track</span>
      </div>
    </div>
  );
}

function Meter({ value, max, status }: { value: number; max: number; status?: GapStatus }) {
  const pct = max ? Math.min(100, (value / max) * 100) : 0;
  return (
    <span className={`meter ${status ? `m-${status}` : ''}`} aria-hidden="true">
      <span style={{ width: `${pct}%` }} />
    </span>
  );
}

const isMet = (r: RequirementResult) => r.status === 'done' || r.status === 'onTrack';

export function DashboardScreen({ settings, rulebook, report, coverage, hasEntries, onGo }: Props) {
  const [copyMsg, setCopyMsg] = useState('');
  const [showAllNext, setShowAllNext] = useState(false);
  const zeroCaps = coverage.domains.reduce((a, d) => a + d.zeroCount, 0);
  const totalCaps = coverage.domains.reduce((a, d) => a + d.capabilities.length, 0);
  const next = report.results
    .filter((r) => ACTIONABLE.includes(r.status))
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  const applicable = report.results.filter((r) => r.status !== 'notNeeded');
  const met = applicable.filter(isMet).length;
  const toSort = report.counts.missing + report.counts.behind;
  const days = Math.max(0, report.daysToArcp);
  const close = days <= settings.missingWindowWeeks * 7;
  const backupAge = daysSince(settings.lastBackupAt);
  const jump = (status: GapStatus) => {
    setShowAllNext(true);
    // Wait for the full list to render before moving focus to the first item of that status.
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`#next-steps [data-status="${status}"]`);
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el?.focus({ preventScroll: true });
    });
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

  const countdown = (
    <div className={`countdown ${close ? 'close' : ''}`}>
      <span className="big">{days}</span>
      <span>days to ARCP</span>
      <span className="muted small">{formatDate(settings.nextArcpDate)}</span>
    </div>
  );

  return (
    <div className="stack dashboard">
      <h2 className="page-title">
        Dashboard <span className="muted">{settings.grade} · rulebook {rulebook.trainingYear}</span>
      </h2>

      {!hasEntries ? (
        <section className="panel hero empty-hero">
          <div className="empty-icon">
            <Icon name="upload" size={40} />
          </div>
          <div>
            <h3>Start by importing your Kaizen PDF</h3>
            <p className="muted">
              Your evidence is checked against the ARCP minimums for {settings.grade} as soon as it is in. Importing the PDF
              is quickest; you can also add entries one by one.
            </p>
            <div className="row">
              <button className="primary" onClick={() => onGo('import')}>
                <Icon name="upload" /> Import your Kaizen PDF
              </button>
              <button onClick={() => onGo('entries', true)}>
                <Icon name="plus" /> Add an entry by hand
              </button>
            </div>
          </div>
          {countdown}
        </section>
      ) : (
        <section className="panel hero" aria-label="Summary">
          <Ring met={met} total={applicable.length} />
          <div className="hero-main">
            <p className="headline">
              {toSort > 0
                ? `${toSort} ${toSort === 1 ? 'thing' : 'things'} to sort before ARCP`
                : report.counts.cantTell > 0
                  ? `Nothing missing or behind; ${report.counts.cantTell} to check by hand`
                  : "You're on track for ARCP"}
            </p>
            <div className="statusbar" aria-hidden="true">
              {BAR.map((st) =>
                report.counts[st] ? <span key={st} className={`seg m-${st}`} style={{ flexGrow: report.counts[st] }} /> : null,
              )}
            </div>
            <div className="legend">
              {BAR.map((st) => {
                const n = report.counts[st];
                if (!n) return null;
                const actionable = ACTIONABLE.includes(st);
                const body = (
                  <>
                    <span className={`dot m-${st}`} /> {n} {STATUS_LABELS[st]}
                  </>
                );
                return actionable ? (
                  <button key={st} className="legend-pill" onClick={() => jump(st)} title={`Show the ${STATUS_LABELS[st].toLowerCase()} items`}>
                    {body}
                  </button>
                ) : (
                  <span key={st} className="legend-pill static">{body}</span>
                );
              })}
            </div>
            <div className="row noprint">
              <button className="primary" onClick={() => onGo('import')}>
                <Icon name="upload" /> Import updated Kaizen PDF
              </button>
              <button onClick={() => onGo('entries', true)}>
                <Icon name="plus" /> Add entry
              </button>
            </div>
          </div>
          {countdown}
        </section>
      )}

      <button className="caps-link noprint" onClick={() => onGo('capabilities')}>
        <Icon name="target" />
        <span>
          <strong>{zeroCaps}</strong> of {totalCaps} key capabilities have no evidence yet.
        </span>
        <span className="go">
          View capabilities <Icon name="arrowRight" size={16} />
        </span>
      </button>

      {report.concerns.length > 0 && (
        <div className="callout c-missing">
          <Icon name="alert" size={20} />
          <div>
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
        </div>
      )}

      {(backupAge === null || backupAge > 30) && hasEntries && (
        <div className="callout c-behind noprint">
          <Icon name="download" size={20} />
          <div className="grow">
            <strong>{backupAge === null ? 'No backup yet.' : `Last backup ${backupAge} days ago.`}</strong>{' '}
            <span className="small">Everything is kept only in this browser, so clearing browser data would lose it.</span>
          </div>
          <button onClick={() => onGo('settings')}>
            <Icon name="download" /> Back up in Settings
          </button>
        </div>
      )}

      {hasEntries && (
        <section className="panel" id="next-steps">
          <h3 className="card-title">Next steps</h3>
          {next.length === 0 ? (
            <p className="muted">Nothing is missing or behind. Keep adding evidence as you go.</p>
          ) : (
            <>
              <ul className="actions-list">
                {(showAllNext ? next : next.slice(0, NEXT_LIMIT)).map((r) => (
                  <li key={r.requirement.id} tabIndex={-1} data-status={r.status} className={`a-${r.status}`}>
                    <Icon name={STATUS_ICONS[r.status]} size={20} />
                    <div>
                      <strong>{r.requirement.label}</strong>
                      <div className="small muted">{r.reason}</div>
                    </div>
                    <StatusBadge status={r.status} />
                  </li>
                ))}
              </ul>
              <div className="row noprint small">
                {next.length > NEXT_LIMIT && (
                  <button className="link" onClick={() => setShowAllNext(!showAllNext)}>
                    {showAllNext ? 'Show fewer' : `Show all ${next.length}`}
                  </button>
                )}
                <span className="muted">Add the evidence in Kaizen and import again, or</span>
                <button className="link" onClick={() => onGo('entries', true)}>add an entry by hand</button>
              </div>
            </>
          )}
        </section>
      )}

      <h3 className="section-title">{hasEntries ? 'All requirements' : 'What will be checked'}</h3>
      <div className={`groups ${hasEntries ? '' : 'dimmed'}`}>
        {GROUPS.map((g) => {
          const all = report.results
            .filter((r) => r.requirement.group === g)
            .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
          if (!all.length) return null;
          const rows = all.filter((r) => r.status !== 'notNeeded');
          const notNeeded = all.filter((r) => r.status === 'notNeeded');
          const groupMet = rows.filter(isMet).length;
          return (
            <section key={g} className="panel group">
              <header className="group-head">
                <h3>{g}</h3>
                <span className="small muted">
                  {groupMet} of {rows.length} met or on track
                </span>
                <Meter value={groupMet} max={rows.length} status={groupMet === rows.length ? 'done' : 'onTrack'} />
              </header>
              {rows.length > 0 && (
                <table className="list reqs">
                  <thead className="visually-hidden">
                    <tr>
                      <th>Requirement</th>
                      <th>Count</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.requirement.id} className={`row-${r.status}`}>
                        <td>
                          <span className="req-name">{r.requirement.label}</span>
                          {r.requirement.confidence === 'Uncertain' && (
                            <span className="uncertain" title={r.requirement.uncertainNote}> (Uncertain)</span>
                          )}{' '}
                          <a
                            className="src noprint"
                            href={r.source.url}
                            target="_blank"
                            rel="noreferrer noopener"
                            aria-label={`RCPCH source${r.source.page ? `, page ${r.source.page}` : ''}`}
                            title={`RCPCH${r.source.page ? ` p.${r.source.page}` : ''}`}
                          >
                            <Icon name="external" size={14} />
                          </a>
                          <div className="small muted">
                            {r.reason}
                            {r.requirement.uncertainNote && <> {r.requirement.uncertainNote}</>}
                          </div>
                        </td>
                        <td className="count">{r.countText ?? ''}</td>
                        <td className="status">
                          <StatusBadge status={r.status} />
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
            </section>
          );
        })}
      </div>

      <div className="row noprint">
        <button onClick={copySummary}>Copy gap summary</button>
        <button onClick={() => window.print()}>Print</button>
        <span role="status" className="small">{copyMsg}</span>
      </div>

      <section className="about small muted">
        <Icon name="info" size={16} />
        <div>
          <strong>About these numbers.</strong> {JUDGEMENT_LINE} Data:{' '}
          {settings.lastImport
            ? `Kaizen PDF${settings.lastImport.generatedOn ? ` generated ${formatDate(settings.lastImport.generatedOn)}` : ''}, imported ${formatDate(settings.lastImport.importedAt.slice(0, 10))}, plus anything entered by hand.`
            : 'entered by hand.'}{' '}
          ARCP window {formatDate(report.window.start)} to {formatDate(report.window.end)}; {report.usedYears.toFixed(2)} of a
          whole-time year used so far. "1 per grade" is judged per ARCP window until your deanery confirms otherwise.
        </div>
      </section>
    </div>
  );
}
