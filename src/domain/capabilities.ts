// Kaizen key capability codes, for example "DO4 CLO4 KC2" and "DO3 CLO3 KC3.3".
//
// The spec saw both a whole and a decimal KC number. Until more real entries are seen
// (spec: Uncertain), the app assumes "KC3.3" inside domain 3 is the same capability as
// "KC3" in domain 3's own list, i.e. the decimal form is <domain>.<number>. Codes that
// do not fit this rule are kept and shown as "Unrecognised" rather than dropped.

const CODE_RE = /DO\s*(\d+)\s+CLO\s*(\d+)\s+KC\s*(\d+)(?:\.(\d+))?/gi;

export interface ParsedCode {
  domain: number;
  clo: number;
  /** Capability number within its domain, after normalising "KC3.3" to 3. */
  kc: number;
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
    let kc: number;
    let key: string;
    if (second === undefined) {
      kc = first;
      key = canonicalKey(domain, kc);
    } else if (first === domain) {
      kc = second;
      key = canonicalKey(domain, kc);
    } else {
      // Unknown numbering style: keep it distinct so it is not miscounted.
      kc = NaN;
      key = `DO${domain} CLO${clo} KC${first}.${second}`;
    }
    out.push({ domain, clo, kc, raw: m[0].replace(/\s+/g, ' ').toUpperCase(), key });
  }
  return out;
}

export function normaliseCode(code: string): string | undefined {
  return extractCodes(code)[0]?.key;
}
