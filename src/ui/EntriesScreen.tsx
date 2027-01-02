import { useEffect, useRef, useState } from 'react';
import { DateInput } from './DateInput';
import { ErrorSummary, type Problem } from './ErrorSummary';
import { extractCodes } from '../domain/capabilities';
import { formatDate, isValidIsoDate, todayIso } from '../domain/dates';
import {
  COURSE_LABELS,
  COURSE_TYPES,
  EVENT_TYPE_LABELS,
  EVENT_TYPES,
  EXAM_LABELS,
  EXAM_TYPES,
  MANDATORY_PROCEDURES,
  PROCEDURE_LABELS,
  type Course,
  type CourseType,
  type EvidenceEvent,
  type EventStatus,
  type EventType,
  type Exam,
  type ExamType,
  type MandatoryProcedure,
  type PortfolioRecord,
  type TriState,
  eventTypeLabel,
} from '../domain/types';
import type { Rulebook } from '../rules/types';
import { newId, nowStamp } from '../storage/storage';
import { learn, type Learning } from '../matcher/matcher';
import { SuggestPanel } from './SuggestPanel';
import { Icon } from './Icon';

interface Props {
  records: PortfolioRecord[];
  rulebook: Rulebook;
  learning: Learning;
  allowList: string[];
  onLearn(learning: Learning): Promise<void>;
  onSave(r: PortfolioRecord): Promise<void>;
  onDelete(id: string): Promise<void>;
  /** Open a new assessment form straight away (from the Dashboard). */
  startAdding?: boolean;
  /** Reports whether an open form has unsaved changes. */
  onDirtyChange?(dirty: boolean): void;
  /** Called after a save when the form was opened from another screen, to go back there. */
  onSaved?(what: string): void;
}

function describe(r: PortfolioRecord): string {
  if (r.kind === 'course') return COURSE_LABELS[r.course];
  if (r.kind === 'exam') return EXAM_LABELS[r.exam];
  let s = eventTypeLabel(r);
  if (r.type === 'DOPS' && r.dops) s += r.dops.mandatory && r.dops.procedure ? `: ${PROCEDURE_LABELS[r.dops.procedure]}` : ' (optional)';
  return s;
}

function dateOf(r: PortfolioRecord): string {
  return r.kind === 'event' ? r.date : r.kind === 'course' ? r.datePassed : r.date ?? '';
}

