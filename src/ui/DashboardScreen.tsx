import { useState } from 'react';
import { formatDate } from '../domain/dates';
import { STATUS_LABELS, type CoverageReport, type GapReport, type GapStatus } from '../domain/gapCheck';
import { buildGapSummary } from '../domain/gapSummary';
import { EVENT_TYPE_LABELS, type Settings } from '../domain/types';
import type { RequirementGroup, Rulebook } from '../rules/types';

interface Props {
  settings: Settings;
  rulebook: Rulebook;
  report: GapReport;
  coverage: CoverageReport;
}

const GROUPS: RequirementGroup[] = ['Assessments', 'Procedures (DOPS)', 'Courses and exams', 'Supervisor reports'];
const ORDER: GapStatus[] = ['missing', 'behind', 'cantTell', 'onTrack', 'done', 'notNeeded'];

export const JUDGEMENT_LINE =
  'This app counts evidence against published minimums. The ARCP panel makes a professional judgement on whether the evidence is sufficient.';

export function StatusBadge({ status }: { status: GapStatus }) {
  return <span className={`badge s-${status}`}>{STATUS_LABELS[status]}</span>;
}

export function DashboardScreen({ settings, rulebook, report, coverage }: Props) {
  const [copyMsg, setCopyMsg] = useState('');
  const zeroCaps = coverage.domains.reduce((a, d) => a + d.zeroCount, 0);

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
        <div className="tile t-missing">
          <div className="num">{report.counts.missing}</div>
          <div>Missing</div>
        </div>
        <div className="tile t-behind">
          <div className="num">{report.counts.behind}</div>
          <div>Behind</div>
        </div>
        <div className="tile t-cantTell">
          <div className="num">{report.counts.cantTell}</div>
          <div>Can't tell</div>
        </div>
        <div className="tile">
          <div className="num">{zeroCaps}</div>
          <div>key capabilities with no evidence</div>
        </div>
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

      {GROUPS.map((g) => {
        const rows = report.results
          .filter((r) => r.requirement.group === g)
          .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
        if (!rows.length) return null;
        return (
          <div key={g} className="group">
            <h3>{g}</h3>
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
