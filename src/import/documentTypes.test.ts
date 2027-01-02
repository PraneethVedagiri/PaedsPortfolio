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
