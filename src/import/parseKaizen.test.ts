import { describe, expect, it } from 'vitest';
import { SAMPLE_NAMES, SAMPLE_PAGES } from '../test/kaizenSample';
import { looksLikeNameOrPlace, namesFromField, parseKaizen, parseKaizenDate } from './parseKaizen';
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

// Single-form exports, as Kaizen downloads one form at a time. Made-up content only.
describe('single-form exports', () => {
  const miniCex = [
    '2023 Progress+ Mini-CEX - Mini Clinical Evaluation Exercise',
    'Brief clinical summary of the case',
    'Toddler with a febrile convulsion, seen in the assessment unit.',
    'Key Capability 3: Recognises and manages a range of common childhood presentations (DO4 CLO4 KC3)',
    'Section filled in by: Ottoline Fenwhistle',
    'FILLED IN ON: 2 DEC, 2026',
    'Areas to consider for discussion and feedback',
    'Clear explanation to the parents.',
    "Assessor's position: Consultant",
  ];

  it('reads a Mini-CEX as one entry, and does not split it at "Areas to consider ... feedback"', () => {
    const r = parseKaizen([miniCex.slice(0, 6), miniCex.slice(6)]);
    expect(r.events).toHaveLength(1);
    expect(r.events[0].type).toBe('MINI_CEX');
    expect(r.events[0].date).toBe('2026-12-02');
    expect(r.events[0].capabilityCodes).toEqual(['DO4 CLO4 KC3']);
  });

  it('reads the type from "<year> Progress+ <form>" titles', () => {
    const titles: [string, string][] = [
      ['2023 Progress+ CBD - Case Based Discussion', 'CBD'],
      ['2023 Progress+ CbD', 'CBD'],
      ['2023 Progress+ LEADER Case Based Discussion', 'LEADER'],
      ['2023 Progress+ Safeguarding CbD', 'SAFEGUARDING_CBD'],
      ['2023 Progress+ HAT - Handover Assessment Tool', 'HAT'],
      ['2023 Progress+ DOC - Discussion of Correspondence', 'DOC'],
    ];
    for (const [title, type] of titles) {
      const r = parseKaizen([[title, 'FILLED IN ON: 2 DEC, 2026']]);
      expect(r.events.map((e) => e.type), title).toEqual([type]);
    }
  });

  it('takes the type from the file name when the title is not recognised', () => {
    const r = parseKaizen([['Unfamiliar heading', 'FILLED IN ON: 2 DEC, 2026', 'Some text.']], {
      fileName: '2023_Progress+_CBD_-_Case_Based_Discussion_2026_12_16 (1).pdf',
    });
    expect(r.events).toHaveLength(1);
    expect(r.events[0].type).toBe('CBD');
    expect(r.events[0].warnings.join(' ')).toMatch(/file name/);
  });

  it('keeps a one-form download of an unknown form as one entry, even with a "Feedback" heading inside', () => {
    const r = parseKaizen([['2023 Progress+ Made-up Teaching Observation', 'Date: 2 DEC, 2026', 'Supervisor Feedback', 'Made-up text.']], {
      fileName: '2023_Progress+_Made-up_Teaching_Observation_2026_12_16.pdf',
    });
    expect(r.events).toHaveLength(1);
    expect(r.events[0].type).toBeUndefined();
  });

  it('does not treat curriculum lines as form titles', () => {
    const r = parseKaizen([['2023 RCPCH Progress+ Curriculum Core Level Learning outcomes', '2023 Progress+ Core Level Domain 04 Key Capabilities']]);
    expect(r.events).toHaveLength(0);
  });
  it('joins an untitled heading back onto the form when the file is named after one form', () => {
    const r = parseKaizen(
      [
        ['2023 Progress+ Mini-CEX - Mini Clinical Evaluation Exercise', 'FILLED IN ON: 2 DEC, 2026'],
        ['Discussion and feedback report', 'Good.', 'Mystery Feedback', 'More.'],
      ],
      { fileName: '2023_Progress+_Mini-CEX_-_Mini_Clinical_Evaluation_Exercise_2026_12_16 (3).pdf' },
    );
    expect(r.events).toHaveLength(1);
    expect(r.events[0].type).toBe('MINI_CEX');
  });
  it('gives one entry when a one-form file repeats its title on every page', () => {
    const title = '2023 Progress+ Mini-CEX - Mini Clinical Evaluation Exercise';
    const r = parseKaizen(
      [
        [title, 'Event occurred on: 04/02/2026', 'Key Capability 1: Undertakes resuscitation (DO3 CLO3 KC1)'],
        [title, 'Areas to consider for discussion and feedback', 'Good.'],
        [title, "Assessor's position: Consultant"],
      ],
      { fileName: '2023_Progress+_Mini-CEX_-_Mini_Clinical_Evaluation_Exercise_2026_12_16 (3).pdf' },
    );
    expect(r.events.map((e) => [e.type, e.date, e.page, e.lastPage])).toEqual([['MINI_CEX', '2026-02-04', 1, 3]]);
    expect(r.events[0].assessorIsConsultant).toBe('yes');
  });
});


describe('looksLikeNameOrPlace', () => {
  it('keeps names and places, not sentences', () => {
    expect(looksLikeNameOrPlace('Dr Zebedee Quillon')).toBe(true);
    expect(looksLikeNameOrPlace('Ward 7, Elsewhere General')).toBe(true);
    expect(looksLikeNameOrPlace('Ludwig van Ottoline')).toBe(true);
    expect(looksLikeNameOrPlace('For more information on handover, see the guide')).toBe(false);
    expect(looksLikeNameOrPlace('Based on progress with the team')).toBe(false);
    expect(looksLikeNameOrPlace('Gave a clear handover.')).toBe(false);
    expect(looksLikeNameOrPlace('12345')).toBe(false);
  });
});

describe('namesFromField', () => {
  it('keeps the first line even with dots, lower case or long trust names', () => {
    expect(namesFromField('Dr. Z. Quillon')).toContain('Dr. Z. Quillon');
    expect(namesFromField('Zebedee Quillon.')).toContain('Zebedee Quillon');
    expect(namesFromField('zebedee quillon')).toContain('zebedee quillon');
    expect(namesFromField('The Royal Grimbleshire and Upper Wobbleton University Hospitals NHS Foundation Trust')).toHaveLength(1);
    expect(namesFromField('Elsewhere General Hospital; Ward 9')).toContain('Ward 9');
    expect(namesFromField('Paediatric unit at Elsewhere General')).toHaveLength(1);
    expect(namesFromField("Ifor ap Rhydderch, d'Arcy-Plimm")).toContain("d'Arcy-Plimm");
  });
  it('drops sentences that ran on after the value', () => {
    const v = 'Ward 7, Elsewhere General\nPlease describe how the handover went. it was based on progress\nWhy was this chosen?\nGave a clear handover with all the information';
    expect(namesFromField(v)).toEqual(['Ward 7, Elsewhere General', 'Ward 7', 'Elsewhere General']);
  });
});

describe('form questions in a name field', () => {
  it('are not taken as names', () => {
    expect(namesFromField('Please describe the setting')).toEqual([]);
    expect(namesFromField('Describe the handover')).toEqual([]);
    expect(namesFromField('Comment on setting')).toEqual([]);
    expect(namesFromField('Setting of the handover:')).toEqual([]);
  });
});
