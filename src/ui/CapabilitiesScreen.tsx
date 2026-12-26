import { useState } from 'react';
import { formatDate } from '../domain/dates';
import type { CoverageReport } from '../domain/gapCheck';
import { EVENT_TYPE_LABELS, GRADES, type EvidenceEvent, type Grade } from '../domain/types';
import { examplesForCapability } from '../rules/syllabus-illustration-map';
import type { Rulebook, SyllabusDomain } from '../rules/types';
import { JUDGEMENT_LINE } from './DashboardScreen';
import { Icon } from './Icon';

function evidenceList(events: EvidenceEvent[]) {
  return events.map((e) => `${EVENT_TYPE_LABELS[e.type]} ${formatDate(e.date)}`).join(' · ');
}

/** RCPCH example cases that reflect one key capability, with the rest of the domain's behind a button. */
function Examples({ domain, matched, others }: { domain: number; matched: string[]; others: string[] }) {
  const [all, setAll] = useState(false);
  return (
    <div className="examples small">
      {matched.length > 0 ? (
        <>
          <p className="muted">RCPCH example cases for this capability. Use them as ideas for cases to write up.</p>
          <ul>
            {matched.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </>
      ) : (
        <p className="muted">The RCPCH syllabus has no example case written for this capability.</p>
      )}
      {others.length > 0 && (
        <>
          <button className="link-button" onClick={() => setAll(!all)}>
            {all ? 'Hide other examples' : `Show the other ${others.length} examples for Domain ${domain}`}
          </button>
          {all && (
            <>
              <p className="muted">These are for other capabilities in Domain {domain}, or for the domain as a whole.</p>
              <ul>
                {others.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </>
          )}
        </>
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
  const examplesFor = (n: number, kc: number) => {
    const d = rulebook.domains.find((x) => x.number === n);
    return examplesForCapability(d?.illustrations ?? [], d?.illustrationKcs, kc);
  };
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
                    {(() => {
                      const ex = examplesFor(d.number, c.kc);
                      if (ex.matched.length + ex.others.length === 0) return null;
                      const open = openExamples.has(c.key);
                      return (
                        <div>
                          <button
                            className="link-button small noprint"
                            aria-expanded={open}
                            onClick={() => toggleExamples(c.key)}
                          >
                            {open ? 'Hide examples' : ex.matched.length > 0 ? `View examples (${ex.matched.length})` : 'View examples'}
                          </button>
                          {open && <Examples domain={d.number} {...ex} />}
                        </div>
                      );
                    })()}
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
                  <li key={k.kc}>
                    {k.text}
                    <SpecialtyExamples domain={d} kc={k.kc} />
                  </li>
                ))}
              </ol>
              <DomainWideExamples domain={d} />
            </details>
          ))}
        </div>
      )}
    </div>
  );
}

/** Specialty level: the RCPCH examples for one capability, folded away. */
function SpecialtyExamples({ domain, kc }: { domain: SyllabusDomain; kc: number }) {
  const { matched } = examplesForCapability(domain.illustrations ?? [], domain.illustrationKcs, kc);
  if (matched.length === 0) return null;
  return (
    <details className="examples small">
      <summary>View examples ({matched.length})</summary>
      <ul>
        {matched.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </details>
  );
}

/** Specialty level: RCPCH examples that speak to the learning outcome rather than one capability. */
function DomainWideExamples({ domain }: { domain: SyllabusDomain }) {
  const general = (domain.illustrations ?? []).filter((_, i) => (domain.illustrationKcs?.[i]?.length ?? 0) === 0);
  if (general.length === 0) return null;
  return (
    <details className="examples small">
      <summary>Examples for the whole domain ({general.length})</summary>
      <ul>
        {general.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </details>
  );
}
