import { describe, expect, it } from 'vitest';
import { findType, normaliseTitle, readWithType, splitForm, type DocumentType } from './documentTypes';
import { answerBoxes, itemsToLayout } from './pdfText';

describe('splitForm', () => {
  it('splits a "Label: value" panel with no heading above it at the colon', () => {
    const parts = splitForm(
      [
        { text: 'RCPCH Curriculum Access: Core', box: 0 },
        { text: 'Location: Imaginary Ward', box: 0 },
        { text: 'Clinical setting' },
        { text: 'Ward', box: 1 },
      ],
      true,
    );
    expect(parts).toEqual([
      { label: 'RCPCH Curriculum Access', answer: 'Core' },
      { label: 'Location', answer: 'Imaginary Ward' },
      { label: 'Clinical setting', answer: 'Ward' },
    ]);
  });
  it('joins a long answer over several lines of one box, and uses the last line above a box as its heading', () => {
    const parts = splitForm(
      [{ text: 'Some instructions for the assessor.' }, { text: 'Reflection' }, { text: 'Line one of made-up text', box: 3 }, { text: 'line two.', box: 3 }],
      true,
    );
    expect(parts).toEqual([{ label: 'Reflection', answer: 'Line one of made-up text line two.' }]);
  });
  it('falls back to lines ending in a colon or question mark when there are no boxes', () => {
    const parts = splitForm([{ text: 'Reflection:' }, { text: 'Made-up text' }, { text: 'Any concerns?' }, { text: 'No' }], false);
    expect(parts).toEqual([
      { label: 'Reflection', answer: 'Made-up text' },
      { label: 'Any concerns?', answer: 'No' },
    ]);
  });
});

describe('saved document types', () => {
  const type: DocumentType = {
    id: 't1',
    name: 'Teaching delivered',
    match: normaliseTitle('2023 Progress+ Teaching delivered'),
    countsAs: 'other',
    createdAt: '2027-01-02T00:00:00Z',
    fields: [
      { label: 'Date of session', role: 'date' },
      { label: 'Description', role: 'freeText' },
      { label: 'Made-up wrapped heading', role: 'partOfAnswer' },
      { label: 'Any significant concerns?', role: 'yesNo' },
    ],
  };
  it('are found by the form title, whatever the year', () => {
    expect(findType([type], '2025 Progress+ Teaching Delivered')?.id).toBe('t1');
    expect(findType([type], 'Teaching attended')).toBeUndefined();
  });
  it('join a line taken for a heading back onto the answer above, and flag a yes to concerns', () => {
    const r = readWithType(type, [
      { label: 'Date of session', answer: '3 DEC 2026' },
      { label: 'Description', answer: 'Made-up teaching on' },
      { label: 'Made-up wrapped heading', answer: 'bronchiolitis.' },
      { label: 'Any significant concerns?', answer: 'Yes' },
      { label: 'A heading the type does not know', answer: 'left out' },
    ]);
    expect(r.date).toBe('2026-12-03');
    expect(r.texts).toEqual([
      { label: 'Description', raw: 'Made-up teaching on Made-up wrapped heading bronchiolitis.' },
      { label: 'Any significant concerns?', raw: 'Yes' },
    ]);
    expect(r.significantConcerns).toBe(true);
  });
});

describe('answer boxes', () => {
  it('ignore the page frame, thin rules and boxes that hold other boxes', () => {
    const page = { x0: 0, y0: 0, x1: 595, y1: 842 };
    const section = { x0: 30, y0: 100, x1: 565, y1: 700 };
    const answer = { x0: 40, y0: 600, x1: 555, y1: 640 };
    const rule = { x0: 40, y0: 650, x1: 555, y1: 651 };
    expect(answerBoxes([page, section, answer, rule], 595, 842)).toEqual([answer]);
  });
  it('keep a heading and the answer beside it on separate lines', () => {
    const boxes = [{ x0: 200, y0: 590, x1: 555, y1: 610 }];
    const lines = itemsToLayout(
      [
        { str: 'Heading', x: 40, y: 600, width: 50 },
        { str: 'Answer', x: 210, y: 600, width: 40 },
      ],
      boxes,
    );
    expect(lines).toEqual([{ text: 'Heading' }, { text: 'Answer', box: 0 }]);
  });
});

