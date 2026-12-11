import { useState } from 'react';
import { formatDate, isValidIsoDate } from '../domain/dates';
import { GRADES, type DateRange, type Grade, type LtftPeriod, type Settings } from '../domain/types';
import { rulebookFor } from '../rules';
import { newId, nowStamp } from '../storage/storage';

interface Props {
  settings: Settings | null;
  onSave(s: Settings): Promise<void>;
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

export function SetupScreen({ settings, onSave }: Props) {
  const [s, setS] = useState<Settings>(settings ?? blank());
  const [msg, setMsg] = useState('');
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS({ ...s, [k]: v });
  const { rulebook, fallback } = rulebookFor(isValidIsoDate(s.nextArcpDate) ? s.nextArcpDate : undefined);

  const problems: string[] = [];
  if (!isValidIsoDate(s.gradeStartDate)) problems.push('Enter the date you started this grade.');
  if (!isValidIsoDate(s.nextArcpDate)) problems.push('Enter your next ARCP date.');
  if (s.lastArcpDate && s.nextArcpDate && s.lastArcpDate >= s.nextArcpDate) problems.push('The last ARCP must be before the next one.');
  if (!(s.ltftPercent > 0 && s.ltftPercent <= 100)) problems.push('LTFT percentage must be between 1 and 100.');
  for (const p of [...s.ltftPeriods, ...s.oopPeriods]) {
    if (!isValidIsoDate(p.from) || !isValidIsoDate(p.to) || p.from > p.to) problems.push('Every period needs a start date on or before its end date.');
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (problems.length) return;
    await onSave({ ...s, lastArcpDate: s.lastArcpDate || undefined, cctDate: s.cctDate || undefined });
    setMsg('Saved.');
  }

  const updatePeriod = <T extends DateRange>(list: T[], i: number, patch: Partial<T>) =>
    list.map((p, j) => (j === i ? { ...p, ...patch } : p));

  return (
    <form className="panel" onSubmit={save}>
      <h2>Set up</h2>
      <p className="muted">These details decide which requirements apply and how pace is worked out.</p>

      <div className="grid2">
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
          <input type="date" value={s.gradeStartDate} onChange={(e) => set('gradeStartDate', e.target.value)} required />
        </label>
        <label>
          LTFT percentage (100 is full time)
          <input type="number" min={1} max={100} value={s.ltftPercent} onChange={(e) => set('ltftPercent', Number(e.target.value))} />
        </label>
        <label>
          Last ARCP date (leave blank if none in this grade)
          <input type="date" value={s.lastArcpDate ?? ''} onChange={(e) => set('lastArcpDate', e.target.value || undefined)} />
        </label>
        <label>
          Next ARCP date
          <input type="date" value={s.nextArcpDate} onChange={(e) => set('nextArcpDate', e.target.value)} required />
        </label>
        <label>
          Expected CCT date (if known)
          <input type="date" value={s.cctDate ?? ''} onChange={(e) => set('cctDate', e.target.value || undefined)} />
        </label>
        <label>
          Weeks before ARCP when unmet items show as Missing
          <input type="number" min={1} max={52} value={s.missingWindowWeeks} onChange={(e) => set('missingWindowWeeks', Number(e.target.value))} />
        </label>
      </div>

      <fieldset>
        <legend>Periods at a different LTFT percentage</legend>
        {s.ltftPeriods.map((p, i) => (
          <div className="row" key={p.id}>
            <input type="date" aria-label="From" value={p.from} onChange={(e) => set('ltftPeriods', updatePeriod<LtftPeriod>(s.ltftPeriods, i, { from: e.target.value }))} />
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
            <input type="date" aria-label="From" value={p.from} onChange={(e) => set('oopPeriods', updatePeriod(s.oopPeriods, i, { from: e.target.value }))} />
            <span>to</span>
            <input type="date" aria-label="To" value={p.to} onChange={(e) => set('oopPeriods', updatePeriod(s.oopPeriods, i, { to: e.target.value }))} />
            <button type="button" className="link" onClick={() => set('oopPeriods', s.oopPeriods.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        <button type="button" onClick={() => set('oopPeriods', [...s.oopPeriods, { id: newId(), from: '', to: '' }])}>Add time out of programme</button>
      </fieldset>

      <p className="note">
        Rulebook: <strong>{rulebook.trainingYear}</strong>
        {fallback && isValidIsoDate(s.nextArcpDate)
          ? ` (no rulebook covers an ARCP on ${formatDate(s.nextArcpDate)} yet, so the latest one is used)`
          : ''}
        . {rulebook.summary}
      </p>

      {problems.length > 0 && (
        <ul className="problems">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      <div className="row">
        <button type="submit" className="primary" disabled={problems.length > 0}>Save</button>
        <span role="status">{msg}</span>
      </div>
    </form>
  );
}
