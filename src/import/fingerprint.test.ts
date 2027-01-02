import { describe, expect, it } from 'vitest';
import { entryPrints, matchStrength, normaliseForPrint } from './fingerprint';

const CASE = 'Made-up case: a toddler with a wheeze, seen on the ward and managed with an inhaler and spacer at home.';
const STOCK = 'Excellent assessment, no concerns, continue to develop as planned in the PDP.';
const base: Parameters<typeof entryPrints>[0] & { title: string } = {
  title: 'Mini-CEX assessment',
  type: 'MINI_CEX',
  date: '2026-02-04',
  capabilityCodes: ['G1', 'G2'],
  dops: undefined,
  texts: [
    { label: 'Case summary', raw: CASE },
    { label: 'Assessor comments', raw: STOCK },
  ],
};
const strength = async (a: typeof base, b: typeof base) => matchStrength(await entryPrints(a), new Set(await entryPrints(b)));

describe('entry fingerprints', () => {
  it('are sure of the same entry with different spacing or line breaks', async () => {
    const b = { ...base, texts: [{ label: 'Case summary', raw: CASE.replace(/ /g, '  ').replace(',', ',\n') }, base.texts[1]] };
    expect(await strength(base, b)).toBe('sure');
  });
  it('are sure of the same entry after capabilities were linked later', async () => {
    expect(await strength(base, { ...base, capabilityCodes: ['G1', 'G2', 'G5'] })).toBe('sure');
  });
  it('only say maybe for two entries on one day that share stock feedback', async () => {
    const other = { ...base, capabilityCodes: ['G7'], texts: [{ label: 'Case summary', raw: 'Made-up case: a teenager with abdominal pain, reviewed in clinic with a clear plan for follow up.' }, base.texts[1]] };
    expect(await strength(base, other)).toBe('maybe');
  });
  it('do not match the same comment on a different type of entry', async () => {
    const cbd = { ...base, type: 'CBD' as const, capabilityCodes: ['G9'], texts: [base.texts[1]] };
    const mini = { ...base, capabilityCodes: ['G8'], texts: [base.texts[1]] };
    expect(await strength(cbd, mini)).toBeUndefined();
  });
  it('ignore pick-list fields', async () => {
    const a = { ...base, capabilityCodes: ['G3'], texts: [{ label: 'Clinical setting', raw: 'Inpatient ward, general paediatrics, district general hospital setting' }] };
    const b = { ...a, capabilityCodes: ['G4'] };
    expect(await strength(a, b)).not.toBe('sure');
  });
  it('only say maybe when two stock fields match but the short case summary differs', async () => {
    const STOCK2 = 'Please continue to reflect on similar cases and discuss at your next supervision meeting.';
    const a = { ...base, texts: [{ label: 'Case summary', raw: 'Croup in a toddler' }, base.texts[1], { label: 'Agreed learning objectives', raw: STOCK2 }] };
    const b = { ...a, texts: [{ label: 'Case summary', raw: 'Bronchiolitis, day 3' }, base.texts[1], a.texts[2]] };
    expect(await strength(a, b)).toBe('maybe');
  });
  it('only say maybe for the same type, date and capabilities with different text', async () => {
    const b = { ...base, texts: [{ label: 'Case summary', raw: 'Made-up case: an infant with a fever, assessed in the emergency department and discharged.' }] };
    expect(await strength(base, b)).toBe('maybe');
  });
  it('are sure from the key alone for an entry with no free text', async () => {
    const a = { ...base, texts: [] };
    expect(await strength(a, a)).toBe('sure');
  });
  it('only say maybe for entries told apart by pick-list answers, procedure or capabilities', async () => {
    const pick = { ...base, type: 'CBD' as const, texts: [{ label: 'Clinical setting', raw: 'Ward' }, { label: 'Clinical problem', raw: 'Fever' }] };
    expect(await strength(pick, { ...pick, texts: [{ label: 'Clinical setting', raw: 'Clinic' }, { label: 'Clinical problem', raw: 'Rash' }] })).toBe('maybe');
    const lp = { ...base, type: 'DOPS' as const, dops: { competentUnsupervised: true, simulated: false, procedure: 'LUMBAR_PUNCTURE' as const }, texts: [{ label: 'Reflections', raw: 'Went well' }] };
    const cannula = { ...lp, dops: { ...lp.dops, procedure: 'PERIPHERAL_CANNULA' as const } };
    expect(await strength(lp, cannula)).not.toBe('sure');
    const short = { ...base, capabilityCodes: ['KC1'], texts: [{ label: 'Assessor comments', raw: 'Well done.' }] };
    expect(await strength(short, { ...short, capabilityCodes: ['KC6'] })).not.toBe('sure');
    expect(await strength({ ...base, texts: [] }, base)).toBe('maybe');
  });
  it('only say maybe for a stock comment alone, or a different DOPS answer', async () => {
    const stock = { ...base, capabilityCodes: ['KC2'], texts: [{ label: 'Assessor comments', raw: 'Good assessment of the child today, well done, keep it up.' }] };
    expect(await strength(stock, { ...stock, capabilityCodes: ['KC3'] })).not.toBe('sure');
    const dops = { ...base, type: 'DOPS' as const, texts: [], dops: { competentUnsupervised: true, simulated: false, procedure: 'LUMBAR_PUNCTURE' as const } };
    expect(await strength(dops, { ...dops, dops: { ...dops.dops, competentUnsupervised: false } })).not.toBe('sure');
  });
  it('keep only one-way fingerprints, never the text', async () => {
    for (const x of await entryPrints(base)) expect(x).toMatch(/^[akdstu]:[0-9a-f]{64}$/);
    expect(normaliseForPrint('A, b\nC')).toBe('a b c');
  });
});
