// Fingerprints of an imported entry, worked out on this device, so the same Kaizen entry is
// recognised when it comes back in another PDF: a newer full report, a single-form download, or
// the same form downloaded again on another day (which changes the file's bytes). Only one-way
// SHA-256 values are kept, never the text itself.
//
// Losing evidence is worse than seeing a duplicate, so an entry is only called the same for
// certain on strong evidence; a weaker match is shown as "You may have this already", unticked
// but still tickable.

import { importKey, type ParsedEvent } from './parseKaizen';

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Lower case, letters and digits only, so line breaks and spacing from the PDF do not matter. */
export function normaliseForPrint(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Fields filled from a pick-list, which many entries share word for word. */
const PICK_LIST_LABELS = new Set(['Clinical setting', 'Clinical problem', 'Category of abuse', 'Focus of encounter']);
/** Free text shorter than this is too likely to repeat ("N/A", "Good work") to count at all. */
const MIN_FIELD = 40;
/** A field this long is very unlikely to be the same in two different entries. */
const LONG_FIELD = 120;

type PrintSource = Pick<ParsedEvent, 'title' | 'type' | 'date' | 'capabilityCodes' | 'dops' | 'texts'> & { significantConcerns?: boolean };

/**
 * The entry's fingerprints. Only `a:` and `s:` say "the same entry" for certain:
 * - a: for an entry with at least 120 characters of free text: its type, date, DOPS answers,
 *   concerns, pick-list answers and all its free text. Capabilities are left out, so linking more later
 *   still matches, as does a single-form download of an entry from the full report.
 * - s: for an entry with little or no free text: the same plus its capabilities.
 * - k: the import key (type, date, capabilities, procedure). Two entries can share it.
 * - d: each free-text field of 40+ characters with its type, label and date;
 * - t: each long free-text field with its label, for a copy whose type or date could not be read;
 * - u: the whole entry as read (title, type, date and every field), the only fingerprint an entry
 *   with no type or date has. Weak, so only used to keep a left-out entry hidden.
 */
export async function entryPrints(ev: PrintSource): Promise<string[]> {
  const out = new Set<string>();
  const free = ev.texts.filter((t) => !PICK_LIST_LABELS.has(t.label) && normaliseForPrint(t.raw));
  const picks = ev.texts.filter((t) => PICK_LIST_LABELS.has(t.label));
  if (ev.type && ev.date) {
    out.add(`k:${await sha256(importKey(ev))}`);
    const fields = (xs: typeof ev.texts) => xs.map((t) => `${t.label}|${normaliseForPrint(t.raw)}`).sort().join('||');
    const freeLength = free.reduce((n, t) => n + normaliseForPrint(t.raw).length, 0);
    const d = ev.dops;
    const answers = d ? `${d.procedure ?? ''}|${d.mandatory ?? ''}|${d.competentUnsupervised}|${d.simulated}` : '';
    const whole = `${ev.type}|${ev.date}|${answers}|${ev.significantConcerns ?? ''}|${fields(picks)}|${fields(free)}`;
    if (freeLength >= LONG_FIELD) out.add(`a:${await sha256(whole)}`);
    else out.add(`s:${await sha256(`${whole}|${[...ev.capabilityCodes].sort().join(',')}`)}`);
  }
  for (const t of free) {
    const n = normaliseForPrint(t.raw);
    if (n.length < MIN_FIELD) continue;
    if (ev.type && ev.date) out.add(`d:${await sha256(`${ev.type}|${ev.date}|${t.label}|${n}`)}`);
    if (n.length >= LONG_FIELD) out.add(`t:${await sha256(`${t.label}|${n}`)}`);
  }
  const whole = [ev.title, ev.type ?? '', ev.date ?? '', ...ev.capabilityCodes, ...ev.texts.map((t) => `${t.label}|${t.raw}`)].map(normaliseForPrint).join('|');
  out.add(`u:${await sha256(whole)}`);
  return [...out];
}

/**
 * How sure it is that an entry with these prints is one already in `known`.
 * - 'sure': its `a:` or `s:` fingerprint matches (see above).
 * - 'maybe': the import key or some of the text matches, but not all of it: the trainee should
 *   look. Two Mini-CEX on one day linked to the same capability land here, not hidden.
 * - 'weak': only the whole-entry print matches (entries with no type or date).
 */
export function matchStrength(prints: string[], known: Set<string>): 'sure' | 'maybe' | 'weak' | undefined {
  const has = (kind: string) => prints.some((p) => p.startsWith(kind) && known.has(p));
  if (has('a:') || has('s:')) return 'sure';
  if (has('k:') || has('d:') || has('t:')) return 'maybe';
  if (has('u:')) return 'weak';
  return undefined;
}