export function EntriesScreen({ records, rulebook, learning, allowList, onLearn, onSave, onDelete, startAdding, onDirtyChange, onSaved }: Props) {
  const [editing, setEditing] = useState<PortfolioRecord | null>(null);
  const [adding, setAdding] = useState<'event' | 'course' | 'exam' | null>(startAdding ? 'event' : null);
  // The last deleted entry, kept for a few seconds so it can be put back.
  const [deleted, setDeleted] = useState<PortfolioRecord | null>(null);
  const [savedMsg, setSavedMsg] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const sorted = [...records].sort((a, b) => dateOf(b).localeCompare(dateOf(a)));

  const remove = (r: PortfolioRecord) => {
    void onDelete(r.id);
    setDeleted(r);
    setSavedMsg('');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDeleted(null), 10_000);
  };
  const undo = async () => {
    if (!deleted) return;
    clearTimeout(timer.current);
    await onSave(deleted);
    setDeleted(null);
    setSavedMsg('Entry put back.');
  };

  if (editing || adding) {
    const close = () => {
      onDirtyChange?.(false);
      setEditing(null);
      setAdding(null);
    };
    return (
      <EntryForm
        initial={editing ?? newRecord(adding!)}
        rulebook={rulebook}
        learning={learning}
        allowList={allowList}
        onCancel={close}
        onDirtyChange={onDirtyChange}
        onDelete={
          editing
            ? () => {
                remove(editing);
                close();
              }
            : undefined
        }
        onSave={async (r, matchedText) => {
          await onSave(r);
          // The trainee confirmed these links for this text: remember its words for next time.
          if (matchedText && r.kind === 'event' && r.capabilityCodes.length) {
            const codes = [...new Set(r.capabilityCodes.flatMap((c) => extractCodes(c).map((p) => p.key)))];
            await onLearn(learn(learning, matchedText, codes));
          }
          setSavedMsg(`Saved: ${describe(r)}, ${formatDate(dateOf(r))}.`);
          setDeleted(null);
          close();
          if (onSaved && adding) onSaved(`${describe(r)}, ${formatDate(dateOf(r))}`);
        }}
      />
    );
  }

  return (
    <section className="panel">
      <div className="row spread">
        <h2 className="grow">
          Entries <span className="muted">{records.length}</span>
        </h2>
        <button className="primary" onClick={() => setAdding('event')}><Icon name="plus" /> Add assessment or report</button>
        <button onClick={() => setAdding('course')}><Icon name="plus" /> Add course</button>
        <button onClick={() => setAdding('exam')}><Icon name="plus" /> Add exam</button>
      </div>
      <p className="muted small">
        <Icon name="shield" size={14} /> Only the type, date, status and capability codes are kept. Do not type names,
        places or case details anywhere.
      </p>
      <p role="status" className="small">
        {deleted ? (
          <>
            Deleted: {describe(deleted)}, {formatDate(dateOf(deleted))}.{' '}
            <button className="link" onClick={undo}>Undo</button>
          </>
        ) : (
          savedMsg
        )}
      </p>
      {sorted.length === 0 ? (
        <div className="empty-state-box">
          <Icon name="list" size={40} />
          <p>
            <strong>No entries yet.</strong> Import your Kaizen PDF, or add entries with the buttons above.
          </p>
        </div>
      ) : (
        <table className="list">
          <thead>
            <tr>
              <th>Date</th>
              <th>Entry</th>
              <th>Details</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.id}>
                <td>{formatDate(dateOf(r))}</td>
                <td>
                  <span className="type-tag">{describe(r)}</span>
                </td>
                <td className="small">{details(r)}</td>
                <td className="actions">
                  <button className="link" onClick={() => setEditing(r)} aria-label={`Edit ${describe(r)}, ${formatDate(dateOf(r))}`}>
                    <Icon name="pencil" size={16} /> Edit
                  </button>
                  <button className="link danger" onClick={() => remove(r)} aria-label={`Delete ${describe(r)}, ${formatDate(dateOf(r))}`}>
                    <Icon name="trash" size={16} /> Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function details(r: PortfolioRecord): React.ReactNode {
  if (r.kind === 'course') return r.expiryDate ? `Expires ${formatDate(r.expiryDate)}` : 'No expiry entered';
  if (r.kind === 'exam') return r.passed ? 'Passed' : 'Not passed';
  const bits: string[] = [];
  if (r.status !== 'completed') bits.push(r.status === 'draft' ? 'Draft' : 'Requested');
  if (r.dops) bits.push(r.dops.competentUnsupervised ? 'Competent unsupervised' : 'Not yet competent unsupervised');
  if (r.dops?.simulated) bits.push('Simulated');
  if (r.msf) bits.push(`${r.msf.responses} responses${r.msf.closed ? '' : ', open'}`);
  return (
    <div className="tags">
      {r.origin === 'pdf' && <span className="tag brand">From PDF</span>}
      {r.significantConcerns && <span className="badge s-missing">Concerns raised</span>}
      {bits.length > 0 && <span>{bits.join(' · ')}</span>}
      {r.capabilityCodes.map((c) => (
        <code key={c} className="code">{c}</code>
      ))}
    </div>
  );
}

function newRecord(kind: 'event' | 'course' | 'exam'): PortfolioRecord {
  const base = { id: newId(), updatedAt: nowStamp() };
  if (kind === 'course') return { ...base, kind, course: 'NLS', datePassed: todayIso() } as Course;
  if (kind === 'exam') return { ...base, kind, exam: 'FOP', passed: true, date: todayIso() } as Exam;
  return {
    ...base,
    kind: 'event',
    type: 'CBD',
    date: todayIso(),
    status: 'completed',
    capabilityCodes: [],
    significantConcerns: false,
    assessorIsConsultant: 'unknown',
  } as EvidenceEvent;
}

interface FormProps {
  initial: PortfolioRecord;
  rulebook: Rulebook;
  learning: Learning;
  allowList: string[];
  onSave(r: PortfolioRecord, matchedText?: string): Promise<void>;
  onCancel(): void;
  onDelete?(): void;
  onDirtyChange?(dirty: boolean): void;
}

function TriSelect({ value, onChange, label }: { value: TriState; onChange(v: TriState): void; label: string }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value as TriState)}>
        <option value="unknown">Not sure</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </select>
    </label>
  );
}

