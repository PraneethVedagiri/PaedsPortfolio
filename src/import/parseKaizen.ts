// Turns the lines of a Kaizen PDF into events. Fixed text rules only (kaizenRules.ts):
// no AI and no server. Names and Location lines are collected into a search list for the
// de-identification guard and never put into an event. The caller must discard the list
// once the review is done.

import { extractCodes } from '../domain/capabilities';
import { isValidIsoDate } from '../domain/dates';
import { GRADES, type EventType, type Grade, type IsoDate, type MandatoryProcedure, type TriState } from '../domain/types';
import {
  COMPETENT_UNSUPERVISED_RE,
  CONCERNS_RE,
  CONSULTANT_RE,
  DATE_PATTERNS,
  FIELD_RULES,
  GENERATED_ON_RE,
  PROCEDURE_RULES,
  SIMULATED_RE,
  TITLE_RULES,
  UNKNOWN_TITLE_RE,
  type FieldRule,
  NOT_A_TITLE_RE,
  PROGRESS_TITLE_RE,
  typeFromFormName,
} from './kaizenRules';

export interface ParsedText {
  label: string;
  /** Raw text from the PDF. Must go through the guard before it is kept. */
  raw: string;
}

export interface ParsedEvent {
  /** Position in the PDF, for ordering and for the review screen. */
  index: number;
  page: number;
  /** The last page, when the entry runs over several pages of a one-form file. */
  lastPage?: number;
  title: string;
  /** Undefined when the title matched no rule ("unclassified"). */
  type?: EventType;
  date?: IsoDate;
  capabilityCodes: string[];
  significantConcerns: boolean;
  assessorIsConsultant: TriState;
  dops?: { mandatory?: boolean; procedure?: MandatoryProcedure; competentUnsupervised: boolean; simulated: boolean };
  texts: ParsedText[];
  /** Things the parser could not read, shown on the review screen. */
  warnings: string[];
}

export interface ParseResult {
  events: ParsedEvent[];
  /** Names and places read from labelled fields. IN MEMORY ONLY: for the guard, never stored. */
  namesForGuard: string[];
  generatedOn?: IsoDate;
  grade?: Grade;
  /** No text at all: probably a scanned image, which cannot be read without OCR. */
  looksScanned: boolean;
}

/** The report's own title line, which is not an event. */
const REPORT_HEADER_RE = /^All ePortfolio Report\b/i;

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// A name or Location field can run on into the next question or a sentence of free text,
// because the field ends only where the next known label starts. The field's first line is
// almost always the real value, so it is trusted unless it reads like a sentence. Later lines
// are kept only when they are short and every word is capitalised.
const NAME_JOINERS = /^(?:de|da|di|du|del|della|der|den|van|von|la|le|bin|binti|al|el|ap|ab|of|and|the|upon|on|in|for|at|&)$/i;
const isCapitalised = (w: string) => /^[^A-Za-z]*(?:[a-z]'|d')?[A-Z]/.test(w);
export function looksLikeNameOrPlace(p: string, firstLine = false): boolean {
  const t = p.trim().replace(/[.,]+$/, '');
  if (!t || /^\d+$/.test(t) || t.length > 160) return false;
  // A sentence: a question, an exclamation, or a full stop followed by a lower-case word.
  if (/[?!]/.test(t) || /\.\s+[a-z]/.test(t)) return false;
  // A form question or instruction rather than a value.
  if (/:\s*$/.test(p.trim()) || /^(?:Please|Describe|Comment|Select|Explain|Rate|What|How|Why|Give|List|Outline)\b/i.test(t)) return false;
  const words = t.split(/[\s;:]+/).filter((w) => /[A-Za-z]/.test(w));
  if (words.length === 0) return false;
  if (firstLine) {
    if (words.length > 14) return false;
    if (words.length <= 4 && words.every((w) => !/[A-Z]/.test(w))) return true; // "zebedee quillon"
    return words.filter((w) => !NAME_JOINERS.test(w) && !isCapitalised(w)).length <= 2;
  }
  return words.length <= 8 && words.every((w) => NAME_JOINERS.test(w) || isCapitalised(w));
}

