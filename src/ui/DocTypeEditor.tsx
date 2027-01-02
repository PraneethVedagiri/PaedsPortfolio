import { useState } from 'react';
import {
  COUNTS_AS,
  COUNTS_AS_LABELS,
  FIELD_ROLE_HINTS,
  FIELD_ROLE_LABELS,
  FIELD_ROLES,
  type CountsAs,
  type DocTypeField,
  type DocumentType,
  type FieldRole,
  type FormPart,
} from '../import/documentTypes';

type Draft = Omit<DocumentType, 'id' | 'createdAt'>;

/**
 * Checks a document type once: its name, what it counts as, and what each heading holds.
 * With `parts`, also shows how the app split the form (headings outside the boxes, answers
 * inside). The answers are shown on this device only and are never saved in the type.
 */
export function DocTypeEditor({
  draft,
  parts,
  boxed,
  saveLabel = 'Save document type',
  onSave,
  onCancel,
  cancelLabel = 'Cancel',
}: {
  draft: Draft;
  parts?: FormPart[];
  boxed?: boolean;
  saveLabel?: string;
  onSave(d: Draft): void;
  onCancel?(): void;
  cancelLabel?: string;
}) {
  const [name, setName] = useState(draft.name);
  const [countsAs, setCountsAs] = useState<CountsAs>(draft.countsAs);
  const [fields, setFields] = useState<DocTypeField[]>(draft.fields);
  const setRole = (i: number, role: FieldRole) => setFields((fs) => fs.map((f, j) => (j === i ? { ...f, role } : f)));
  const answerOf = (label: string) => parts?.find((p) => p.label === label)?.answer;
  const noDate = !fields.some((f) => f.role === 'date');
  return (
    <div className="doctype">
      {parts && (
        <div className="doctype-found">
          <h5>What the app found in the PDF</h5>
          <p className="small muted">
            {boxed ? (
              <>
                Text <strong>outside a box</strong> is part of the form. Text <strong>inside a box</strong> is what was filled in. Only the
                form part is saved as the new type.
              </>
            ) : (
              <>No answer boxes were found in this PDF, so headings were taken from lines ending in “:” or “?”. Check them carefully.</>
            )}
          </p>
          <ol className="doctype-preview">
            {parts.slice(0, 20).map((p, i) => (
              <li key={i}>
                <span className="dt-label">{p.label}</span>
                <span className="dt-answer">{p.answer.length > 140 ? `${p.answer.slice(0, 140)}…` : p.answer || '(empty)'}</span>
              </li>
            ))}
          </ol>
          <p className="small muted">Your answers stay on this device and are never part of the type.</p>
        </div>
      )}
      <div className="doctype-form">
        <h5>{parts ? 'New document type: check it once' : 'Document type'}</h5>
        {parts && <p className="small muted">After you save, the next form like this is read by itself.</p>}
        <label className="field">
          <span className="small">Name</span>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span className="small">What kind of evidence is it?</span>
          <select value={countsAs} onChange={(e) => setCountsAs(e.target.value as CountsAs)}>
            {COUNTS_AS.map((c) => (
              <option key={c} value={c}>{COUNTS_AS_LABELS[c]}</option>
            ))}
          </select>
          <span className="small muted">For your own sorting. Entries of this kind are kept as a record; they don't count towards an ARCP minimum.</span>
        </label>
        <h6 className="small">Headings on the form ({fields.length})</h6>
        {fields.length === 0 ? (
          <p className="small warn">No headings were found. This PDF may not be a form the app can learn.</p>
        ) : (
          <ul className="doctype-fields">
            {fields.map((f, i) => {
              const a = answerOf(f.label);
              return (
                <li key={f.label} className={f.role === 'nameOrPlace' ? 'dt-name' : undefined}>
                  <span className="dt-num">{i + 1}</span>
                  <span className="dt-flabel">{f.label}</span>
                  <select aria-label={`What “${f.label}” holds`} value={f.role} onChange={(e) => setRole(i, e.target.value as FieldRole)}>
                    {FIELD_ROLES.map((r) => (
                      <option key={r} value={r}>{FIELD_ROLE_LABELS[r]}</option>
                    ))}
                  </select>
                  <span className={`dt-hint small ${f.role === 'nameOrPlace' ? 'warn' : 'muted'}`}>
                    {FIELD_ROLE_HINTS[f.role]}
                    {a && f.role === 'date' ? ` Read as “${a.slice(0, 30)}”.` : ''}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {noDate && fields.length > 0 && <p className="small warn">No field is set as the date: you will enter the date by hand for each entry.</p>}
        <p className="note small">Saved in the type: the name, the headings and what each holds. Never your answers, names or places.</p>
        <div className="row">
          <button className="primary" disabled={!name.trim() || fields.length === 0} onClick={() => onSave({ ...draft, name: name.trim(), countsAs, fields })}>
            {saveLabel}
          </button>
          {onCancel && (
            <button onClick={onCancel}>
              {cancelLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
