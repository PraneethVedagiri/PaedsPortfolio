import { parseUkDate, toUkNumeric } from './dates';

describe('UK dates', () => {
  it('reads day-first dates', () => {
    expect(parseUkDate('4/2/2026')).toBe('2026-02-04');
    expect(parseUkDate('04/02/2026')).toBe('2026-02-04');
    expect(parseUkDate('04-02-26')).toBe('2026-02-04');
    expect(parseUkDate('4.2.2026')).toBe('2026-02-04');
    expect(parseUkDate('4 Feb 2026')).toBe('2026-02-04');
    expect(parseUkDate('4th February 2026')).toBe('2026-02-04');
    expect(parseUkDate('2026-02-04')).toBe('2026-02-04');
  });
  it('refuses dates that do not exist', () => {
    expect(parseUkDate('31/02/2026')).toBeUndefined();
    expect(parseUkDate('13/13/2026')).toBeUndefined();
    expect(parseUkDate('04/02')).toBeUndefined();
    expect(parseUkDate('')).toBeUndefined();
  });
  it('writes dd/mm/yyyy', () => {
    expect(toUkNumeric('2026-02-04')).toBe('04/02/2026');
    expect(toUkNumeric(undefined)).toBe('');
  });
});
