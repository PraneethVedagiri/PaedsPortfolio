// Reads the made-up sample PDF (test-fixtures/, built by scripts/make-sample-pdf.ts) with
// PDF.js, as the browser does, and checks the parser finds what a person counted by hand.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SAMPLE_MINI_CEX_FILE, SAMPLE_NAMES } from '../test/kaizenSample';
import { detect } from '../privacy/guard';
import { parseKaizen } from './parseKaizen';
import { itemsToLines, type TextItem } from './pdfText';

async function readLines(path: string): Promise<string[][]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(path)), disableFontFace: true }).promise;
  const pages: string[][] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    const items: TextItem[] = [];
    for (const it of content.items) if ('str' in it) items.push({ str: it.str, x: it.transform[4], y: it.transform[5], width: it.width });
    pages.push(itemsToLines(items));
  }
  return pages;
}

describe('made-up sample PDF', () => {
  it('finds every event a person counted by hand, with type, date and codes', async () => {
    const r = parseKaizen(await readLines('test-fixtures/sample-kaizen-report.pdf'));
    expect(r.events.map((e) => [e.type ?? 'UNKNOWN', e.date])).toEqual([
      ['CBD', '2026-06-08'],
      ['DOPS', '2026-07-12'],
      ['SAFEGUARDING_CBD', '2026-09-03'],
      ['LEADER', '2026-10-05'],
      ['UNKNOWN', undefined],
    ]);
    expect(r.events[0].capabilityCodes).toEqual(['DO4 CLO4 KC2', 'DO4 CLO4 KC3']);
    expect(r.events[2].significantConcerns).toBe(true);
    expect(r.events[2].texts.map((t) => t.label)).toContain('Case summary and safeguarding concerns');
    expect(JSON.stringify(r.events)).not.toContain(SAMPLE_NAMES.assessor);
  });

  it('reads a single-form Mini-CEX as one entry, with the feedback kept as text', async () => {
    const r = parseKaizen(await readLines(`test-fixtures/${SAMPLE_MINI_CEX_FILE}`), { fileName: SAMPLE_MINI_CEX_FILE });
    expect(r.events.map((e) => [e.type, e.date])).toEqual([['MINI_CEX', '2026-02-04']]);
    expect(r.events[0].texts.map((t) => t.label)).toEqual(['Case summary', 'Areas to consider']);
    // "born in good condition" is not a date of birth.
    const reasons = detect(r.events[0].texts[0].raw, { knownNames: r.namesForGuard }).map((f) => f.reason);
    expect(reasons).not.toContain('date of birth');
  });
});
