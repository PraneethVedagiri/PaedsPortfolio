import { describe, expect, it } from 'vitest';
import { SAMPLE_NAMES, SAMPLE_PAGES } from '../test/kaizenSample';
import { parseKaizen, parseKaizenDate } from './parseKaizen';
import { itemsToLines } from './pdfText';

describe('Kaizen PDF parser (made-up sample)', () => {
  const r = parseKaizen(SAMPLE_PAGES);
  const byType = (t: string) => r.events.filter((e) => e.type === t);

  it('finds every event with its type, in order, and flags the unknown one', () => {
    expect(r.events.map((e) => e.type ?? 'UNKNOWN')).toEqual(['CBD', 'DOPS', 'SAFEGUARDING_CBD', 'LEADER', 'UNKNOWN']);
  });

  it('tells a Safeguarding CbD, a LEADER and a CbD apart', () => {
    expect(byType('CBD')).toHaveLength(1);
    expect(byType('SAFEGUARDING_CBD')).toHaveLength(1);
    expect(byType('LEADER')).toHaveLength(1);
  });

  it('reads dates in both formats, preferring the event date', () => {
    expect(byType('CBD')[0].date).toBe('2026-06-08');
    expect(byType('DOPS')[0].date).toBe('2026-07-12');
    expect(parseKaizenDate('8 JUN, 2026')).toBe('2026-06-08');
    expect(parseKaizenDate('03/04/2021')).toBe('2021-04-03');
  });

  it('reads capability codes, whole and decimal', () => {
    expect(byType('CBD')[0].capabilityCodes).toEqual(['DO4 CLO4 KC2', 'DO4 CLO4 KC3']);
    expect(byType('DOPS')[0].capabilityCodes).toEqual(['DO3 CLO3 KC3.3']);
  });

  it('reads the DOPS procedure and sign-off', () => {
    expect(byType('DOPS')[0].dops).toEqual({ mandatory: true, procedure: 'LUMBAR_PUNCTURE', competentUnsupervised: true, simulated: false });
  });

  it('reads concerns flags and a consultant assessor', () => {
    expect(byType('CBD')[0].significantConcerns).toBe(false);
    expect(byType('CBD')[0].assessorIsConsultant).toBe('yes');
    expect(byType('SAFEGUARDING_CBD')[0].significantConcerns).toBe(true);
  });

  it('reads the report date and grade', () => {
    expect(r.generatedOn).toBe('2026-12-10');
    expect(r.grade).toBe('ST2');
  });

  it('keeps names and locations out of every event, and only in the guard list', () => {
    const everything = JSON.stringify(r.events);
    for (const n of [SAMPLE_NAMES.trainee, SAMPLE_NAMES.assessor, 'Imaginary General Hospital', '0000000']) {
      expect(everything).not.toContain(n);
    }
    expect(r.namesForGuard).toEqual(expect.arrayContaining([SAMPLE_NAMES.assessor, SAMPLE_NAMES.trainee]));
  });

  it('collects free text with labels for the guard to check', () => {
    const labels = byType('CBD')[0].texts.map((t) => t.label);
    expect(labels).toEqual(expect.arrayContaining(['Case summary', 'Initial reflections', 'Assessor comments', 'Agreed learning objectives']));
    const objectives = byType('CBD')[0].texts.find((t) => t.label === 'Agreed learning objectives')!;
    expect(objectives.raw).toBe('Read the bronchiolitis guideline.');
    expect(byType('DOPS')[0].texts[0]).toEqual({ label: 'Case summary', raw: 'Lumbar puncture in a febrile neonate on the neonatal unit.' });
  });

  it('a page with no text is reported as probably scanned', () => {
    expect(parseKaizen([[], []]).looksScanned).toBe(true);
  });
});

describe('PDF text lines', () => {
  it('groups items into lines top to bottom and adds spaces at gaps', () => {
    const lines = itemsToLines([
      { str: 'world', x: 60, y: 700, width: 30 },
      { str: 'Hello', x: 10, y: 700.5, width: 30 },
      { str: 'Second', x: 10, y: 680, width: 40 },
    ]);
    expect(lines).toEqual(['Hello world', 'Second']);
  });
});