/** The names and places worth keeping from a name or Location field's value. */
export function namesFromField(value: string): string[] {
  const out: string[] = [];
  value.split('\n').forEach((line, i) => {
    if (!looksLikeNameOrPlace(line, i === 0)) return;
    const t = line.trim().replace(/[.,]+$/, '');
    out.push(t, ...t.split(/[,;]/).map((x) => x.trim()).filter((x) => x && x !== t));
  });
  return out;
}

export function parseKaizenDate(text: string): IsoDate | undefined {
  const named = DATE_PATTERNS[0].exec(text);
  if (named) {
    const iso = `${named[3]}-${String(MONTHS.indexOf(named[2].toUpperCase().slice(0, 3)) + 1).padStart(2, '0')}-${named[1].padStart(2, '0')}`;
    return isValidIsoDate(iso) ? iso : undefined;
  }
  const slashed = DATE_PATTERNS[1].exec(text);
  if (slashed) {
    // UK order: DD/MM/YYYY.
    const iso = `${slashed[3]}-${slashed[2].padStart(2, '0')}-${slashed[1].padStart(2, '0')}`;
    return isValidIsoDate(iso) ? iso : undefined;
  }
  return undefined;
}

function matchTitle(line: string): { type?: EventType; unseen?: boolean } | null {
  for (const rule of TITLE_RULES) if (rule.re.test(line)) return { type: rule.type, unseen: rule.unseen };
  // Kaizen's single-form exports start with "<year> Progress+ <form name>".
  const m = PROGRESS_TITLE_RE.exec(line);
  if (m) {
    // A form name no rule knows is still a form's title: the start of an entry of unknown type,
    // which a document type the trainee teaches the app can read.
    return { type: typeFromFormName(m[1]) };
  }
  return null;
}

function matchField(line: string): { rule: FieldRule; rest: string } | null {
  for (const rule of FIELD_RULES) {
    const m = rule.re.exec(line);
    if (m && m.index === 0) return { rule, rest: line.slice(m[0].length).trim() };
  }
  return null;
}

const squash = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/** Rejoins long labels that the PDF wrapped over several lines. */
export function unwrapLabels(lines: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    for (const rule of FIELD_RULES) {
      if (!rule.full || rule.re.test(line)) continue;
      const full = squash(rule.full);
      if (line.length < 12 || !full.startsWith(squash(line))) continue;
      // Join following lines while the label is still incomplete.
      let j = i;
      let joined = line;
      while (j + 1 < lines.length && j - i < 3 && !rule.re.test(joined)) {
        j++;
        joined = `${joined} ${lines[j]}`;
      }
      if (rule.re.test(joined)) {
        line = joined;
        i = j;
      }
      break;
    }
    out.push(line);
  }
  return out;
}

const yes = (v: string): boolean | undefined => (/^\s*yes\b/i.test(v) ? true : /^\s*no\b/i.test(v) ? false : undefined);

interface Block {
  title: string;
  type?: EventType;
  unseen?: boolean;
  /** The type came from the file name, not from a title line. */
  fromFileName?: boolean;
  page: number;
  /** The last page the entry runs to, when it was joined across pages. */
  lastPage?: number;
  lines: string[];
}

/** A fingerprint of an event, so importing a newer PDF does not add it twice. */
export function importKey(ev: Pick<ParsedEvent, 'type' | 'date' | 'capabilityCodes' | 'dops'>): string {
  return [ev.type ?? '?', ev.date ?? '?', [...ev.capabilityCodes].sort().join(','), ev.dops?.procedure ?? ''].join('|');
}

export interface ParseOptions {
  /** The PDF's file name. Kaizen names single-form exports after the form, e.g.
   * "2023_Progress+_Mini-CEX_-_Mini_Clinical_Evaluation_Exercise_2026_12_16.pdf". */
  fileName?: string;
}

