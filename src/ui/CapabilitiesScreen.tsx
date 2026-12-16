import { useState } from 'react';
import { formatDate } from '../domain/dates';
import { rankExamples } from '../matcher/examples';
import type { CoverageReport } from '../domain/gapCheck';
import { EVENT_TYPE_LABELS, GRADES, type EvidenceEvent, type Grade } from '../domain/types';
import type { Rulebook } from '../rules/types';
import { JUDGEMENT_LINE } from './DashboardScreen';
import { Icon } from './Icon';

function evidenceList(events: EvidenceEvent[]) {
  return events.map((e) => `${EVENT_TYPE_LABELS[e.type]} ${formatDate(e.date)}`).join(' · ');
}

/** RCPCH example scenarios for one capability's domain, closest to the capability first. */
function Examples({ capabilityText, domain, examples }: { capabilityText: string; domain: number; examples: string[] }) {
  const [all, setAll] = useState(false);
  const ranked = rankExamples(capabilityText, examples);
  const shown = all ? ranked : ranked.slice(0, 3);
  return (
    <div className="examples small">
      <p className="muted">
        RCPCH example cases for Domain {domain}. The syllabus gives examples for the whole domain, so the ones closest
        to this capability are listed first. Use them as ideas for cases to write up.
      </p>
      <ul>
        {shown.map((x) => (
          <li key={x.text}>{x.text}</li>
        ))}
      </ul>
      {ranked.length > 3 && (
        <button className="link-button" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${ranked.length} examples`}
        </button>
      )}
    </div>
  );
}

const plural = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;

interface Props {
  coverage: CoverageReport;
  rulebook: Rulebook;
  grade?: Grade;
  onAdd?(): void;
  onImport?(): void;
}

export function CapabilitiesScreen({ coverage, rulebook, grade, onAdd, onImport }: Props) {
  const specialty = grade !== undefined && GRADES.indexOf(grade) >= GRADES.indexOf('ST5');
  const total = coverage.domains.reduce((a, d) => a + d.capabilities.length, 0);
  const zero = coverage.domains.reduce((a, d) => a + d.zeroCount, 0);
  const [openExamples, setOpenExamples] = useState<Set<string>>(new Set());
  const toggleExamples = (key: string) =>
    setOpenExamples((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const examplesFor = (n: number) => rulebook.domains.find((x) => x.number === n)?.illustrations ?? [];
  return (
    <div className="stack">
      <h2 className="page-title">
        Key capabilities <span className="muted">{total - zero} of {total} evidenced</span>
      </h2>
      <section className="panel">
        <div className="row spread">
          <p className="muted small grow">
            Completed entries tagged to each core key capability, at any date. Wording from the{' '}
            <a href={rulebook.domainsSource.url} target="_blank" rel="noreferrer noopener">
              {rulebook.domainsSource.title}
            </a>
            .
          </p>
          {onAdd && (
            <div className="row noprint">
              {onImport && (
                <button onClick={onImport}>
                  <Icon name="upload" /> Import PDF
                </button>
              )}
              <button className="primary" onClick={onAdd}>
                <Icon name="plus" /> Add evidence
              </button>
            </div>
          )}
        </div>
        <div className="domain-grid">
          {coverage.domains.map((d) => {
            const have = d.capabilities.length - d.zeroCount;
            const cls = d.zeroCount === 0 ? 'done' : have === 0 ? 'missing' : 'behind';
            return (
              <a key={d.number} className="domain-card" href={`#domain-${d.number}`}
                onClick={(e) => {
                  e.preventDefault();
                  const el = document.getElementById(`domain-${d.number}`) as HTMLDetailsElement | null;
                  if (el) {
                    el.open = true;
                    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }
                }}>
                <span className="small muted">Domain {d.number}</span>
                <strong>{d.name}</strong>
                <span className="small">
                  {have} of {d.capabilities.length} evidenced
                </span>
                <span className={`meter m-${cls}`} aria-hidden="true">
                  <span style={{ width: `${(have / Math.max(1, d.capabilities.length)) * 100}%` }} />
                </span>
              </a>
            );
          })}
        </div>
        <p className="judgement small">{JUDGEMENT_LINE}</p>
      </section>
      <section className="panel">
      {coverage.domains.map((d) => (
        <details key={d.number} id={`domain-${d.number}`} className="domain">
          <summary>
            <strong>
              Domain {d.number}: {d.name}
            </strong>{' '}
            <span className={d.zeroCount ? 'gap-note' : 'muted'}>
              {d.zeroCount === 0 ? 'all evidenced' : `${d.zeroCount} of ${d.capabilities.length} with no evidence`}
            </span>
          </summary>
          <p className="small lo">
            <strong>Learning outcome:</strong> {d.learningOutcome}
          </p>
          <table className="list caps">
            <tbody>
              {d.capabilities.map((c) => (
                <tr key={c.key}>
                  <td><code className="code">{c.key}</code></td>
                  <td>
                    {c.events.length === 0 ? (
                      <span className="ev none"><span className="ring-dot" /> No evidence</span>
                    ) : (
                      <span className="ev has"><span className="fill-dot" /> {plural(c.events.length)}</span>
                    )}
                  </td>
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
                    {examplesFor(d.number).length > 0 && (
                      <button
                        className="link-button small noprint"
                        aria-expanded={openExamples.has(c.key)}
                        onClick={() => toggleExamples(c.key)}
                      >
                        {openExamples.has(c.key) ? 'Hide examples' : 'View examples'}
                      </button>
                    )}
                    {openExamples.has(c.key) && (
                      <Examples capabilityText={c.text} domain={d.number} examples={examplesFor(d.number)} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ))}
      </section>
      {coverage.unrecognised.length > 0 && (
        <div className="panel">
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
        <div className="panel">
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
              {(d.illustrations?.length ?? 0) > 0 && (
                <details className="examples small">
                  <summary>View examples ({d.illustrations!.length})</summary>
                  <ul>
                    {d.illustrations!.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </details>
              )}
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
