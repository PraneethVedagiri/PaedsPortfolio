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

type PrintSource = Pick<ParsedEvent, 'title' | 'type' | 'date' | 'capabilityCodes' | 'dops' | 'texts'>;

/**
 * The entry's fingerprints:
 * - a: the whole of its free text, with its type and date. The same entry for certain, even if
 *   capabilities were linked later or it came from a single-form download instead of the report.
 * - k: its type, date, capabilities and procedure (the import key), when type and date are known;
 *   the only strong fingerprint of an entry with no free text.
 * - d: each free-text field of 40+ characters with its type, label and date;
 * - t: each long free-text field with its label, for a copy whose type or date could not be read;
 * - u: the whole entry as read (title, type, date and every field), the only fingerprint an entry
 *   with no type, date or text has. Weak, so only used to keep a left-out entry hidden.
 */
export async function entryPrints(ev: PrintSource): Promise<string[]> {
  const out = new Set<string>();
  const free = ev.texts.filter((t) => !PICK_LIST_LABELS.has(t.label) && normaliseForPrint(t.raw));
  if (ev.type && ev.date) {
    out.add(`k:${await sha256(importKey(ev))}`);
    if (free.length) {
      const all = free.map((t) => `${t.label}|${normaliseForPrint(t.raw)}`).sort().join('||');
      out.add(`a:${await sha256(`${ev.type}|${ev.date}|${all}`)}`);
    }
  }
  for (const t of free) {
    const n = normaliseForPrint(t.raw);
    if (n.length < MIN_FIELD) continue;
    if (ev.type && ev.date) out.add(`d:${await sha256(`${ev.type}|${ev.date}|${t.label}|${n}`)}`);
    if (n.length >= LONG_FIELD) out.add(`t:${await sha256(`${t.label}|${n}`)}`);
  }
  const whole = [ev.title, ev.type ?? '', ev.date ?? '', ...ev.texts.map((t) => `${t.label}|${t.raw}`)].map(normaliseForPrint).join('|');
  out.add(`u:${await sha256(whole)}`);
  return [...out];
}

/**
 * How sure it is that an entry with these prints is one already in `known`.
 * - 'sure': all of its free text matches with the same type and date; or, for an entry with no
 *   free text, the import key matches.
 * - 'maybe': the import key or some of the text matches, but not all of it: the trainee should
 *   look. Two Mini-CEX on one day linked to the same capability land here, not hidden.
 * - 'weak': only the whole-entry print matches (entries with no type, date or text).
 */
export function matchStrength(prints: string[], known: Set<string>): 'sure' | 'maybe' | 'weak' | undefined {
  const has = (kind: string) => prints.some((p) => p.startsWith(kind) && known.has(p));
  const hasText = prints.some((p) => p.startsWith('a:'));
  if (has('a:')) return 'sure';
  if (!hasText && has('k:')) return 'sure';
  if (has('k:') || has('d:') || has('t:')) return 'maybe';
  if (has('u:')) return 'weak';
  return undefined;
}
