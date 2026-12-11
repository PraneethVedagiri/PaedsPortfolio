import { formatDate } from '../domain/dates';
import type { CoverageReport } from '../domain/gapCheck';
import { EVENT_TYPE_LABELS } from '../domain/types';
import type { Rulebook } from '../rules/types';
import { JUDGEMENT_LINE } from './DashboardScreen';

export function CapabilitiesScreen({ coverage, rulebook }: { coverage: CoverageReport; rulebook: Rulebook }) {
  return (
    <section className="panel">
      <h2>Key capabilities</h2>
      <p className="judgement">{JUDGEMENT_LINE}</p>
      <p className="muted small">
        Completed entries tagged to each core key capability, at any date. Capabilities with no evidence are highlighted.
        The capability wording still has to be copied from the{' '}
        <a href={rulebook.domainsSource.url} target="_blank" rel="noreferrer noopener">
          Core syllabus
        </a>
        , so only the codes are shown for now.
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
          <table className="list caps">
            <tbody>
              {d.capabilities.map((c) => (
                <tr key={c.key} className={c.events.length === 0 ? 'zero-row' : ''}>
                  <td>{c.key}</td>
                  <td>{c.events.length} {c.events.length === 1 ? 'item' : 'items'}</td>
                  <td className="small">
                    {c.events.map((e) => `${EVENT_TYPE_LABELS[e.type]} ${formatDate(e.date)}`).join(' · ')}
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
          <p className="small muted">These codes are on your entries but are not in the core list. They may be specialty codes or a numbering style not seen yet.</p>
          <ul>
            {coverage.unrecognised.map((u) => (
              <li key={u.code}>
                {u.code}: {u.events.length} {u.events.length === 1 ? 'item' : 'items'}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
