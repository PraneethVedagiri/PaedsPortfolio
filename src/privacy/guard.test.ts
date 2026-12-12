// Made-up text only.
import { describe, expect, it } from 'vitest';
import { applyDecisions, detect, isValidNhsNumber } from './guard';

const kinds = (t: string, o = {}) => detect(t, o).map((f) => f.reason);

describe('de-identification guard', () => {
  it('flags the assessor name printed in the same PDF', () => {
    const f = detect('Discussed with Dr Quillon who agreed the plan.', { knownNames: ['Zebedee Quillon'] });
    expect(f.map((x) => x.text)).toContain('Quillon');
  });

  it('flags a valid NHS number, a postcode and a DOB, one alert each', () => {
    // 943 476 5919 has a valid check digit; 943 476 5918 does not.
    expect(isValidNhsNumber('943 476 5919')).toBe(true);
    expect(isValidNhsNumber('943 476 5918')).toBe(false);
    const r = kinds('NHS 943 476 5919, lives near SW1A 1AA, DOB 03/04/2021.');
    expect(r).toContain('NHS number');
    expect(r).toContain('UK postcode');
    expect(r).toContain('date of birth');
  });

  it('does not flag Kawasaki disease or Down syndrome', () => {
    expect(detect('Treated for Kawasaki disease; background of Down syndrome.')).toEqual([]);
  });

  it('flags common first names, titles and phone numbers', () => {
    const r = detect('Mum Sarah rang from 07700 900123 about Mr Bloggs.');
    expect(r.map((x) => x.text)).toEqual(expect.arrayContaining(['Sarah', 'Bloggs']));
    expect(r.map((x) => x.reason)).toContain('phone number');
  });

  it('redacting replaces the text with a label and keeps nothing of the original', () => {
    const text = 'Seen with Dr Quillon on the ward.';
    const f = detect(text, { knownNames: ['Quillon'] });
    const out = applyDecisions(text, f, f.map(() => 'redact'));
    expect(out).toBe('Seen with Dr [NAME] on the ward.');
    expect(out).not.toContain('Quillon');
  });

  it('refuses to keep text until every alert has a decision', () => {
    const text = 'Seen by Sarah.';
    const f = detect(text);
    expect(() => applyDecisions(text, f, [])).toThrow();
  });

  it('a word marked Not identifying is not flagged again', () => {
    expect(detect('Grace period for the audit.', { allowList: ['Grace'] })).toEqual([]);
  });

  it('strict mode flags relationships with initials, schools and reference numbers', () => {
    const text = "Concerns raised by mum's partner J at Hillview Primary School, police ref 12/34567.";
    expect(detect(text).map((f) => f.reason)).not.toContain('family relationship next to a name or initial');
    const r = detect(text, { strict: true }).map((f) => f.reason);
    expect(r).toContain('family relationship next to a name or initial');
    expect(r).toContain('school or nursery name');
    expect(r).toContain('reference number (social care, police or court)');
  });

  it('strict mode flags exact ages', () => {
    expect(detect('A 4 year old presented.', { strict: true }).map((f) => f.reason)).toContain('exact age');
  });

  it('plain clinical text without identifiers raises no alerts', () => {
    expect(detect('Febrile infant with bronchiolitis, managed with high flow oxygen and NG feeds.')).toEqual([]);
  });
  it('flags named hospitals, practices and wards but not generic ones', () => {
    const named = [
      'Transferred to the Royal Hospital overnight.',
      "Seen at St Mary's Infirmary.",
      'Admitted to Rainbow Ward.',
      'Referred from Oakfield Medical Centre.',
      'Discussed with Imaginary General Hospital.',
      'Retrieved to Nowhereton Children\'s Hospital NHS Foundation Trust.',
    ];
    for (const text of named) {
      expect(detect(text).map((f) => f.reason), text).toContain('hospital, practice or ward name');
    }
    const generic = [
      'Admitted to the Children\'s Ward.',
      'Transferred to a District General Hospital.',
      'Reviewed in the Paediatric Assessment Unit and discharged from Hospital.',
      'Follow up in GP Surgery.',
    ];
    for (const text of generic) {
      expect(detect(text).map((f) => f.reason), text).not.toContain('hospital, practice or ward name');
    }
  });
});
