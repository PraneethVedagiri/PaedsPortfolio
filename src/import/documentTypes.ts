// Document types the trainee teaches the app, for Kaizen forms it has no rules for. Built on
// this device, without AI, from the layout of the form: on a Kaizen PDF each answer sits in a
// box under a heading, so text outside the boxes is the form and text inside is what was filled in.
//
// Privacy: a saved document type holds only the form's name, its headings and what each heading
// holds. Never an answer, a name or a place.

import { extractCodes } from '../domain/capabilities';
import { parseKaizenDate, type ParsedEvent } from './parseKaizen';
import type { LayoutLine } from './pdfText';

export const FIELD_ROLES = ['date', 'freeText', 'nameOrPlace', 'choice', 'yesNo', 'capabilities', 'partOfAnswer', 'ignore'] as const;
export type FieldRole = (typeof FIELD_ROLES)[number];

export const FIELD_ROLE_LABELS: Record<FieldRole, string> = {
  date: 'Date of event',
  freeText: 'Free text (kept after privacy check)',
  nameOrPlace: 'Name or place (never kept)',
  choice: 'Choice from a list',
  yesNo: 'Yes or no',
  capabilities: 'Capability codes',
  partOfAnswer: 'This is part of the answer above',
  ignore: 'Leave out',
};

export const FIELD_ROLE_HINTS: Record<FieldRole, string> = {
  date: 'Sets the entry’s date.',
  freeText: 'Kept on this device after the name and place check.',
  nameOrPlace: 'Used only to spot names in your text, then discarded.',
  choice: 'The option chosen is kept.',
  yesNo: 'Kept as yes or no. A yes to a question about concerns is flagged.',
  capabilities: 'Links the entry to your capabilities.',
  partOfAnswer: 'Joined onto the field above.',
  ignore: 'Not read.',
};

export const COUNTS_AS = ['supervisorReport', 'sle', 'reflection', 'other'] as const;
export type CountsAs = (typeof COUNTS_AS)[number];
export const COUNTS_AS_LABELS: Record<CountsAs, string> = {
  supervisorReport: 'Supervisor report',
  sle: 'Supervised learning event',
  reflection: 'Reflection',
  other: 'Other evidence',
};

export interface DocTypeField {
  label: string;
  role: FieldRole;
}

export interface DocumentType {
  id: string;
  name: string;
  /** The form's title, normalised (see normaliseTitle), which recognises it next time. */
  match: string;
  countsAs: CountsAs;
  fields: DocTypeField[];
  createdAt: string;
  /** How many entries have been imported with it. */
  used?: number;
}

/** A heading and what was written under it, read from one form. IN MEMORY ONLY. */
export interface FormPart {
  label: string;
  answer: string;
}

/** The form's title without the year and "Progress+" that Kaizen puts in front, in lower case. */
export function normaliseTitle(title: string): string {
  return title
    .replace(/^\d{4}\s+(?:RCPCH\s+)?Progress\+\s*/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const normLabel = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * The block of layout lines that belongs to an entry: from its title to the next entry's title.
 * `pages` is the whole PDF's layout; `next` is the title of the entry after it, if any.
 */
/** Lines a browser prints at the top and bottom of each page: date and time, the address, page numbers. */
export const PAGE_CHROME_RE = /^(?:\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}\b.*|https?:\/\/\S+.*|(?:page\s+)?\d+\s*(?:\/|of)\s*\d+)$/i;

/**
 * `skip` is how many earlier entries of the same PDF carry the same title and start on the same
 * page: those title lines belong to them, so this entry starts at the next one.
 */
export function layoutForEvent(pages: LayoutLine[][], ev: Pick<ParsedEvent, 'page' | 'lastPage' | 'title'>, nextTitle?: string, skip = 0): { lines: LayoutLine[]; boxed: boolean } {
  const from = ev.page - 1;
  const to = ev.lastPage ? ev.lastPage - 1 : pages.length - 1;
  const lines: LayoutLine[] = [];
  let started = false;
  for (let p = from; p <= to && p < pages.length; p++) {
    for (const l of pages[p]) {
      // The browser's page header and footer are not part of the form.
      if (l.box === undefined && PAGE_CHROME_RE.test(l.text.trim())) continue;
      // Box numbers are per page: make them unique across pages.
      const line = l.box === undefined ? { text: l.text } : { text: l.text, box: p * 1000 + l.box };
      if (!started) {
        if (l.box === undefined && normLabel(l.text) === normLabel(ev.title)) {
          if (skip > 0) skip--;
          else started = true;
        }
        continue;
      }
      if (nextTitle && l.box === undefined && normLabel(l.text) === normLabel(nextTitle)) return { lines, boxed: lines.some((x) => x.box !== undefined) };
      lines.push(line);
    }
  }
  // The title was not found as one line (it wrapped): fall back to every line of its pages.
  if (!started) {
    for (let p = from; p <= to && p < pages.length; p++) pages[p].forEach((l) => lines.push(l.box === undefined ? { text: l.text } : { text: l.text, box: p * 1000 + l.box }));
  }
  return { lines, boxed: lines.some((x) => x.box !== undefined) };
}

const HEADING_RE = /[:?]\s*$/;
/** A heading without the colon, spaces or "required" marks after it. */
const cleanLabel = (s: string) => s.replace(/[^\p{L}\p{N}?)]+$/u, '').trim();
const LABEL_VALUE_RE = /^([A-Z][^:]{1,70}):\s+(\S.*)$/;

