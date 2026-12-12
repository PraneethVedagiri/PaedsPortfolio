import { useMemo, useState } from 'react';
import { recommended, suggest, type Learning } from '../matcher/matcher';
import { applyDecisions, detect, type Decision } from '../privacy/guard';
import type { EvidenceEvent } from '../domain/types';
import type { Rulebook } from '../rules/types';

interface Props {
  ev: EvidenceEvent;
  rulebook: Rulebook;
  learning: Learning;
  allowList: string[];
  selectedKeys: Set<string>;
  onAdd(code: string): void;
  /** Reports the checked text the suggestions came from, so confirmed links can be learned. */
  onCheckedText(text: string): void;
}

/** Workflow 2: suggests key capabilities from a write-up. The text is checked by the guard
 * first, and the matcher only ever reads the checked version. A typed summary is not saved. */
export function SuggestPanel({ ev, rulebook, learning, allowList, selectedKeys, onAdd, onCheckedText }: Props) {
  const strict = ev.type === 'SAFEGUARDING_CBD';
  const stored = (ev.texts ?? []).map((t) => t.text).join('\n');
  const [draft, setDraft] = useState('');
  const findings = useMemo(() => detect(draft, { allowList, strict }), [draft, allowList, strict]);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [readTick, setReadTick] = useState(false);

  const keyOf = (i: number) => `${findings[i].start}:${findings[i].text}`;
  const allDecided = findings.every((_, i) => decisions[keyOf(i)]);
  const draftReady = draft.trim() !== '' && allDecided && (!strict || readTick);
  const checkedDraft = draftReady ? applyDecisions(draft, findings, findings.map((_, i) => decisions[keyOf(i)])) : '';
  // Stored PDF text has already been through the guard on import.
  const source = [stored, checkedDraft].filter(Boolean).join('\n');

  const suggestions = useMemo(() => (source ? suggest(rulebook, source, { learning }) : []), [rulebook, source, learning]);
  const rec = new Set(recommended(suggestions).map((s) => s.code));

  return (
    <details className="suggest">
      <summary>Suggest capabilities from the write-up</summary>
      <p className="small muted">
        Runs on this device only. {stored ? 'Uses the text imported from the PDF, plus anything you add below. ' : ''}
        A summary typed here is checked for names and places first, and is not saved.
      </p>
      <textarea
        aria-label="Write-up to match"
        rows={3}
        placeholder="Optional: paste or type a short, de-identified summary of the case"
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setReadTick(false);
        }}
      />
      {findings.length > 0 && (
        <div className="small">
          <strong>Check before matching:</strong>
          {findings.map((f, i) => (
            <div key={keyOf(i)} className="row finding">
              <span>
                “{f.text}”: {f.reason}
              </span>
              <button type="button" className={decisions[keyOf(i)] === 'redact' ? 'chip on' : 'chip'} onClick={() => setDecisions({ ...decisions, [keyOf(i)]: 'redact' })}>
                Redact
              </button>
              <button type="button" className={decisions[keyOf(i)] === 'allow' ? 'chip on' : 'chip'} onClick={() => setDecisions({ ...decisions, [keyOf(i)]: 'allow' })}>
                Not identifying
              </button>
            </div>
          ))}
        </div>
      )}
      {strict && draft.trim() && (
        <label className="check small">
          <input type="checkbox" checked={readTick} onChange={(e) => setReadTick(e.target.checked)} />
          I have read this safeguarding text and it does not identify anyone
        </label>
      )}
      {suggestions.length === 0 ? (
        <p className="small muted">
          {source
            ? 'No suggestions for this text.'
            : draft.trim()
              ? `Choose Redact or Not identifying for each highlighted word${strict ? ', and tick the safeguarding confirmation,' : ''} to see suggestions.`
              : 'Add some text to see suggestions.'}
        </p>
      ) : (
        <ol className="suggestions">
          {suggestions.map((s) => (
            <li key={s.code}>
              <div className="row">
                <strong>{s.code}</strong>
                {rec.has(s.code) && <span className="badge s-done">Recommended</span>}
                {selectedKeys.has(s.code) ? (
                  <span className="small muted">Linked</span>
                ) : (
                  <button
                    type="button"
                    className="chip"
                    onClick={() => {
                      onCheckedText(source);
                      onAdd(s.code);
                    }}
                  >
                    Add
                  </button>
                )}
              </div>
              <div className="small">{s.text}</div>
              <div className="small muted">Matched: {s.matched.slice(0, 8).join(', ')}</div>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}
