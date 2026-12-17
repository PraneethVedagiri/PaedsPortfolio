// Made-up text only.
import { describe, expect, it } from 'vitest';
import { applyDecisions, detect, isValidNhsNumber, namesToSearchTerms, Placeholders } from './guard';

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
    expect(out).toBe('Seen with Dr A on the ward.');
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
  it('replaces redacted details with generic letters, the same letter for the same name', () => {
    const text = 'Zebedee saw Ottoline at Royal Hospital. Zebedee called on 03/02/2026.';
    const f = detect(text, { knownNames: ['Zebedee', 'Ottoline'] });
    const ph = new Placeholders();
    expect(applyDecisions(text, f, f.map(() => 'redact'), ph)).toBe('A saw B at X. A called on [date].');
    // Shared across the texts of one entry.
    const more = 'Ottoline agreed.';
    const g = detect(more, { knownNames: ['Ottoline'] });
    expect(applyDecisions(more, g, g.map(() => 'redact'), ph)).toBe('B agreed.');
  });
  it('flags "born" only when a date follows', () => {
    for (const t of ['The baby was born through thick meconium.', 'He was born in good condition.', 'Born at term by caesarean section.']) {
      expect(detect(t).map((f) => f.reason), t).not.toContain('date of birth');
    }
    for (const t of ['She was born on 3 May 2025.', 'Born 03/05/2025 at term.', 'born 12th March', 'DOB: 01.02.2024']) {
      expect(detect(t).map((f) => f.reason), t).toContain('date of birth');
    }
  });
});

describe('names from the PDF', () => {
  it('does not search for ordinary words that ran into a name field', () => {
    const terms = namesToSearchTerms(['Zebedee Quillon', 'Handover Assessment Tool (HAT)', 'For more information', 'which', 'with']);
    expect(terms).toContain('Zebedee');
    expect(terms).toContain('Quillon');
    for (const w of ['Handover', 'HAT', 'For', 'more', 'information', 'which', 'with']) expect(terms).not.toContain(w);
    const f = detect('Good handover with all the information, which helped me develop more based on progress.', {
      knownNames: ['Zebedee Quillon', 'Handover Assessment Tool (HAT)', 'For more information'],
    });
    expect(f.filter((x) => x.reason === 'name or place from this PDF')).toEqual([]);
  });
});

describe('names that are also ordinary words', () => {
  it('flags them with a capital only', () => {
    const f = detect('Discussed with Day who agreed. On the day it went well.', { knownNames: ['Amara Day'] });
    expect(f.filter((x) => x.reason === 'name or place from this PDF').map((x) => x.text)).toEqual(['Day']);
  });
  it('still flags the odd parts of a long trust name', () => {
    const f = detect('Transferred to Grimbleshire for review.', { knownNames: ['The Royal Grimbleshire and Upper Wobbleton University Hospitals NHS Foundation Trust'] });
    expect(f.map((x) => x.text)).toContain('Grimbleshire');
  });
});

describe('possessives and surnames that are ordinary words', () => {
  it('flags Quillon\'s and Senior said', () => {
    const f = detect("Quillon's plan was clear. Senior said yes. A senior reviewed it.", { knownNames: ['Zebedee Quillon', 'Amara Senior'] });
    expect(f.filter((x) => x.reason === 'name or place from this PDF').map((x) => x.text)).toEqual(['Quillon', 'Senior']);
  });
});