describe('a blank form', () => {
  it('keeps a question whose box is empty, with a guess from its heading', async () => {
    const { guessRole } = await import('./documentTypes');
    const lines = itemsToLayout([{ str: 'Brief clinical summary of the case *', x: 40, y: 700, width: 200 }], [{ x0: 40, y0: 620, x1: 555, y1: 690 }]);
    const parts = splitForm(lines, true);
    expect(parts).toEqual([{ label: 'Brief clinical summary of the case', answer: '' }]);
    expect(guessRole(parts[0])).toBe('freeText');
    expect(guessRole({ label: 'Date occurred on', answer: '' })).toBe('date');
  });
});

describe('fixes from testing', () => {
  it('guesses a short answer that reads like a name as a name, whatever the heading', async () => {
    const { guessRole } = await import('./documentTypes');
    expect(guessRole({ label: 'Observer', answer: 'Dr A Madeup' })).toBe('nameOrPlace');
    expect(guessRole({ label: 'Who was there', answer: 'Barnaby Fictional' })).toBe('nameOrPlace');
    expect(guessRole({ label: 'Registrar on shift', answer: 'someone' })).toBe('nameOrPlace');
    expect(guessRole({ label: 'Setting', answer: 'Ward' })).toBe('choice');
    expect(guessRole({ label: 'Outcome', answer: 'Meeting Expectations' })).toBe('choice');
  });
  it('sends a name-like pick-list answer to the privacy check', () => {
    const r = readWithType({ fields: [{ label: 'Observer', role: 'choice' }] }, [{ label: 'Observer', answer: 'Dr A Madeup' }]);
    expect(r.namesForGuard).toEqual(['Dr A Madeup']);
    const plain = readWithType({ fields: [{ label: 'Outcome', role: 'choice' }] }, [{ label: 'Outcome', answer: 'Fully Achieved' }]);
    expect(plain.namesForGuard).toEqual([]);
  });
  it('joins a heading that wrapped onto a second line', () => {
    const parts = splitForm(
      [
        { text: 'Describe one thing you changed after the' },
        { text: 'handover and why it mattered' },
        { text: 'Made-up answer', box: 0 },
      ],
      true,
    );
    expect(parts).toEqual([{ label: 'Describe one thing you changed after the handover and why it mattered', answer: 'Made-up answer' }]);
  });
  it('keeps an answer split by a page break as one, without the page header', async () => {
    const { layoutForEvent } = await import('./documentTypes');
    const pages = [
      [{ text: 'Made-up Form' }, { text: 'Reflection' }, { text: 'First half', box: 0 }],
      [{ text: '02/01/2027, 10:15 Kaizen' }, { text: 'second half', box: 0 }, { text: 'Next heading' }, { text: 'Other', box: 1 }, { text: '2/2' }],
    ];
    const { lines, boxed } = layoutForEvent(pages, { page: 1, lastPage: 2, title: 'Made-up Form' });
    expect(splitForm(lines, boxed)).toEqual([
      { label: 'Reflection', answer: 'First half second half' },
      { label: 'Next heading', answer: 'Other' },
    ]);
  });
  it('starts the second of two same-titled forms on one page at its own title', async () => {
    const { layoutForEvent } = await import('./documentTypes');
    const pages = [[{ text: 'Made-up Form' }, { text: 'Date' }, { text: '1 Jan 2027', box: 0 }, { text: 'Made-up Form' }, { text: 'Date' }, { text: '2 Feb 2027', box: 1 }]];
    const first = layoutForEvent(pages, { page: 1, title: 'Made-up Form' }, 'Made-up Form', 0);
    const second = layoutForEvent(pages, { page: 1, title: 'Made-up Form' }, undefined, 1);
    expect(splitForm(first.lines, true)).toEqual([{ label: 'Date', answer: '1 Jan 2027' }]);
    expect(splitForm(second.lines, true)).toEqual([{ label: 'Date', answer: '2 Feb 2027' }]);
  });
});
