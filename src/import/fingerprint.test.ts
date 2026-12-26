import { describe, expect, it } from 'vitest';
import { entryPrints, normaliseForPrint } from './fingerprint';

const base = {
  title: 'Mini-CEX assessment',
  type: 'MINI_CEX' as const,
  date: '2026-02-04',
  capabilityCodes: ['G1', 'G2'],
  dops: undefined,
  texts: [{ label: 'Case summary', raw: 'Made-up case: a toddler with a wheeze, seen on the ward and managed with an inhaler and spacer.' }],
};

describe('entryPrints', () => {
  it('matches the same entry when spacing or line breaks differ', async () => {
    const a = await entryPrints(base);
    const b = await entryPrints({ ...base, texts: [{ label: 'Case summary', raw: 'Made-up case:  a toddler with a wheeze,\nseen on the ward and managed with an inhaler and spacer' }] });
    expect(a.some((x) => b.includes(x))).toBe(true);
  });
  it('matches by text when the capabilities linked later changed', async () => {
    const a = await entryPrints(base);
    const b = await entryPrints({ ...base, capabilityCodes: ['G1', 'G2', 'G5'] });
    expect(a.some((x) => b.includes(x))).toBe(true);
  });
  it('does not match short stock phrases on different dates', async () => {
    const short = { ...base, capabilityCodes: [], texts: [{ label: 'Feedback', raw: 'Good work, keep it up and well done on this one.' }] };
    const a = await entryPrints(short);
    const b = await entryPrints({ ...short, date: '2026-03-01' });
    expect(a.some((x) => b.includes(x))).toBe(false);
  });
  it('keeps only one-way fingerprints, never the text', async () => {
    const a = await entryPrints(base);
    for (const x of a) expect(x).toMatch(/^[kdtu]:[0-9a-f]{64}$/);
    expect(normaliseForPrint('A, b\nC')).toBe('a b c');
  });
});
