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
 * - k: its type, date, capabilities and procedure (the import key), when type and date are known;
 * - d: each free-text field with its type, label and date;
 * - t: each long free-text field with its label, for a copy whose type or date could not be read;
 * - u: the whole entry as read (title, type, date and every field), the only fingerprint an entry
 *   with no type, date or text has. Weak, so only used to keep a left-out entry hidden.
 */
export async function entryPrints(ev: PrintSource): Promise<string[]> {
  const out = new Set<string>();
  if (ev.type && ev.date) out.add(`k:${await sha256(importKey(ev))}`);
  for (const t of ev.texts) {
    if (PICK_LIST_LABELS.has(t.label)) continue;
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
 * - 'sure': the import key matches; or every text field of the entry matches the same type and
 *   date, with at least two such fields or one long one, so capabilities linked later don't matter.
 * - 'maybe': some text matches, but not all of it: the trainee should look.
 * - 'weak': only the whole-entry print matches (entries with no type, date or text).
 */
export function matchStrength(prints: string[], known: Set<string>): 'sure' | 'maybe' | 'weak' | undefined {
  if (prints.some((p) => p.startsWith('k:') && known.has(p))) return 'sure';
  const d = prints.filter((p) => p.startsWith('d:'));
  const t = prints.filter((p) => p.startsWith('t:'));
  if (d.length && d.every((p) => known.has(p)) && (d.length >= 2 || t.some((p) => known.has(p)))) return 'sure';
  if (d.some((p) => known.has(p)) || t.some((p) => known.has(p))) return 'maybe';
  if (prints.some((p) => p.startsWith('u:') && known.has(p))) return 'weak';
  return undefined;
}
