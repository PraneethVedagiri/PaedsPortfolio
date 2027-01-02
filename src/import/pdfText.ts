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

/** One line of a page, with the answer box it sits in, if any. */
export interface LayoutLine {
  text: string;
  /** Index of the answer box on its page that holds this line. Undefined: outside every box,
   * which on a Kaizen form means it is part of the form (a heading or a question). */
  box?: number;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

type Matrix = [number, number, number, number, number, number];
const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m: Matrix, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/**
 * The answer boxes on a page: drawn shapes big enough to hold a line of text, smaller than the
 * page, that hold no other box (a box around a whole section is a container, not an answer).
 */
export function answerBoxes(shapes: Box[], pageWidth: number, pageHeight: number): Box[] {
  const sized = shapes.filter((b) => {
    const w = b.x1 - b.x0;
    const h = b.y1 - b.y0;
    return w >= 40 && h >= 10 && !(w > pageWidth * 0.95 && h > pageHeight * 0.5);
  });
  const contains = (a: Box, b: Box) => a !== b && a.x0 <= b.x0 + 1 && a.y0 <= b.y0 + 1 && a.x1 >= b.x1 - 1 && a.y1 >= b.y1 - 1;
  const unique = sized.filter((b, i) => !sized.slice(0, i).some((o) => Math.abs(o.x0 - b.x0) < 1.5 && Math.abs(o.y0 - b.y0) < 1.5 && Math.abs(o.x1 - b.x1) < 1.5 && Math.abs(o.y1 - b.y1) < 1.5));
  return unique.filter((b) => !unique.some((o) => contains(b, o)));
}

/** Lines of a page, split by answer box: text inside a box and text outside it never share a line. */
export function itemsToLayout(items: TextItem[], boxes: Box[], tolerance = 2): LayoutLine[] {
  const boxOf = (it: TextItem) => {
    const cx = it.x + Math.min(it.width, 20) / 2;
    const cy = it.y + 2;
    const i = boxes.findIndex((b) => cx >= b.x0 && cx <= b.x1 && cy >= b.y0 && cy <= b.y1);
    return i < 0 ? undefined : i;
  };
  const groups = new Map<string, TextItem[]>();
  for (const it of items) {
    if (!it.str.trim()) continue;
    const k = String(boxOf(it) ?? 'out');
    groups.set(k, [...(groups.get(k) ?? []), it]);
  }
  const out: (LayoutLine & { y: number; x: number })[] = [];
  for (const [k, list] of groups) {
    const rows: { y: number; items: TextItem[] }[] = [];
    for (const it of list) {
      const row = rows.find((r) => Math.abs(r.y - it.y) <= tolerance);
      if (row) row.items.push(it);
      else rows.push({ y: it.y, items: [it] });
    }
    for (const r of rows) {
      const text = itemsToLines(r.items, Infinity)[0];
      if (text) out.push({ text, box: k === 'out' ? undefined : Number(k), y: r.y, x: Math.min(...r.items.map((i) => i.x)) });
    }
  }
  // An empty box still marks a question on a blank form: keep it as an empty line at its top.
  boxes.forEach((b, i) => {
    if (!groups.has(String(i))) out.push({ text: '', box: i, y: b.y1 - 2, x: b.x0 });
  });
  out.sort((a, b) => b.y - a.y || a.x - b.x);
  return out.map(({ text, box }) => (box === undefined ? { text } : { text, box }));
}

/** The outlines of every filled or stroked shape on a page, in page units. */
async function pageShapes(page: { getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[][] }> }, OPS: Record<string, number>): Promise<Box[]> {
  const list = await page.getOperatorList();
  const boxes: Box[] = [];
  let ctm: Matrix = [1, 0, 0, 1, 0, 0];
  const stack: Matrix[] = [];
  list.fnArray.forEach((fn, i) => {
    const args = list.argsArray[i];
    if (fn === OPS.save) stack.push(ctm);
    else if (fn === OPS.restore) ctm = stack.pop() ?? ctm;
    else if (fn === OPS.transform) ctm = multiply(ctm, args as Matrix);
    else if (fn === OPS.constructPath) {
      const minMax = args[2] as ArrayLike<number> | null | undefined;
      if (!minMax || minMax.length < 4 || !Number.isFinite(minMax[0])) return;
      const corners = [apply(ctm, minMax[0], minMax[1]), apply(ctm, minMax[2], minMax[3]), apply(ctm, minMax[0], minMax[3]), apply(ctm, minMax[2], minMax[1])];
      const xs = corners.map((c) => c[0]);
      const ys = corners.map((c) => c[1]);
      boxes.push({ x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) });
    }
  });
  return boxes;
}

export interface PdfRead {
  /** Every page's lines, in page order. */
  pages: string[][];
  /** The same pages, split by answer box. */
  layout: LayoutLine[][];
}

/** Reads a PDF on this device: its lines, and which of them sit inside an answer box. */
export async function readPdf(data: ArrayBuffer): Promise<PdfRead> {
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
    return await readDocument(doc as never, pdfjs.OPS as unknown as Record<string, number>);
  } finally {
    await task.destroy();
  }
}

interface PdfPage {
  view: number[];
  getTextContent(): Promise<{ items: ({ str: string; transform: number[]; width: number } | object)[] }>;
  getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[][] }>;
}

/** Reads an open PDF.js document: every page's lines, and the same lines split by answer box. */
export async function readDocument(doc: { numPages: number; getPage(i: number): Promise<PdfPage> }, OPS: Record<string, number>): Promise<PdfRead> {
  const pages: string[][] = [];
  const layout: LayoutLine[][] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const items: TextItem[] = [];
    for (const it of content.items) {
      if (!('str' in it)) continue;
      items.push({ str: it.str, x: it.transform[4], y: it.transform[5], width: it.width });
    }
    pages.push(itemsToLines(items));
    let boxes: Box[] = [];
    try {
      const [, , w, h] = page.view;
      boxes = answerBoxes(await pageShapes(page, OPS), w, h);
    } catch {
      // No shapes could be read: every line counts as outside a box.
    }
    layout.push(itemsToLayout(items, boxes));
  }
  return { pages, layout };
}

/** Every page's lines, in page order. */
export async function readPdfLines(data: ArrayBuffer): Promise<string[][]> {
  return (await readPdf(data)).pages;
}
