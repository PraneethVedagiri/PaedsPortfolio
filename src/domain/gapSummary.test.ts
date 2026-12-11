import { describe, expect, it } from 'vitest';
import { RULEBOOK_2026_27 } from '../rules/rulebook-2026-27';
import { event, settings } from '../test/fixtures';
import { capabilityCoverage, runGapCheck } from './gapCheck';
import { assertSafeSummary, buildGapSummary } from './gapSummary';

describe('copy gap summary', () => {
  const records = [
    event({ type: 'CBD', capabilityCodes: ['DO4 CLO4 KC2'] }),
    event({ type: 'MSF', msf: { closed: true, responses: 5, compositionOk: 'unknown' } }),
  ];
  const report = runGapCheck(RULEBOOK_2026_27, settings(), records, '2026-12-11');
  const cov = capabilityCoverage(RULEBOOK_2026_27, records);
  const text = buildGapSummary('ST2', RULEBOOK_2026_27, report, cov);

  it('contains only codes, requirement names, statuses and counts', () => {
    expect(text).toContain('- DO9 CLO9 KC3: 0 items. Applies knowledge of the indications for a skeletal survey');
    expect(text).not.toContain('DO4 CLO4 KC2:');
    expect(text).toContain('- ePaed MSF (closed, at least 7 responses): Behind');
    expect(text).not.toMatch(/20\d\d-\d\d-\d\d/);
  });

  it('blocks any line that is not an allowed shape', () => {
    expect(() => assertSafeSummary(['- Seen by Dr Smith at St Elsewhere: Behind'], RULEBOOK_2026_27)).toThrow();
    expect(() => assertSafeSummary(['- CbD with Dr Smith: Behind'], RULEBOOK_2026_27)).toThrow();
    expect(() => assertSafeSummary(['- DO9 CLO9 KC3: 0 items. Seen with Dr Smith.'], RULEBOOK_2026_27)).toThrow();
    expect(() => assertSafeSummary(['Patient DOB 03/04/2021'], RULEBOOK_2026_27)).toThrow();
  });
});