export function parseKaizen(pages: string[][], opts: ParseOptions = {}): ParseResult {
  const allText = pages.flat();
  const result: ParseResult = { events: [], namesForGuard: [], looksScanned: allText.join('').trim().length === 0 };

  // 1. Split into blocks at event titles.
  const blocks: Block[] = [];
  let current: Block | null = null;
  pages.forEach((rawLines, p) => {
    for (const line of unwrapLabels(rawLines)) {
      const title = matchTitle(line);
      const unknownTitle =
        !title &&
        line.length < 90 &&
        UNKNOWN_TITLE_RE.test(line) &&
        !NOT_A_TITLE_RE.test(line) &&
        !matchField(line) &&
        !REPORT_HEADER_RE.test(line);
      if (title || unknownTitle) {
        current = { title: line, type: title?.type, unseen: title?.unseen, page: p + 1, lines: [] };
        blocks.push(current);
        continue;
      }
      if (current) current.lines.push(line);
      else {
        // Report header, before the first event.
        const gen = GENERATED_ON_RE.exec(line);
        if (gen && !result.generatedOn) result.generatedOn = parseKaizenDate(gen[1]);
        const f = matchField(line);
        if (f?.rule.kind === 'grade') result.grade ??= GRADES.find((x) => new RegExp(`\\b${x}\\b`).test(f.rest));
        if (f?.rule.kind === 'discard' && f.rest) result.namesForGuard.push(...namesFromField(f.rest));
      }
    }
  });

  // A single-form export with no title line that a rule knows: the file name says the form.
  const fileType = opts.fileName ? typeFromFormName(opts.fileName.replace(/\.pdf$/i, '')) : undefined;
  // Kaizen names a one-form download "2026_Progress+_<form name>", even for a form no rule knows.
  const oneFormFile = !!opts.fileName && /^\d{4}[ _]+(?:RCPCH[ _]+)?Progress\+[ _]/i.test(opts.fileName);
  if (fileType || oneFormFile) {
    // A file named after one form holds exactly one entry. Anything that looked like a new
    // title inside it (a heading such as "Areas to consider for discussion and feedback", or
    // the form's title repeated at the top of each page) is joined back onto the first.
    if (blocks.length > 1) {
      const first = blocks[0];
      first.type ??= blocks.find((b) => b.type)?.type;
      for (const b of blocks.slice(1)) {
        if (b.title !== first.title) first.lines.push(b.title);
        first.lines.push(...b.lines);
        first.lastPage = b.page;
      }
      blocks.splice(1);
    }
    if (blocks.length === 0 && allText.some((l) => l.trim())) {
      blocks.push({ title: opts.fileName!, page: 1, lines: pages.flatMap((p) => unwrapLabels(p)) });
    }
    if (fileType && blocks.length === 1 && !blocks[0].type) {
      blocks[0].type = fileType;
      blocks[0].fromFileName = true;
    }
  }

  // 2. Read each block's fields.
  blocks.forEach((block, index) => {
    const ev: ParsedEvent = {
      index,
      page: block.page,
      lastPage: block.lastPage,
      title: block.title,
      type: block.type,
      capabilityCodes: [],
      significantConcerns: false,
      assessorIsConsultant: 'unknown',
      texts: [],
      warnings: [],
    };
    if (!block.type) ev.warnings.push('Type not recognised: choose it by hand or leave it out.');
    if (block.fromFileName) ev.warnings.push('Type taken from the file name: check it.');
    if (block.unseen) ev.warnings.push('This entry type has not been seen in a real Kaizen export yet: check it carefully.');

    // Collect each field's value: the rest of its line plus following lines up to the next field.
    // Free text and names can run over several lines; a short value on the label's own line
    // (a date, Yes/No, a grade) ends there. Lines outside any field are "orphans".
    const fields: { rule: FieldRule; value: string }[] = [];
    const orphanRuns: string[][] = [];
    let open: { rule: FieldRule; parts: string[] } | null = null;
    let orphan: string[] | null = null;
    const close = () => {
      if (open) fields.push({ rule: open.rule, value: open.parts.join('\n').trim() });
      open = null;
    };
    for (const line of block.lines) {
      const f = matchField(line);
      if (f) {
        close();
        orphan = null;
        const multiLine = f.rule.kind === 'freeText' || f.rule.kind === 'discard';
        if (f.rest && !multiLine) fields.push({ rule: f.rule, value: f.rest });
        else open = { rule: f.rule, parts: f.rest ? [f.rest] : [] };
      } else if (open) {
        (open as { parts: string[] }).parts.push(line);
      } else {
        if (!orphan) orphanRuns.push((orphan = []));
        orphan.push(line);
      }
    }
    close();

    let eventDate: IsoDate | undefined;
    let filledIn: IsoDate | undefined;
    let created: IsoDate | undefined;
    for (const { rule, value } of fields) {
      const firstLine = value.split('\n')[0] ?? '';
      switch (rule.kind) {
        case 'eventDate':
          eventDate ??= parseKaizenDate(firstLine);
          break;
        case 'filledInOn':
          filledIn ??= parseKaizenDate(firstLine);
          break;
        case 'createdOn':
          created ??= parseKaizenDate(firstLine);
          break;
        case 'assessorPosition':
          if (firstLine) ev.assessorIsConsultant = CONSULTANT_RE.test(firstLine) ? 'yes' : 'no';
          break;
        case 'dopsMandatory':
          ev.dops ??= { competentUnsupervised: false, simulated: false };
          if (/^mandatory/i.test(firstLine)) ev.dops.mandatory = true;
          else if (/^optional/i.test(firstLine)) ev.dops.mandatory = false;
          break;
        case 'dopsProcedure': {
          ev.dops ??= { competentUnsupervised: false, simulated: false };
          const proc = PROCEDURE_RULES.find((r) => r.re.test(firstLine));
          if (proc) ev.dops.procedure = proc.procedure;
          if (SIMULATED_RE.test(value)) ev.dops.simulated = true;
          break;
        }
        case 'dopsIndicator':
          ev.dops ??= { competentUnsupervised: false, simulated: false };
          ev.dops.competentUnsupervised = COMPETENT_UNSUPERVISED_RE.test(firstLine);
          break;
        case 'grade': {
          const g = GRADES.find((x) => new RegExp(`\\b${x}\\b`).test(firstLine));
          if (g && !result.grade) result.grade = g;
          break;
        }
        case 'discard':
          // Names and places: only into the guard's in-memory list.
          result.namesForGuard.push(...namesFromField(value));
          break;
        case 'freeText':
          if (value) ev.texts.push({ label: rule.label ?? 'Text', raw: value.replace(/\n/g, ' ') });
          break;
        case 'curriculum':
        case 'ignore':
          break;
      }
    }

    // A DOPS's unlabelled paragraph under the header is its case summary (spec). Other
    // unlabelled lines are not kept.
    if (block.type === 'DOPS' && orphanRuns.length) {
      const summary = orphanRuns[0].filter((l) => !extractCodes(l).length);
      if (summary.length) ev.texts.unshift({ label: 'Case summary', raw: summary.join(' ') });
    }

    ev.date = eventDate ?? filledIn ?? created;
    if (!ev.date) ev.warnings.push('No date found: enter it by hand.');
    // Read codes and the concerns answer from the whole entry, so a line break inside
    // "(DO4 CLO4 KC2)" or inside the question does not lose them.
    const joined = block.lines.join(' ');
    ev.capabilityCodes = [...new Set(extractCodes(joined).map((c) => c.raw))];
    const concerns = CONCERNS_RE.exec(joined);
    if (concerns) ev.significantConcerns = yes(concerns[1]) ?? false;

    if (ev.type === 'DOPS') {
      if (!ev.dops) ev.dops = { competentUnsupervised: false, simulated: false };
      if (ev.dops.mandatory === undefined) ev.warnings.push('Could not tell if this DOPS is mandatory or optional.');
      if (ev.dops.mandatory && !ev.dops.procedure) ev.warnings.push('Mandatory procedure not recognised: choose it by hand.');
    }
    result.events.push(ev);
  });

  return result;
}
