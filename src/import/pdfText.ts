// Reads the text of a PDF inside the browser with Mozilla's PDF.js. Nothing is uploaded:
// the file is read from the trainee's device into memory, and the worker script is
// served from the app's own address.

export interface TextItem {
  str: string;
  /** x and y of the text's baseline, in PDF units (y grows upwards). */
  x: number;
  y: number;
  width: number;
}

/** Groups positioned text items into lines, top to bottom, left to right. */
export function itemsToLines(items: TextItem[], tolerance = 2): string[] {
  const rows: { y: number; items: TextItem[] }[] = [];
  for (const it of items) {
    if (!it.str) continue;
    const row = rows.find((r) => Math.abs(r.y - it.y) <= tolerance);
    if (row) row.items.push(it);
    else rows.push({ y: it.y, items: [it] });
  }
  rows.sort((a, b) => b.y - a.y);
  return rows
    .map((r) => {
      const sorted = r.items.sort((a, b) => a.x - b.x);
      let line = '';
      let end = -Infinity;
      for (const it of sorted) {
        // Insert a space where there is a visible gap between two pieces of text.
        if (line && it.x - end > 1 && !line.endsWith(' ') && !it.str.startsWith(' ')) line += ' ';
        line += it.str;
        end = it.x + it.width;
      }
      return line.replace(/\s+/g, ' ').trim();
    })
    .filter((l) => l.length > 0);
}

/** Every page's lines, in page order. */
export async function readPdfLines(data: ArrayBuffer): Promise<string[][]> {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const task = pdfjs.getDocument({
    data: new Uint8Array(data),
    disableFontFace: true,
    useSystemFonts: false,
    // Never fetch anything: no remote fonts, character maps or range requests.
    disableRange: true,
    disableStream: true,
    disableAutoFetch: true,
  });
  const doc = await task.promise;
  try {
    const pages: string[][] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const items: TextItem[] = [];
      for (const it of content.items) {
        if (!('str' in it)) continue;
        items.push({ str: it.str, x: it.transform[4], y: it.transform[5], width: it.width });
      }
      pages.push(itemsToLines(items));
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
