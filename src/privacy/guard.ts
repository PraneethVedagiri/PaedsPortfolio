// De-identification guard. Runs entirely on this device, before any free text is stored,
// matched or read by a model. When in doubt it flags: over-flagging is the safer failure.
//
// Layers (from the build spec):
//   1. Names already in the PDF (assessors, supervisors, the trainee, Location lines).
//   2. Fixed patterns: NHS numbers (with check digit), dates, postcodes, phone numbers,
//      email addresses, hospital-number-like codes, street addresses, titles + names.
//   3. Word lists: common first names and UK places (interim lists, see wordLists.ts),
//      with a medical eponym allow-list to stop common false alarms.
//   Strict mode (Safeguarding CbD) adds family relationships next to a name or initial,
//   single capital initials, school and nursery names, reference numbers, and ages.
//
// No automatic de-identification is perfect. The trainee stays responsible for what they write.

import { COMMON_FIRST_NAMES, MEDICAL_EPONYMS, UK_PLACES } from './wordLists';

export type FindingKind = 'NAME' | 'PLACE' | 'DATE' | 'ID' | 'CONTACT' | 'AGE';

export interface Finding {
  start: number;
  end: number;
  text: string;
  kind: FindingKind;
  /** Plain reason shown to the trainee, e.g. "looks like a name". */
  reason: string;
}

export interface GuardOptions {
  /** Names and places read from the PDF's labelled fields (layer 1). Kept in memory only. */
  knownNames?: string[];
  /** Words the trainee has marked "Not identifying". */
  allowList?: string[];
  /** Stricter rules for Safeguarding CbD entries. */
  strict?: boolean;
}

/** NHS number check digit (modulus 11). */
export function isValidNhsNumber(digits: string): boolean {
  const d = digits.replace(/\D/g, '');
  if (d.length !== 10) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(d[i]) * (10 - i);
  let check = 11 - (sum % 11);
  if (check === 11) check = 0;
  if (check === 10) return false;
  return check === Number(d[9]);
}

const MONTHS = 'Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';

interface PatternRule {
  re: RegExp;
  kind: FindingKind;
  reason: string;
  test?: (m: RegExpMatchArray) => boolean;
  /** Only in strict mode. */
  strictOnly?: boolean;
  /** Which capture group is the identifying part (default the whole match). */
  group?: number;
}

/** Words that describe a kind of site rather than name one, so "the Children's Ward" is not flagged. */
const GENERIC_SITE_WORDS = new Set(
  ("the a an this that our their his her local district general teaching university community children's childrens " +
    "paediatric paediatrics neonatal maternity day private nhs foundation trust hospital hospitals ward wards clinic " +
    "surgery practice medical health centre of and & gp main acute admissions assessment short stay high dependency " +
    "outpatient outpatients tertiary regional specialist emergency urgent care intensive allergy asthma diabetes epilepsy cardiology respiratory gastro neurology renal endocrine oncology haematology fracture sexual walk-in out hours virtual").split(' '),
);

/** True when a site phrase holds at least one word that names it, rather than only generic words. */
function isNamedSite(phrase: string): boolean {
  return phrase.split(/\s+/).some((w) => !GENERIC_SITE_WORDS.has(w.toLowerCase()));
}

