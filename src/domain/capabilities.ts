// Kaizen key capability codes, for example "DO4 CLO4 KC2" and "DO3 CLO3 KC3.3".
//
// The Core syllabus V2 lists the four mandatory procedures under one capability,
// "Undertakes key procedures" (domain 3, KC3), and Kaizen prints lumbar puncture as
// "Key Capability 3.3 ... (DO3 CLO3 KC3.3)". So a decimal code is read as
// KC<capability>.<part>: KC3.3 counts towards KC3, and is also tracked as part 3.
// Codes outside the rulebook's list are kept and shown as "Unrecognised", not dropped.

const CODE_RE = /DO\s*(\d+)\s+CLO\s*(\d+)\s+KC\s*(\d+)(?:\.(\d+))?/gi;

export interface ParsedCode {
  domain: number;
  clo: number;
  /** Capability number within its domain: 3 for both "KC3" and "KC3.3". */
  kc: number;
  /** The part after the dot, e.g. 3 for "KC3.3". */
  sub?: number;
  /** The code as printed. */
  raw: string;
  /** The canonical key used for matching, e.g. "DO3 CLO3 KC3". */
  key: string;
}

export function canonicalKey(domain: number, kc: number): string {
  return `DO${domain} CLO${domain} KC${kc}`;
}

/** Pull every capability code out of a piece of text (a pasted list, or a PDF line). */
export function extractCodes(text: string): ParsedCode[] {
  const out: ParsedCode[] = [];
  for (const m of text.matchAll(CODE_RE)) {
    const domain = Number(m[1]);
    const clo = Number(m[2]);
    const first = Number(m[3]);
    const second = m[4] !== undefined ? Number(m[4]) : undefined;
    out.push({
      domain,
      clo,
      kc: first,
      sub: second,
      raw: m[0].replace(/\s+/g, ' ').toUpperCase(),
      key: canonicalKey(domain, first),
    });
  }
  return out;
}

export function normaliseCode(code: string): string | undefined {
  return extractCodes(code)[0]?.key;
}