function EntryForm({ initial, rulebook, learning, allowList, onSave, onCancel, onDelete, onDirtyChange }: FormProps) {
  const [r, setR] = useState<PortfolioRecord>(initial);
  const [paste, setPaste] = useState('');
  const [matchedText, setMatchedText] = useState<string>();
  const [submitted, setSubmitted] = useState(false);
  const problems: Problem[] = [];
  const dirty = r !== initial || paste !== '';
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  if (r.kind === 'event' && !isValidIsoDate(r.date)) problems.push({ field: 'entry-date', text: 'Enter the date.' });
  if (r.kind === 'course' && !isValidIsoDate(r.datePassed)) problems.push({ field: 'entry-date', text: 'Enter the date passed.' });
  if (r.kind === 'course' && r.expiryDate && !isValidIsoDate(r.expiryDate)) problems.push({ field: 'entry-expiry', text: 'The expiry date is not valid.' });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!problems.length) await onSave(r, matchedText);
  };

  return (
    <form className="panel" onSubmit={save} noValidate>
      <button type="button" className="link back" onClick={onCancel}>
        <Icon name="arrowLeft" size={16} /> All entries
      </button>
      <h2>
        {onDelete ? 'Edit ' : 'Add '}
        {r.kind === 'course' ? 'course' : r.kind === 'exam' ? 'exam' : 'assessment or report'}
      </h2>
      <ErrorSummary problems={submitted ? problems : []} />
      {r.kind === 'event' && (
        <EventFields
          ev={r}
          set={setR}
          rulebook={rulebook}
          paste={paste}
          setPaste={setPaste}
          learning={learning}
          allowList={allowList}
          onCheckedText={setMatchedText}
        />
      )}
      {r.kind === 'course' && (
        <div className="grid2">
          <label>
            Course
            <select value={r.course} onChange={(e) => setR({ ...r, course: e.target.value as CourseType })}>
              {COURSE_TYPES.map((c) => (
                <option key={c} value={c}>{COURSE_LABELS[c]}</option>
              ))}
            </select>
          </label>
          <label>
            Date passed
            <DateInput id="entry-date" value={r.datePassed} onChange={(e) => setR({ ...r, datePassed: e.target.value })} required />
          </label>
          <label>
            Expiry date (from your certificate; blank if none)
            <DateInput id="entry-expiry" value={r.expiryDate ?? ''} onChange={(e) => setR({ ...r, expiryDate: e.target.value || undefined })} />
          </label>
        </div>
      )}
      {r.kind === 'exam' && (
        <div className="grid2">
          <label>
            Exam
            <select value={r.exam} onChange={(e) => setR({ ...r, exam: e.target.value as ExamType })}>
              {EXAM_TYPES.map((x) => (
                <option key={x} value={x}>{EXAM_LABELS[x]}</option>
              ))}
            </select>
          </label>
          <label>
            Result
            <select value={r.passed ? 'yes' : 'no'} onChange={(e) => setR({ ...r, passed: e.target.value === 'yes' })}>
              <option value="yes">Passed</option>
              <option value="no">Not passed yet</option>
            </select>
          </label>
          <label>
            Date
            <DateInput value={r.date ?? ''} onChange={(e) => setR({ ...r, date: e.target.value || undefined })} />
          </label>
        </div>
      )}
      <div className="row sticky-actions">
        <button type="submit" className="primary">Save entry</button>
        <button type="button" onClick={onCancel}>Cancel</button>
        {onDelete && (
          <button type="button" className="danger push-right" onClick={onDelete}>
            Delete entry
          </button>
        )}
      </div>
    </form>
  );
}

