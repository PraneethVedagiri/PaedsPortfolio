import { formatDate } from '../domain/dates';
import type { CoverageReport } from '../domain/gapCheck';
import { EVENT_TYPE_LABELS, GRADES, type EvidenceEvent, type Grade } from '../domain/types';
import type { Rulebook } from '../rules/types';
import { JUDGEMENT_LINE } from './DashboardScreen';

function evidenceList(events: EvidenceEvent[]) {
  return events.map((e) => `${EVENT_TYPE_LABELS[e.type]} ${formatDate(e.date)}`).join(' · ');
}

const plural = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;

export function CapabilitiesScreen({ coverage, rulebook, grade }: { coverage: CoverageReport; rulebook: Rulebook; grade?: Grade }) {
  const specialty = grade !== undefined && GRADES.indexOf(grade) >= GRADES.indexOf('ST5');
  return (
    <section className="panel">
      <h2>Key capabilities</h2>
      <p className="judgement">{JUDGEMENT_LINE}</p>
      <p className="muted small">
        Completed entries tagged to each core key capability, at any date. Capabilities with no evidence are highlighted.
        Wording from the{' '}
        <a href={rulebook.domainsSource.url} target="_blank" rel="noreferrer noopener">
          {rulebook.domainsSource.title}
        </a>
        .
      </p>
      {coverage.domains.map((d) => (
        <details key={d.number} open={d.zeroCount > 0}>
          <summary>
            <strong>
              Domain {d.number}: {d.name}
            </strong>{' '}
            <span className={d.zeroCount ? 'zero' : 'muted'}>
              {d.zeroCount === 0 ? 'all evidenced' : `${d.zeroCount} of ${d.capabilities.length} with no evidence`}
            </span>
          </summary>
          <p className="small lo">
            <strong>Learning outcome:</strong> {d.learningOutcome}
          </p>
          <table className="list caps">
            <tbody>
              {d.capabilities.map((c) => (
                <tr key={c.key} className={c.events.length === 0 ? 'zero-row' : ''}>
                  <td>{c.key}</td>
                  <td>{plural(c.events.length)}</td>
                  <td>
                    {c.text}
                    {c.parts.length > 0 && (
                      <ul className="parts small">
                        {c.parts.map((p) => (
                          <li key={p.code} className={p.events.length === 0 ? 'zero' : ''}>
                            {p.code} {p.label}: {plural(p.events.length)}
                          </li>
                        ))}
                        <li className="muted">{rulebook.subCapabilities[c.key]?.note}</li>
                      </ul>
                    )}
                    {c.events.length > 0 && <div className="small muted">{evidenceList(c.events)}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ))}
      {coverage.unrecognised.length > 0 && (
        <div className="group">
          <h3>Unrecognised codes</h3>
          <p className="small muted">
            These codes are on your entries but are not in the core list. They may be specialty codes or a numbering style
            not seen yet.
          </p>
          <ul>
            {coverage.unrecognised.map((u) => (
              <li key={u.code}>
                {u.code}: {plural(u.events.length)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {specialty && (
        <div className="group">
          <h3>Specialty level (ST5 to ST7)</h3>
          <p className="small muted">
            From the{' '}
            <a href={rulebook.specialtySource.url} target="_blank" rel="noreferrer noopener">
              {rulebook.specialtySource.title}
            </a>
            . Evidence counts for these will come once a specialty entry shows how Kaizen prints their codes.
          </p>
          {rulebook.specialtyDomains.map((d) => (
            <details key={d.number}>
              <summary>
                Domain {d.number}: {d.name}
              </summary>
              <p className="small lo">
                <strong>Learning outcome:</strong> {d.learningOutcome}
              </p>
              <ol className="small">
                {d.keyCapabilities.map((k) => (
                  <li key={k.kc}>{k.text}</li>
                ))}
              </ol>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