const PATTERNS: PatternRule[] = [
  { re: /\b\d{3}[ -]?\d{3}[ -]?\d{4}\b/g, kind: 'ID', reason: 'NHS number', test: (m) => isValidNhsNumber(m[0]) },
  { re: /\b(?:DOB|D\.O\.B\.?|date of birth)\b[:\s]*[^\s,.;]+(?:[ /.-][^\s,.;]+){0,2}/gi, kind: 'DATE', reason: 'date of birth' },
  // "born" only counts when a date follows: "born on 3 May", "born 03/05", not "born in good condition".
  {
    re: new RegExp(`\\bborn\\s+(?:on\\s+)?(?:\\d{1,2}(?:st|nd|rd|th)?[ /.-]?(?:\\d{1,2}|${MONTHS})\\.?(?:[ /.-]\\d{2,4})?|(?:${MONTHS})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?)`, 'gi'),
    kind: 'DATE',
    reason: 'date of birth',
  },
  { re: /\b\d{1,2}[/.-]\d{1,2}[/.-](?:\d{4}|\d{2})\b/g, kind: 'DATE', reason: 'full date' },
  { re: new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTHS})\\.?,?\\s+\\d{4}\\b`, 'gi'), kind: 'DATE', reason: 'full date' },
  { re: new RegExp(`\\b(?:${MONTHS})\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}\\b`, 'gi'), kind: 'DATE', reason: 'full date' },
  { re: /\b(?:GIR ?0AA|[A-PR-UWYZ][A-HK-Y]?\d[A-Z\d]? ?\d[ABD-HJLNP-UW-Z]{2})\b/gi, kind: 'PLACE', reason: 'UK postcode' },
  { re: /(?:\+44\s?|\b0)(?:\d\s?){9,10}\b/g, kind: 'CONTACT', reason: 'phone number' },
  { re: /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, kind: 'CONTACT', reason: 'email address' },
  // Hospital numbers vary by trust (Uncertain), so anything letter(s)+digits or a long
  // run of digits is flagged.
  { re: /\b[A-Z]{1,3}\d{5,9}\b/g, kind: 'ID', reason: 'looks like a hospital number' },
  { re: /\b\d{6,9}\b/g, kind: 'ID', reason: 'long number, may be a hospital number' },
  {
    re: /\b\d{1,4}[a-z]?\s+(?:[A-Z][a-z]+\s){1,3}(?:Road|Rd|Street|St|Lane|Ln|Avenue|Ave|Close|Drive|Dr|Way|Crescent|Court|Place|Gardens|Terrace|Grove|Hill|Park|Square|Walk|Row|Mews)\b/g,
    kind: 'PLACE',
    reason: 'street address',
  },
  {
    // Named hospitals, practices and wards, e.g. "Royal Hospital", "St Mary's Infirmary", "Rainbow Ward".
    re: /\b(?:(?:[A-Z][a-zA-Z'-]*|of|and|&)\s){1,5}(?:Hospital|Hospitals|Infirmary|Hospice|Clinic|Surgery|Practice|Medical Centre|Health Centre|Medical Practice|(?:NHS\s)?(?:Foundation\s)?Trust|Ward)\b(?:\s(?:of|for)(?:\s[A-Z][a-zA-Z'-]*){1,3})?/g,
    kind: 'PLACE',
    reason: 'hospital, practice or ward name',
    test: (m) => isNamedSite(m[0]),
  },
  {
    re: /\b(?:Mr|Mrs|Ms|Miss|Mx|Dr|Prof|Baby|Master|Sister|Nurse)\.?\s+([A-Z][a-zA-Z'-]+)/g,
    kind: 'NAME',
    reason: 'title followed by a name',
    group: 1,
  },
  {
    re: /\b(\d{1,2})[- ](?:year|yr|month|week|day)s?[- ]old\b[^.]{0,40}?\b(?:on|born|dob)\b/gi,
    kind: 'AGE',
    reason: 'age written next to a date',
  },
  // --- Strict mode (Safeguarding CbD) ---
  {
    re: /\b(?:mum|mother|dad|father|step-?(?:mum|dad|father|mother)|partner|boyfriend|girlfriend|brother|sister|sibling|aunt|uncle|grandma|grandad|grandmother|grandfather|nan|carer|foster carer|cousin)(?:'s\s+(?:partner|boyfriend|girlfriend|friend))?\s+([A-Z](?:[a-z'-]+)?)\b/gi,
    kind: 'NAME',
    reason: 'family relationship next to a name or initial',
    group: 1,
    strictOnly: true,
  },
  { re: /(?<![.!?]\s|^)\b([B-HJ-Z])\b(?!\.\s*[a-z])/g, kind: 'NAME', reason: 'single capital initial', group: 1, strictOnly: true },
  {
    re: /\b(?:[A-Z][a-zA-Z'-]+\s){1,4}(?:Primary|Secondary|Infant|Junior|High|Grammar|Community)?\s?(?:School|Academy|Nursery|College|Pre-?school|Children's Centre)\b/g,
    kind: 'PLACE',
    reason: 'school or nursery name',
    strictOnly: true,
  },
  {
    re: /\b(?:ref(?:erence)?|case|crime|incident|court|CAD|log)\s*(?:no\.?|number|#)?\s*[:#]?\s*([A-Z0-9][A-Z0-9/-]{3,})/gi,
    kind: 'ID',
    reason: 'reference number (social care, police or court)',
    group: 1,
    strictOnly: true,
  },
  {
    re: /\b\d{1,2}\s?(?:years?|yrs?|months?|weeks?|days?)\s?(?:and\s\d{1,2}\s?(?:months?|weeks?|days?))?\s?(?:old)?\b/gi,
    kind: 'AGE',
    reason: 'exact age',
    strictOnly: true,
    test: (m) => /\d.*\d|old/i.test(m[0]) || /months?|weeks?|days?/i.test(m[0]),
  },
];

const MEDICAL_FOLLOWERS =
  /^(?:'s)?\s+(?:syndrome|disease|sign|test|score|scale|coma|criteria|classification|manoeuvre|palsy|purpura|reflex|fracture|repair|procedure|operation|protocol|tube|chart|position|block|competence|rule|rules|formula)\b/i;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function wordListFindings(text: string, words: Iterable<string>, kind: FindingKind, reason: string, caseSensitive: boolean): Finding[] {
  const out: Finding[] = [];
  const list = [...words].filter((w) => w.length >= 2);
  if (!list.length) return out;
  // Longest first, so "St Elsewhere Hospital" wins over "Elsewhere".
  list.sort((a, b) => b.length - a.length);
  const re = new RegExp(`(?<![\\w'-])(?:${list.map(escapeRe).join('|')})(?![\\w-]|['\u2019](?!s\\b))`, caseSensitive ? 'g' : 'gi');
  for (const m of text.matchAll(re)) out.push({ start: m.index!, end: m.index! + m[0].length, text: m[0], kind, reason });
  return out;
}

// Ordinary English and portfolio words. A name or place field in the PDF can run into the
// next question or sentence, so its words are only searched for when they are not one of these.
const ORDINARY_WORDS = new Set(
  (
    'a about above after again against all also am an and any are as at be because been before being below between both but by can could ' +
    'did do does doing done down during each few for from further had has have having he her here hers him his how i if in into is it its ' +
    'just me more most my no nor not now of off on once only or other our out over own same she should so some such than that the their ' +
    'them then there these they this those through to too under until up very was we were what when where which while who whom why will ' +
    'with would you your yes well good able use used using made make need needs needed new next way ways based within without across ' +
    'information handover handovers progress develop developed developing development feedback discussion discussed consider areas area ' +
    'case cases patient patients team teams plan plans assessment assessor trainee training clinical summary comments comment reflection ' +
    'learning practice skills skill management review reviewed action actions agreed further improve improvement strengths strength ' +
    'tool form forms section filled date event level grade core specialty supervisor supervisors educational doctor doctors nurse nurses ' +
    'shift shifts night day morning evening weekend ward wards clinic clinics department unit hospital trust service services ' +
    'safety safe risk risks concern concerns escalation escalate senior juniors junior colleague colleagues staff ' +
    'paediatric paediatrics paediatrician consultant registrar neonatal emergency setting please describe select comment explain'
  ).split(/\s+/),
);
// Form and grade abbreviations, never a name on their own.
const FORM_ABBREVIATIONS = /^(?:HAT|CBD|DOPS|MSF|ACAT|LEADER|DOC|CEX|MINI|ST\d|NHS|GMC|RCPCH|ePortfolio|Kaizen)$/i;

/** Splits names and Location lines from the PDF into the words worth searching for. */
// Ordinary words that are also real names or surnames. From a name field they are searched
// for with a capital letter only, so "Day said" is flagged but "on the day" is not.
const NAME_LIKE_ORDINARY = new Set(
  'day will good well case nurse field shift senior staff night morning evening doctor more young able made'.split(' '),
);

/** Name-like ordinary words from the PDF's name fields, to be matched with their capital. */
export function capitalisedNameTerms(names: string[]): string[] {
  const terms = new Set<string>();
  for (const n of names)
    for (const part of n.split(/[\s,()/;:]+/)) {
      const p = part.replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, '');
      if (NAME_LIKE_ORDINARY.has(p.toLowerCase()) && /^[A-Z]/.test(p)) terms.add(p[0].toUpperCase() + p.slice(1).toLowerCase());
    }
  return [...terms];
}

export function namesToSearchTerms(names: string[]): string[] {
  const terms = new Set<string>();
  for (const n of names) {
    const full = n.replace(/\s+/g, ' ').trim();
    if (full.length >= 3 && !ORDINARY_WORDS.has(full.toLowerCase()) && !FORM_ABBREVIATIONS.test(full)) terms.add(full);
    for (const part of full.split(/[\s,()/;:]+/)) {
      const p = part.replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, '');
      // Skip titles and short or generic words that would flag everything.
      if (p.length < 3 || /^(?:Dr|Mr|Mrs|Ms|Miss|Prof|van|von|der|den|del|della|the|and|of|NHS|Trust|Hospital|Hospitals|Foundation|University|Children|General|Royal|St|Saint|City|Unit|Ward|Centre|Center)$/i.test(p)) continue;
      if (ORDINARY_WORDS.has(p.toLowerCase()) || FORM_ABBREVIATIONS.test(p)) continue;
      terms.add(p);
    }
  }
  return [...terms];
}

export function detect(text: string, opts: GuardOptions = {}): Finding[] {
  const allow = new Set([...(opts.allowList ?? []), ...MEDICAL_EPONYMS].map((w) => w.toLowerCase()));
  const found: Finding[] = [];

  // Layer 1: names and places taken from this PDF.
  found.push(...wordListFindings(text, namesToSearchTerms(opts.knownNames ?? []), 'NAME', 'name or place from this PDF', false));
  found.push(...wordListFindings(text, capitalisedNameTerms(opts.knownNames ?? []), 'NAME', 'name or place from this PDF', true));

  // Layer 2: fixed patterns.
  for (const rule of PATTERNS) {
    if (rule.strictOnly && !opts.strict) continue;
    for (const m of text.matchAll(rule.re)) {
      if (rule.test && !rule.test(m)) continue;
      const g = rule.group ?? 0;
      const part = m[g];
      if (!part) continue;
      const offset = g === 0 ? 0 : m[0].indexOf(part);
      found.push({ start: m.index! + offset, end: m.index! + offset + part.length, text: part, kind: rule.kind, reason: rule.reason });
    }
  }

  // Layer 3: word lists. Capitalised words only, so "grace" in a sentence is less likely flagged.
  found.push(...wordListFindings(text, COMMON_FIRST_NAMES, 'NAME', 'looks like a name', true));
  found.push(...wordListFindings(text, UK_PLACES, 'PLACE', 'looks like a UK place', true));

  // Drop allow-listed words and merge overlaps (keep the longest).
  const kept = found
    .filter((f) => !allow.has(f.text.toLowerCase()))
    // An eponym followed by a medical word ("Down syndrome") is not a name.
    // An eponym followed by a medical word ("Down syndrome", "Glasgow Coma Scale") is not a name or place.
    .filter((f) => !((f.kind === 'NAME' || f.kind === 'PLACE') && MEDICAL_FOLLOWERS.test(text.slice(f.end))))
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: Finding[] = [];
  for (const f of kept) {
    const last = merged[merged.length - 1];
    if (last && f.start < last.end) {
      if (f.end > last.end) merged[merged.length - 1] = { ...last, end: f.end, text: text.slice(last.start, f.end) };
      continue;
    }
    merged.push(f);
  }
  return merged;
}

export type Decision = 'redact' | 'allow';

/** Applies the trainee's decisions. Every finding must have one. */
const NAME_LETTERS = 'ABCDEFGHJKLMNOPQRSTUVW'.split('');
const PLACE_LETTERS = ['X', 'Y', 'Z', 'W', 'V'];
const OTHER_LABELS: Record<Exclude<FindingKind, 'NAME' | 'PLACE'>, string> = {
  DATE: '[date]',
  ID: '[number]',
  CONTACT: '[contact]',
  AGE: '[age]',
};

/** Gives each redacted detail a generic stand-in that keeps the sentence readable: people
 * become A, B, C and places X, Y, Z. The same name gets the same letter every time it is
 * used with one instance, so share one instance across all the texts of an entry. */
export class Placeholders {
  private seen = new Map<string, string>();
  private names = 0;
  private places = 0;

  for(f: Pick<Finding, 'kind' | 'text'>): string {
    if (f.kind !== 'NAME' && f.kind !== 'PLACE') return OTHER_LABELS[f.kind];
    const key = `${f.kind}:${f.text.trim().toLowerCase()}`;
    const known = this.seen.get(key);
    if (known) return known;
    const n = f.kind === 'NAME' ? this.names++ : this.places++;
    const letters = f.kind === 'NAME' ? NAME_LETTERS : PLACE_LETTERS;
    const label = letters[n % letters.length] + (n >= letters.length ? String(Math.floor(n / letters.length) + 1) : '');
    this.seen.set(key, label);
    return label;
  }
}

export function applyDecisions(
  text: string,
  findings: Finding[],
  decisions: Decision[],
  placeholders: Placeholders = new Placeholders(),
): string {
  if (decisions.length !== findings.length || decisions.some((d) => d !== 'redact' && d !== 'allow')) {
    throw new Error('Every alert needs a decision before the text can be kept.');
  }
  let out = '';
  let pos = 0;
  findings.forEach((f, i) => {
    out += text.slice(pos, f.start);
    out += decisions[i] === 'redact' ? placeholders.for(f) : text.slice(f.start, f.end);
    pos = f.end;
  });
  return out + text.slice(pos);
}