/**
 * Splits a form into headings and answers. With answer boxes: the last line outside a box
 * before a box is its heading, and the box's lines are the answer. Without boxes (a layout the
 * app could not read): a line ending in ":" or "?" is a heading and the lines after it its answer.
 */
export function splitForm(lines: LayoutLine[], boxed: boolean): FormPart[] {
  const parts: FormPart[] = [];
  if (boxed) {
    let heading = '';
    let current: { box: number; part: FormPart } | undefined;
    // The part of the box just closed, while no line outside a box has come since: a box that
    // follows straight on with no heading (an answer split by a page break) is more of it.
    let justClosed: FormPart | undefined;
    for (const l of lines) {
      if (l.box === undefined) {
        const t = l.text.trim();
        // A "Label: value" line outside a box is a detail, not a question heading.
        if (LABEL_VALUE_RE.test(t)) heading = '';
        // A heading that wrapped: its second line starts in lower case, so join it on.
        else if (heading && /^[a-z(]/.test(t) && !/[:?.]\s*$/.test(heading)) heading = `${heading} ${t}`;
        else heading = t;
        current = undefined;
        justClosed = undefined;
        continue;
      }
      if (current && current.box === l.box) {
        if (l.text) current.part.answer = `${current.part.answer} ${l.text}`.trim();
        continue;
      }
      if (!heading && justClosed && !LABEL_VALUE_RE.test(l.text)) {
        if (l.text) justClosed.answer = `${justClosed.answer} ${l.text}`.trim();
        current = { box: l.box, part: justClosed };
        continue;
      }
      // A box with no heading above it whose lines read "Label: value" (Kaizen's panel at the
      // top of a form) holds its own headings: split each line at the colon.
      const own = !heading ? LABEL_VALUE_RE.exec(l.text) : null;
      if (own) {
        parts.push({ label: own[1].trim(), answer: own[2].trim() });
        current = undefined;
        continue;
      }
      const part = { label: cleanLabel(heading), answer: l.text };
      parts.push(part);
      current = { box: l.box, part };
      justClosed = part;
      heading = '';
    }
    return parts.filter((p) => p.label);
  }
  let current: FormPart | undefined;
  for (const l of lines) {
    if (HEADING_RE.test(l.text) && l.text.length <= 160) {
      current = { label: cleanLabel(l.text), answer: '' };
      parts.push(current);
    } else if (current) current.answer = `${current.answer} ${l.text}`.trim();
  }
  return parts;
}

const NAME_LABEL_RE = /\b(?:name|supervisor|assessor|observer|reviewer|registrar|consultant|educator|nurse|colleague|witness|trainer|completed by|filled in by|signed by|location|hospital|trust|site|ward|unit|department|gmc|email|address)\b/i;
const TITLE_PREFIX_RE = /^(?:Dr|Mr|Mrs|Ms|Miss|Mx|Prof(?:essor)?|Sister|Sr|Nurse)\.?\s+\S/;
/** Whether a short answer reads like a person's name: "Dr A Smith", or two to four capitalised words. */
export function looksLikePersonName(answer: string): boolean {
  const a = answer.trim();
  if (TITLE_PREFIX_RE.test(a)) return true;
  const words = a.split(/\s+/).filter(Boolean);
  return (
    words.length >= 2 &&
    words.length <= 4 &&
    words.every((w) => /^[A-Z][a-z'\u2019-]+$|^[A-Z]\.?$/.test(w) && !RATING_WORDS.test(w)) &&
    !YES_NO_RE.test(a)
  );
}
/** Words in pick-list answers ("Meeting Expectations", "Ward Round") that are never part of a name. */
const RATING_WORDS = /^(?:meeting|meets|met|expectations?|above|below|exceed(?:ed|s|ing)?|satisfactory|unsatisfactory|good|excellent|poor|competent|level|ward|round|clinic|shift|day|night|emergency|department|acute|general|community|neonatal|teaching|simulation|not|applicable|outcome|progress|fully|partly|partially|achieved|yes|no|and|the|of|on|in)$/i;
const NOT_NAME_LABEL_RE = /\b(?:comments?|report|feedback|reflection|summary|development|strengths?|objectives?|concerns?|progress)\b/i;
const YES_NO_RE = /^(?:yes|no|n\/a|not applicable)\b/i;

/** A first guess at what a heading holds, from the heading and the one answer seen. */
export function guessRole(part: FormPart): FieldRole {
  const a = part.answer.trim();
  const words = a.split(/\s+/).filter(Boolean).length;
  // An empty box, as on a blank form: guess from the heading alone.
  if (!a) {
    if (/\bdate\b/i.test(part.label)) return 'date';
    if (/capabilit/i.test(part.label)) return 'capabilities';
    if (NAME_LABEL_RE.test(part.label) && !NOT_NAME_LABEL_RE.test(part.label)) return 'nameOrPlace';
    if (/\?\s*$/.test(part.label) || /concern/i.test(part.label)) return 'yesNo';
    return 'freeText';
  }
  if (/\bdate\b/i.test(part.label) && parseKaizenDate(a)) return 'date';
  if (extractCodes(a).length) return 'capabilities';
  if (YES_NO_RE.test(a) && words <= 3) return 'yesNo';
  if (NAME_LABEL_RE.test(part.label) && !NOT_NAME_LABEL_RE.test(part.label) && words <= 8) return 'nameOrPlace';
  if (parseKaizenDate(a) && words <= 4) return 'date';
  // A short answer that reads like someone's name is never kept, whatever the heading says.
  if (words <= 5 && looksLikePersonName(a)) return 'nameOrPlace';
  if (words <= 5) return 'choice';
  return 'freeText';
}

/** A draft document type from one form, for the trainee to check. */
export function draftType(title: string, parts: FormPart[]): Omit<DocumentType, 'id' | 'createdAt'> {
  const seen = new Set<string>();
  const fields: DocTypeField[] = [];
  for (const p of parts) {
    const k = normLabel(p.label);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    fields.push({ label: p.label, role: guessRole(p) });
  }
  const name = title.replace(/^\d{4}\s+(?:RCPCH\s+)?Progress\+\s*/i, '').trim() || title;
  return { name, match: normaliseTitle(title), countsAs: /report/i.test(title) ? 'supervisorReport' : /reflect/i.test(title) ? 'reflection' : 'other', fields };
}

/** The saved document type this entry's title matches, if any. */
export function findType(types: DocumentType[] | undefined, title: string): DocumentType | undefined {
  const t = normaliseTitle(title);
  return t ? types?.find((d) => d.match === t) : undefined;
}

/** What a document type reads from one form. Names go to the guard only; nothing here is stored as is. */
export interface TypedRead {
  date?: string;
  texts: { label: string; raw: string }[];
  capabilityCodes: string[];
  significantConcerns: boolean;
  namesForGuard: string[];
}

/** Reads a form with a saved document type. Headings the type doesn't know are left out. */
export function readWithType(type: Pick<DocumentType, 'fields'>, parts: FormPart[]): TypedRead {
  const out: TypedRead = { texts: [], capabilityCodes: [], significantConcerns: false, namesForGuard: [] };
  const roles = new Map(type.fields.map((f) => [normLabel(f.label), f]));
  let last: { label: string; raw: string } | undefined;
  for (const p of parts) {
    const f = roles.get(normLabel(p.label));
    if (!f) continue;
    const a = p.answer.trim();
    switch (f.role) {
      case 'date':
        out.date ??= parseKaizenDate(a);
        break;
      case 'freeText':
      case 'choice':
        // A pick-list answer that reads like a name: the privacy check flags it before it is kept.
        if (f.role === 'choice' && TITLE_PREFIX_RE.test(a)) out.namesForGuard.push(a);
        if (a) out.texts.push((last = { label: f.label, raw: a }));
        break;
      case 'yesNo': {
        const yes = /^yes\b/i.test(a);
        if (/concern/i.test(f.label) && yes) out.significantConcerns = true;
        if (a) out.texts.push((last = { label: f.label, raw: yes ? 'Yes' : /^no\b/i.test(a) ? 'No' : a }));
        break;
      }
      case 'capabilities':
        out.capabilityCodes.push(...extractCodes(a).map((c) => c.raw));
        break;
      case 'nameOrPlace':
        out.namesForGuard.push(...a.split(/\n|,|;/).map((x) => x.trim()).filter((x) => x && !/^\d+$/.test(x)));
        break;
      case 'partOfAnswer':
        // A line of an answer read as a heading: join it, and its own answer, onto the one above.
        if (last) last.raw = `${last.raw} ${f.label} ${a}`.trim();
        break;
      case 'ignore':
        break;
    }
  }
  out.capabilityCodes = [...new Set(out.capabilityCodes)];
  return out;
}
