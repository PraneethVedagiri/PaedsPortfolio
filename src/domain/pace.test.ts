import { describe, expect, it } from 'vitest';
import { settings } from '../test/fixtures';
import { arcpWindow, expectedByNow, timeUsedDays, timeUsedYears } from './pace';

describe('pace', () => {
  it('window starts the day after the last ARCP, or at grade start', () => {
    expect(arcpWindow(settings({ lastArcpDate: '2026-06-30' })).start).toBe('2026-07-01');
    expect(arcpWindow(settings({ gradeStartDate: '2026-08-05' })).start).toBe('2026-08-05');
  });

  it('80% LTFT for six calendar months is about 0.4 of a whole-time year', () => {
    const s = settings({ ltftPercent: 80, gradeStartDate: '2026-01-01', nextArcpDate: '2027-01-01' });
    expect(timeUsedYears(s, '2026-07-02')).toBeCloseTo(0.4, 2);
  });

  it('time out of programme does not count', () => {
    const s = settings({
      gradeStartDate: '2026-01-01',
      nextArcpDate: '2027-01-01',
      oopPeriods: [{ id: 'o', from: '2026-02-01', to: '2026-02-28' }],
    });
    expect(timeUsedDays(s, '2026-03-01')).toBe(31);
  });

  it('LTFT periods override the default percentage for their days', () => {
    const s = settings({
      gradeStartDate: '2026-01-01',
      nextArcpDate: '2027-01-01',
      ltftPercent: 100,
      ltftPeriods: [{ id: 'l', from: '2026-01-11', to: '2026-01-20', percent: 50 }],
    });
    expect(timeUsedDays(s, '2026-01-21')).toBe(15);
  });

  it('expected by now rounds down and is capped', () => {
    expect(expectedByNow(2, 0.4)).toBe(0);
    expect(expectedByNow(2, 0.6)).toBe(1);
    expect(expectedByNow(2, 1.5)).toBe(2);
  });
});
