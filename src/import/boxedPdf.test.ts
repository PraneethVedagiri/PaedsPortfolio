// Reads the made-up boxed forms (test-fixtures/, built by scripts/make-boxed-pdf.ts) with PDF.js,
// as the browser does, and checks the app tells the form's headings from the answers in its boxes.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { draftType, layoutForEvent, readWithType, splitForm } from './documentTypes';
import { parseKaizen } from './parseKaizen';
import { readDocument } from './pdfText';

const FILE_1 = '2023_Progress+_Clinical_Supervisor_Trainer_Report_2026_11_14.pdf';
const FILE_2 = '2023_Progress+_Clinical_Supervisor_Trainer_Report_2027_02_20.pdf';

async function read(file: string) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(`test-fixtures/${file}`)), disableFontFace: true }).promise;
  return readDocument(doc as never, pdfjs.OPS as unknown as Record<string, number>);
}

async function partsOf(file: string) {
  const r = await read(file);
  const parsed = parseKaizen(r.pages, { fileName: file });
  expect(parsed.events).toHaveLength(1);
  const ev = parsed.events[0];
  const { lines, boxed } = layoutForEvent(r.layout, ev);
  return { ev, boxed, parts: splitForm(lines, boxed) };
}

describe('a made-up form the app has no rules for', () => {
  it('finds the answer boxes, and takes headings from outside them and answers from inside', async () => {
    const { ev, boxed, parts } = await partsOf(FILE_1);
    expect(ev.type).toBeUndefined();
    expect(boxed).toBe(true);
    expect(parts.map((p) => p.label)).toEqual([
      'Date of report',
      'Clinical supervisor',
      'Overall progress in this post',
      'Areas of strength',
      'Areas for development',
      'Any concerns about progress?',
      'Curriculum key capabilities',
    ]);
    expect(parts[3].answer).toMatch(/^Made-up text: calm and organised .* without being asked\.$/);
  });

  it('drafts a type whose guesses fit, and which holds no answers', async () => {
    const { ev, parts } = await partsOf(FILE_1);
    const d = draftType(ev.title, parts);
    expect(d.name).toBe("Clinical Supervisor's Trainer Report");
    expect(d.countsAs).toBe('supervisorReport');
    expect(d.fields.map((f) => f.role)).toEqual(['date', 'nameOrPlace', 'choice', 'freeText', 'freeText', 'yesNo', 'capabilities']);
    const saved = JSON.stringify(d);
    for (const bit of ['Quillon', 'Imaginary', 'calm and organised', 'Meeting expectations', '14 NOV']) expect(saved).not.toContain(bit);
  });

  it('reads the next form of that kind with the saved type', async () => {
    const first = await partsOf(FILE_1);
    const type = draftType(first.ev.title, first.parts);
    const { parts } = await partsOf(FILE_2);
    const r = readWithType(type, parts);
    expect(r.date).toBe('2027-02-20');
    expect(r.capabilityCodes).toEqual(['DO2 CLO2 KC1']);
    expect(r.significantConcerns).toBe(false);
    expect(r.texts.map((t) => t.label)).toEqual(['Overall progress in this post', 'Areas of strength', 'Areas for development', 'Any concerns about progress?']);
    expect(r.namesForGuard).toEqual(['Dr Ottoline Fenwhistle']);
    expect(JSON.stringify(r.texts)).not.toContain('Fenwhistle');
  });
});
