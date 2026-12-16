// Keyword matcher (workflow 2). Suggests the most likely key capabilities for a write-up,
// with the words that matched. Runs on this device only, and only on text that has
// already passed the de-identification guard. Learning from confirmed links is stored on
// this device only.

import { canonicalKey } from '../domain/capabilities';
import type { Rulebook } from '../rules/types';
import { KAIZEN_HINTS, SYNONYMS } from './synonyms';

const STOPWORDS = new Set(
  ('a an and are as at be been being both but by can could did do does for from had has have he her his how i if in ' +
    'including into is it its may me more most my no not of on or other our over own same she should so some such than ' +
    'that the their them then there these they this those through to too under up very was we were what when where ' +
    'which while who whom why will with within would you your also across range appropriate effectively ' +
    'demonstrates demonstrating understands applies following relevant relation regard well both using ' +
    'baby babies child children young people person families family carers/families').split(/\s+/),
);

/** A light stemmer: enough to match "manages" with "managed" and "management". */
export function stem(word: string): string {
  let w = word.toLowerCase();
  for (const suf of ['ational', 'ments', 'ment', 'ings', 'ing', 'ions', 'ion', 'ies', 'ied', 'es', 'ed', 'ly', 's']) {
    if (w.length - suf.length >= 4 && w.endsWith(suf)) {
      w = w.slice(0, -suf.length);
      break;
    }
  }
  return w;
}

export function tokens(text: string): { word: string; stem: string }[] {
  // Redaction labels such as [NAME] are not words of the write-up.
  return (text.replace(/\[[a-zA-Z]+\]/g, ' ').toLowerCase().match(/[a-z][a-z'-]+/g) ?? [])
    .filter((w) => w.length > 2 && !STOPWORDS.has(w))
    .map((word) => ({ word, stem: stem(word) }));
}

export interface Suggestion {
  code: string;
  domain: number;
  text: string;
  score: number;
  /** Words or phrases from the write-up that matched, for highlighting. */
  matched: string[];
}

/** Learned weights: code -> stem -> times confirmed. Stored on this device only. */
export type Learning = Record<string, Record<string, number>>;

interface CapIndex {
  code: string;
  domain: number;
  text: string;
  stems: Set<string>;
  loStems: Set<string>;
}

const indexCache = new WeakMap<Rulebook, { caps: CapIndex[]; idf: Map<string, number> }>();

function buildIndex(rulebook: Rulebook) {
  const cached = indexCache.get(rulebook);
  if (cached) return cached;
  const caps: CapIndex[] = rulebook.domains.flatMap((d) =>
    d.keyCapabilities.map((k) => ({
      code: canonicalKey(d.number, k.kc),
      domain: d.number,
      text: k.text,
      stems: new Set(tokens(k.text).map((t) => t.stem)),
      loStems: new Set(tokens(`${d.name} ${d.learningOutcome}`).map((t) => t.stem)),
    })),
  );
  // Rare words across capabilities count for more.
  const df = new Map<string, number>();
  for (const c of caps) for (const s of c.stems) df.set(s, (df.get(s) ?? 0) + 1);
  const idf = new Map([...df].map(([s, n]) => [s, Math.log(1 + caps.length / n)]));
  const result = { caps, idf };
  indexCache.set(rulebook, result);
  return result;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function suggest(
  rulebook: Rulebook,
  text: string,
  opts: { learning?: Learning; hints?: string[]; limit?: number } = {},
): Suggestion[] {
  const { caps, idf } = buildIndex(rulebook);
  const toks = tokens(text);
  const textStems = new Map<string, string>();
  for (const t of toks) if (!textStems.has(t.stem)) textStems.set(t.stem, t.word);
  const lower = ` ${text.toLowerCase().replace(/\s+/g, ' ')} `;

  const scores = new Map<string, { score: number; matched: Set<string> }>();
  const add = (code: string, n: number, word: string) => {
    const s = scores.get(code) ?? { score: 0, matched: new Set<string>() };
    s.score += n;
    s.matched.add(word);
    scores.set(code, s);
  };

  // Syllabus wording.
  for (const c of caps) {
    for (const [st, word] of textStems) {
      if (c.stems.has(st)) add(c.code, idf.get(st) ?? 1, word);
      else if (c.loStems.has(st)) add(c.code, 0.25, word);
    }
  }
  // Clinical synonyms.
  for (const syn of SYNONYMS) {
    for (const phrase of syn.phrases) {
      if (new RegExp(`(?<![a-z])${escapeRe(phrase)}(?![a-z])`, 'i').test(lower)) {
        for (const code of syn.codes) add(code, 3, phrase);
      }
    }
  }
  // Kaizen "Clinical problem" / "Clinical setting" hints.
  for (const h of opts.hints ?? []) {
    for (const rule of KAIZEN_HINTS) if (rule.re.test(h)) for (const code of rule.codes) add(code, 1.5, h);
  }
  // What the trainee has confirmed before.
  for (const [code, words] of Object.entries(opts.learning ?? {})) {
    for (const [st, n] of Object.entries(words)) {
      const word = textStems.get(st);
      if (word) add(code, 0.5 * Math.log(1 + n), word);
    }
  }

  const byCode = new Map(caps.map((c) => [c.code, c]));
  return [...scores.entries()]
    .filter(([code]) => byCode.has(code))
    .map(([code, s]) => ({ code, domain: byCode.get(code)!.domain, text: byCode.get(code)!.text, score: s.score, matched: [...s.matched] }))
    .sort((a, b) => b.score - a.score)
    .slice(0, opts.limit ?? 5);
}

/** Kaizen says linking more than 2 to 3 capabilities across 2 domains is exceptional. */
export function recommended(suggestions: Suggestion[]): Suggestion[] {
  const out: Suggestion[] = [];
  const domains = new Set<number>();
  const top = suggestions[0]?.score ?? 0;
  for (const s of suggestions) {
    if (out.length >= 3) break;
    if (s.score < top * 0.5) break;
    if (!domains.has(s.domain) && domains.size >= 2) continue;
    domains.add(s.domain);
    out.push(s);
  }
  return out;
}

/** Records a confirmed link: the write-up's words count a little more for that code next time. */
export function learn(learning: Learning, text: string, codes: string[]): Learning {
  const next: Learning = { ...learning };
  const stems = new Set(tokens(text).map((t) => t.stem));
  for (const code of codes) {
    const words = { ...(next[code] ?? {}) };
    for (const s of stems) words[s] = (words[s] ?? 0) + 1;
    next[code] = words;
  }
  return next;
}
