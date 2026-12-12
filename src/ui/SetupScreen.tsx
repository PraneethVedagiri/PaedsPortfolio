import { useState } from 'react';
import { Icon } from './Icon';
import { ErrorSummary, FieldError, type Problem } from './ErrorSummary';
import { formatDate, isValidIsoDate } from '../domain/dates';
import { GRADES, type DateRange, type Grade, type LtftPeriod, type Settings } from '../domain/types';
import { rulebookFor } from '../rules';
import { newId, nowStamp } from '../storage/storage';

interface Props {
  settings: Settings | null;
  onSave(s: Settings): Promise<void>;
  /** First run: a welcome page on its own. */
  welcome?: boolean;
}

function blank(): Settings {
  return {
    id: 'settings',
    updatedAt: nowStamp(),
    grade: 'ST2',
    gradeStartDate: '',
    ltftPercent: 100,
    ltftPeriods: [],
    oopPeriods: [],
    lastArcpDate: undefined,
    nextArcpDate: '',
    cctDate: undefined,
    missingWindowWeeks: 8,
  };
}

export function SetupScreen({ settings, onSave, welcome }: Props) {
  const [s, setS] = useState<Settings>(settings ?? blank());
  const [msg, setMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS({ ...s, [k]: v });
  const { rulebook, fallback } = rulebookFor(isValidIsoDate(s.nextArcpDate) ? s.nextArcpDate : undefined);

  const problems: Problem[] = [];
  if (!isValidIsoDate(s.gradeStartDate)) problems.push({ field: 'setup-start', text: 'Enter the date you started this grade.' });
  if (!isValidIsoDate(s.nextArcpDate)) problems.push({ field: 'setup-next', text: 'Enter your next ARCP date.' });
  if (s.lastArcpDate && s.nextArcpDate && s.lastArcpDate >= s.nextArcpDate) problems.push({ field: 'setup-last', text: 'The last ARCP must be before the next one.' });
  if (!(s.ltftPercent > 0 && s.ltftPercent <= 100)) problems.push({ field: 'setup-ltft', text: 'LTFT percentage must be between 1 and 100.' });
  const badPeriod = [...s.ltftPeriods, ...s.oopPeriods].find((p) => !isValidIsoDate(p.from) || !isValidIsoDate(p.to) || p.from > p.to);
  if (badPeriod) problems.push({ field: `period-${badPeriod.id}`, text: 'Every period needs a start date on or before its end date.' });
  const shown = submitted ? problems : [];
  const errorFor = (field: string) => shown.find((p) => p.field === field)?.text;
  const fieldProps = (field: string) => ({ id: field, 'aria-invalid': errorFor(field) ? true : undefined });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setMsg('');
    if (problems.length) return;
    await onSave({ ...s, lastArcpDate: s.lastArcpDate || undefined, cctDate: s.cctDate || undefined });
    setMsg('Saved.');
  }

  const updatePeriod = <T extends DateRange>(list: T[], i: number, patch: Partial<T>) =>
    list.map((p, j) => (j === i ? { ...p, ...patch } : p));

  return (
    <form className="panel" onSubmit={save} noValidate>
      {welcome ? (
        <>
          <div className="welcome-head">
            <span className="logo big">
              <Icon name="logo" size={28} />
            </span>
            <div>
              <h2>Welcome to Paeds Portfolio</h2>
              <p className="muted">
                Tell us your grade and ARCP dates, and the app will check your evidence against the ARCP minimums. Takes
                about a minute. Everything stays on this device.
              </p>
            </div>
          </div>
        </>
      ) : (
        <>
          <h3 className="card-title with-icon">
            <span className="icon-circle">
              <Icon name="sliders" size={18} />
            </span>
            Your training
          </h3>
          <p className="muted">These details decide which requirements apply and how pace is worked out.</p>
        </>
      )}
      <ErrorSummary problems={shown} />

      <h3 className="form-group-title">Your grade</h3>
      <div className="grid3">
        <label>
          Grade
          <select value={s.grade} onChange={(e) => set('grade', e.target.value as Grade)}>
            {GRADES.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <label>
          Date you started this grade
          <input type="date" {...fieldProps('setup-start')} value={s.gradeStartDate} onChange={(e) => set('gradeStartDate', e.target.value)} required />
          <FieldError text={errorFor('setup-start')} />
        </label>
        <label>
          LTFT percentage
          <span className="hint">100 is full time</span>
          <input type="number" {...fieldProps('setup-ltft')} min={1} max={100} value={s.ltftPercent} onChange={(e) => set('ltftPercent', Number(e.target.value))} />
        </label>
      </div>
      <h3 className="form-group-title">ARCP dates</h3>
      <div className="grid3">
        <label>
          Last ARCP date
          <span className="hint">Leave blank if none in this grade</span>
          <input type="date" {...fieldProps('setup-last')} value={s.lastArcpDate ?? ''} onChange={(e) => set('lastArcpDate', e.target.value || undefined)} />
          <FieldError text={errorFor('setup-last')} />
        </label>
        <label>
          Next ARCP date
          <input type="date" {...fieldProps('setup-next')} value={s.nextArcpDate} onChange={(e) => set('nextArcpDate', e.target.value)} required />
          <FieldError text={errorFor('setup-next')} />
        </label>
        <label>
          Expected CCT date
          <span className="hint">If known</span>
          <input type="date" value={s.cctDate ?? ''} onChange={(e) => set('cctDate', e.target.value || undefined)} />
        </label>
      </div>

      <details className="more" open={s.ltftPeriods.length + s.oopPeriods.length > 0 || !!errorFor(badPeriod ? `period-${badPeriod.id}` : '') || undefined}>
        <summary>More options: LTFT periods, time out of programme, missing window</summary>
        <div className="grid3">
        <label>
          Missing window (weeks)
          <span className="hint">Weeks before ARCP when unmet items show as Missing</span>
          <input type="number" min={1} max={52} value={s.missingWindowWeeks} onChange={(e) => set('missingWindowWeeks', Number(e.target.value))} />
        </label>
        </div>
      <fieldset>
        <legend>Periods at a different LTFT percentage</legend>
        {s.ltftPeriods.map((p, i) => (
          <div className="row" key={p.id}>
            <input type="date" id={`period-${p.id}`} aria-label="From" value={p.from} onChange={(e) => set('ltftPeriods', updatePeriod<LtftPeriod>(s.ltftPeriods, i, { from: e.target.value }))} />
            <span>to</span>
            <input type="date" aria-label="To" value={p.to} onChange={(e) => set('ltftPeriods', updatePeriod<LtftPeriod>(s.ltftPeriods, i, { to: e.target.value }))} />
            <input type="number" aria-label="Percent" min={1} max={100} value={p.percent} onChange={(e) => set('ltftPeriods', updatePeriod<LtftPeriod>(s.ltftPeriods, i, { percent: Number(e.target.value) }))} />
            <span>%</span>
            <button type="button" className="link" onClick={() => set('ltftPeriods', s.ltftPeriods.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        <button type="button" onClick={() => set('ltftPeriods', [...s.ltftPeriods, { id: newId(), from: '', to: '', percent: 80 }])}>Add LTFT period</button>
      </fieldset>

      <fieldset>
        <legend>Time out of programme</legend>
        {s.oopPeriods.map((p, i) => (
          <div className="row" key={p.id}>
            <input type="date" id={`period-${p.id}`} aria-label="From" value={p.from} onChange={(e) => set('oopPeriods', updatePeriod(s.oopPeriods, i, { from: e.target.value }))} />
            <span>to</span>
            <input type="date" aria-label="To" value={p.to} onChange={(e) => set('oopPeriods', updatePeriod(s.oopPeriods, i, { to: e.target.value }))} />
            <button type="button" className="link" onClick={() => set('oopPeriods', s.oopPeriods.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        <button type="button" onClick={() => set('oopPeriods', [...s.oopPeriods, { id: newId(), from: '', to: '' }])}>Add time out of programme</button>
      </fieldset>
      </details>

      <p className="callout c-info small">
        <Icon name="book" size={18} />
        <span>
        Rulebook: <strong>{rulebook.trainingYear}</strong>
        {fallback && isValidIsoDate(s.nextArcpDate)
          ? ` (no rulebook covers an ARCP on ${formatDate(s.nextArcpDate)} yet, so the latest one is used)`
          : ''}
        . {rulebook.summary}
        </span>
      </p>

      <div className="row">
        <button type="submit" className="primary">{welcome ? 'Save and continue' : 'Save'}</button>
        <span role="status">{msg}</span>
      </div>
    </form>
  );
}
