// Builds test-fixtures/sample-kaizen-report.pdf from the made-up sample in
// src/test/kaizenSample.ts. Run: node scripts/make-sample-pdf.ts
// The PDF contains only invented names, places and case details.
import { writeFileSync } from 'node:fs';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { SAMPLE_MINI_CEX_FILE, SAMPLE_MINI_CEX_PAGES, SAMPLE_PAGES } from '../src/test/kaizenSample.ts';

async function write(pages: string[][], name: string, title: string) {
const doc = await PDFDocument.create();
const font = await doc.embedFont(StandardFonts.Helvetica);
for (const lines of pages) {
  const page = doc.addPage([595, 842]);
  let y = 800;
  for (const line of lines) {
    // Wrap long lines the way a real report would.
    const words = line.split(' ');
    let current = '';
    const wrapped: string[] = [];
    for (const w of words) {
      const next = current ? `${current} ${w}` : w;
      if (font.widthOfTextAtSize(next, 9) > 515) {
        wrapped.push(current);
        current = w;
      } else current = next;
    }
    if (current) wrapped.push(current);
    for (const l of wrapped) {
      page.drawText(l, { x: 40, y, size: 9, font });
      y -= 13;
    }
  }
}
doc.setTitle(title);
writeFileSync(new URL(`../test-fixtures/${name}`, import.meta.url), await doc.save());
console.log(`wrote test-fixtures/${name}`);
}

await write(SAMPLE_PAGES, 'sample-kaizen-report.pdf', 'Made-up sample Kaizen report');
await write(SAMPLE_MINI_CEX_PAGES, SAMPLE_MINI_CEX_FILE, 'Made-up sample Mini-CEX');