function EventFields({
  ev,
  set,
  rulebook,
  paste,
  setPaste,
  learning,
  allowList,
  onCheckedText,
}: {
  ev: EvidenceEvent;
  set(e: EvidenceEvent): void;
  rulebook: Rulebook;
  paste: string;
  setPaste(s: string): void;
  learning: Learning;
  allowList: string[];
  onCheckedText(text: string): void;
}) {
  const setType = (type: EventType) => {
    const next: EvidenceEvent = { ...ev, type };
    if (type === 'DOPS' && !next.dops) next.dops = { mandatory: true, procedure: 'LUMBAR_PUNCTURE', competentUnsupervised: false, simulated: false };
    if (type !== 'DOPS') delete next.dops;
    if (type === 'MSF' && !next.msf) next.msf = { closed: true, responses: 0, compositionOk: 'unknown' };
    if (type !== 'MSF') delete next.msf;
    set(next);
  };
  const toggleCode = (code: string, on: boolean) => {
    // Remove by matching key, so "DO3 CLO3 KC3.3" is removed by unticking "DO3 CLO3 KC3".
    // Unticking a whole capability also removes its parts; a part only removes itself.
    const parsed = extractCodes(code)[0];
    const isPart = parsed?.sub !== undefined;
    const kept = ev.capabilityCodes.filter((c) => c !== code && (isPart || extractCodes(c)[0]?.key !== parsed?.key));
    set({ ...ev, capabilityCodes: on ? [...kept, code] : kept });
  };
  const addPasted = () => {
    // Only the codes are kept from whatever was pasted; any other text is thrown away.
    const codes = new Set([...ev.capabilityCodes, ...extractCodes(paste).map((c) => c.raw)]);
    set({ ...ev, capabilityCodes: [...codes] });
    setPaste('');
  };
  const selectedKeys = new Set(ev.capabilityCodes.flatMap((c) => extractCodes(c).filter((p) => p.sub === undefined).map((p) => p.key)));
  const linkedDomains = new Set(ev.capabilityCodes.flatMap((c) => extractCodes(c).map((p) => p.domain)));

  return (
    <>
      <div className="grid2">
        <label>
          Type
          <select value={ev.type} onChange={(e) => setType(e.target.value as EventType)}>
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>{EVENT_TYPE_LABELS[t]}</option>
            ))}
          </select>
        </label>
        <label>
          Date
          <DateInput id="entry-date" value={ev.date} onChange={(e) => set({ ...ev, date: e.target.value })} required />
        </label>
        <label>
          Status
          <select value={ev.status} onChange={(e) => set({ ...ev, status: e.target.value as EventStatus })}>
            <option value="completed">Completed</option>
            <option value="draft">Draft</option>
            <option value="requested">Requested</option>
          </select>
        </label>
        <TriSelect label="Assessor was a consultant or senior SAS doctor" value={ev.assessorIsConsultant} onChange={(v) => set({ ...ev, assessorIsConsultant: v })} />
        <label className="check">
          <input type="checkbox" checked={ev.significantConcerns} onChange={(e) => set({ ...ev, significantConcerns: e.target.checked })} />
          Assessor raised significant concerns to discuss with the educational supervisor
        </label>
      </div>

      {ev.texts && ev.texts.length > 0 && (
        <fieldset>
          <legend>Text from the PDF (kept on this device only)</legend>
          {ev.texts.map((t, i) => (
            <p key={i} className="small">
              <strong>{t.label}:</strong> {t.text}
            </p>
          ))}
          <button type="button" className="link danger" onClick={() => set({ ...ev, texts: [] })}>
            Remove this text
          </button>
        </fieldset>
      )}

      {ev.dops && (
        <fieldset>
          <legend>DOPS</legend>
          <div className="grid2">
            <label>
              Mandatory or optional
              <select
                value={ev.dops.mandatory ? 'mandatory' : 'optional'}
                onChange={(e) => set({ ...ev, dops: { ...ev.dops!, mandatory: e.target.value === 'mandatory' } })}
              >
                <option value="mandatory">Mandatory</option>
                <option value="optional">Optional</option>
              </select>
            </label>
            {ev.dops.mandatory && (
              <label>
                Procedure
                <select
                  value={ev.dops.procedure}
                  onChange={(e) => set({ ...ev, dops: { ...ev.dops!, procedure: e.target.value as MandatoryProcedure } })}
                >
                  {MANDATORY_PROCEDURES.map((p) => (
                    <option key={p} value={p}>{PROCEDURE_LABELS[p]}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              DOPS capability indicator
              <select
                value={ev.dops.competentUnsupervised ? 'yes' : 'no'}
                onChange={(e) => set({ ...ev, dops: { ...ev.dops!, competentUnsupervised: e.target.value === 'yes' } })}
              >
                <option value="yes">Competent to perform unsupervised</option>
                <option value="no">Any lower rating</option>
              </select>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={ev.dops.simulated}
                onChange={(e) => set({ ...ev, dops: { ...ev.dops!, simulated: e.target.checked } })}
              />
              Done in simulation
            </label>
          </div>
        </fieldset>
      )}

      {ev.msf && (
        <fieldset>
          <legend>MSF</legend>
          <div className="grid2">
            <label>
              Number of responses
              <input
                type="number"
                min={0}
                value={ev.msf.responses}
                onChange={(e) => set({ ...ev, msf: { ...ev.msf!, responses: Number(e.target.value) } })}
              />
            </label>
            <label>
              Open or closed
              <select
                value={ev.msf.closed ? 'closed' : 'open'}
                onChange={(e) => set({ ...ev, msf: { ...ev.msf!, closed: e.target.value === 'closed' } })}
              >
                <option value="closed">Closed</option>
                <option value="open">Still open</option>
              </select>
            </label>
            <TriSelect
              label="Respondents include your ES or CS and at least 2 other consultants"
              value={ev.msf.compositionOk}
              onChange={(v) => set({ ...ev, msf: { ...ev.msf!, compositionOk: v } })}
            />
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend>Key capabilities linked in Kaizen</legend>
        <p className="muted small">
          Kaizen suggests 2 to 3 capabilities from at most 2 domains.
          {linkedDomains.size > 2 && <strong> This entry links {linkedDomains.size} domains.</strong>}
        </p>
        <SuggestPanel
          ev={ev}
          rulebook={rulebook}
          learning={learning}
          allowList={allowList}
          selectedKeys={selectedKeys}
          onAdd={(code) => toggleCode(code, true)}
          onCheckedText={onCheckedText}
        />
        <div className="row">
          <input
            type="text"
            aria-label="Paste capability codes"
            placeholder="Paste codes, e.g. DO4 CLO4 KC2, DO3 CLO3 KC3.3"
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
          />
          <button type="button" onClick={addPasted} disabled={!extractCodes(paste).length}>Add codes</button>
        </div>
        {ev.capabilityCodes.length > 0 && (
          <p className="chips">
            {ev.capabilityCodes.map((c) => (
              <button type="button" key={c} className="chip" onClick={() => toggleCode(c, false)} title="Remove">
                {c} ×
              </button>
            ))}
          </p>
        )}
        <details className="all-caps">
          <summary>Choose from all capabilities</summary>
        {rulebook.domains.map((d) => (
          <details key={d.number}>
            <summary>
              Domain {d.number}: {d.name}
            </summary>
            <p className="small muted lo">{d.learningOutcome}</p>
            <div className="codes">
              {d.keyCapabilities.map(({ kc, text }) => {
                const code = `DO${d.number} CLO${d.number} KC${kc}`;
                const parts = rulebook.subCapabilities[code]?.items ?? [];
                return (
                  <div key={code}>
                    <label className="check kc">
                      <input type="checkbox" checked={selectedKeys.has(code)} onChange={(e) => toggleCode(code, e.target.checked)} />
                      <span>
                        <strong>{code}</strong> {text}
                      </span>
                    </label>
                    {parts.map((p) => {
                      const partCode = `${code}.${p.sub}`;
                      return (
                        <label key={partCode} className="check kc part">
                          <input type="checkbox" checked={ev.capabilityCodes.includes(partCode)} onChange={(e) => toggleCode(partCode, e.target.checked)} />
                          <span>
                            <strong>{partCode}</strong> {p.label}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </details>
        ))}
        </details>
      </fieldset>
    </>
  );
}
