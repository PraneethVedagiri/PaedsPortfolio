// Fingerprints of an imported entry, worked out on this device, so the same Kaizen entry is
// recognised when it comes back in another PDF: a newer full report, a single-form download, or
// the same form downloaded again on another day (which changes the file's bytes). Only one-way
// SHA-256 values are kept, never the text itself.

import { importKey, type ParsedEvent } from './parseKaizen';

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Lower case, letters and digits only, so line breaks and spacing from the PDF do not matter. */
export function normaliseForPrint(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Free text shorter than this is too likely to repeat ("N/A", "Good work") to identify an entry. */
const MIN_DATED = 40;
/** Text this long identifies an entry even when the date could not be read. */
const MIN_UNDATED = 120;

/**
 * The entry's fingerprints. Two entries are the same when any fingerprint matches:
 * - its type, date, capabilities and procedure (the import key), when type and date are known;
 * - each free-text field together with the date;
 * - each long free-text field on its own, for a copy whose date could not be read;
 * - the whole entry as read (title, type, date and text). This "u:" fingerprint is weak, as an
 *   entry with no type, date or text has little else to tell it apart, so it is only used to
 *   keep hidden an entry that was left out before, never to call one already imported.
 */
export async function entryPrints(ev: Pick<ParsedEvent, 'title' | 'type' | 'date' | 'capabilityCodes' | 'dops' | 'texts'>): Promise<string[]> {
  const out = new Set<string>();
  const whole = [ev.title, ev.type ?? '', ev.date ?? '', ...ev.texts.map((t) => t.raw)].map(normaliseForPrint).join('|');
  out.add(`u:${await sha256(whole)}`);
  if (ev.type && ev.date) out.add(`k:${await sha256(importKey(ev))}`);
  for (const t of ev.texts) {
    const n = normaliseForPrint(t.raw);
    if (ev.date && n.length >= MIN_DATED) out.add(`d:${await sha256(`${ev.date}|${n}`)}`);
    if (n.length >= MIN_UNDATED) out.add(`t:${await sha256(n)}`);
  }
  return [...out];
}
