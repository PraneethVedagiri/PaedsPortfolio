import { useEffect, useMemo, useState } from 'react';
import { DateInput } from './DateInput';
import { formatDate, isValidIsoDate, toUkNumeric } from '../domain/dates';
import {
  EVENT_TYPE_LABELS,
  EVENT_TYPES,
  PROCEDURE_LABELS,
  type EventType,
  type EvidenceEvent,
  type PortfolioRecord,
  type Settings,
} from '../domain/types';
import { importKey, parseKaizen, type ParsedEvent, type ParseResult } from '../import/parseKaizen';
import { readPdf } from '../import/pdfText';
import { draftType, findType, layoutForEvent, normaliseTitle, readWithType, splitForm, type DocumentType, type FormPart } from '../import/documentTypes';
import { DocTypeEditor } from './DocTypeEditor';
import { entryPrints, matchStrength } from '../import/fingerprint';
import { applyDecisions, detect, Placeholders, type Decision, type Finding } from '../privacy/guard';
import { newId, nowStamp } from '../storage/storage';
import { Icon } from './Icon';

interface Props {
  settings: Settings | null;
  records: PortfolioRecord[];
  onImport(records: EvidenceEvent[], settingsPatch: Partial<Settings>): Promise<void>;
  /** Saves a document type the trainee has just checked, straight away. */
  onSaveDocType?(type: DocumentType): Promise<void>;
  /** Reports whether a review is in progress, so leaving the screen can warn first. */
  onDirtyChange?(dirty: boolean): void;
}

interface TextState {
  label: string;
  raw: string;
  findings: Finding[];
  decisions: (Decision | undefined)[];
  /** The trainee's edit in progress. Nothing is kept until it is checked again. */
  draft?: string;
}

interface Item {
  parsed: ParsedEvent;
  /** Unique across all the files in this import. */
  key: string;
  /** The PDF this entry came from, shown when several files are imported together. */
  fileName: string;
  include: boolean;
  type?: EventType;
  date?: string;
  /** 'saved': already in the portfolio. 'batch': the same entry is in an earlier file of this
   * import. 'seen': left out at an earlier import. */
  duplicate?: 'saved' | 'batch' | 'seen';
  /** One-way fingerprints of the entry as read from the PDF. */
  prints: string[];
  /** An entry of the same type on the same date is already in the portfolio, but it could not be
   * matched for certain (for example, one typed in by hand). Shown, but not ticked. */
  maybeHave?: boolean;
  texts: TextState[];
  /** "Leave out the text": keep the entry without any free text. */
  dropTexts: boolean;
  /** Strict mode: the trainee has read the text, even with no alerts. */
  checked: boolean;
  /** Shows text that had no alerts, so it can still be edited. */
  showTexts?: boolean;
  /** For an entry of a kind the app has no rules for: its headings and answers, split by the
   * answer boxes. IN MEMORY ONLY. */
  parts?: FormPart[];
  boxed?: boolean;
  /** A draft document type for the trainee to check, when no saved type matches. */
  newType?: Omit<DocumentType, 'id' | 'createdAt'>;
  /** The saved document type this entry was read with. */
  docType?: DocumentType;
}

/** What a saved document type adds to an entry the built-in rules could not read. */
function applyDocType(parsed: ParsedEvent, type: DocumentType, parts: FormPart[]): { parsed: ParsedEvent; names: string[] } {
  const r = readWithType(type, parts);
  return {
    parsed: {
      ...parsed,
      type: 'OTHER',
      date: r.date ?? parsed.date,
      capabilityCodes: [...new Set([...parsed.capabilityCodes, ...r.capabilityCodes])],
      significantConcerns: parsed.significantConcerns || r.significantConcerns,
      texts: r.texts.length ? r.texts : parsed.texts,
      warnings: parsed.warnings.filter((w) => !/^Type not recognised/.test(w) && (!/^No date found/.test(w) || !r.date)),
    },
    names: r.namesForGuard,
  };
}

/** Extra details for entries the built-in rules could not read, one per parsed entry. */
interface Extra {
  parts?: FormPart[];
  boxed?: boolean;
  newType?: Omit<DocumentType, 'id' | 'createdAt'>;
  docType?: DocumentType;
}

/** The PDFs among the chosen or dropped files. */
const pdfsOf = (list: FileList | null) =>
  Array.from(list ?? []).filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));

const strictFor = (t?: EventType) => t === 'SAFEGUARDING_CBD';

/** The combined result of every PDF read in this import. */
interface Batch {
  /** Names and places from all the PDFs. IN MEMORY ONLY: for the guard, never stored. */
  namesForGuard: string[];
  generatedOn?: string;
  /** SHA-256 of each file read, to recognise the same file chosen twice. */
  hashes: string[];
  files: string[];
}

/** A fingerprint of the file's bytes, worked out on this device. Identical files give the same value. */
export async function fileHash(data: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** What this import knows about entries already seen, to recognise them again. */
interface Known {
  keys: Set<string>;
  prints: Set<string>;
  leftOut: Set<string>;
  /** "TYPE|date" of every event in the portfolio. */
  typeDates: Set<string>;
}

function buildItems(
  result: ParseResult,
  prints: string[][],
  extras: Extra[],
  fileName: string,
  fileNo: number,
  known: Known,
  inBatch: Set<string>,
  knownNames: string[],
  allowList: string[],
  importedBefore: boolean,
): Item[] {
  return result.events.map((parsed, n) => {
    const p = prints[n];
    // Losing evidence is worse than a duplicate: an entry is only hidden as a duplicate on strong
    // evidence (see import/fingerprint.ts). A weaker match is shown unticked, and can be ticked.
    const k = parsed.type && parsed.date ? importKey(parsed) : undefined;
    // An entry imported before fingerprints were kept is only known by its key, which two
    // different entries can share, so it counts as a possible match.
    const saved = matchStrength(p, known.prints) ?? (k && known.keys.has(k) ? 'maybe' : undefined);
    const earlier = matchStrength(p, inBatch);
    const leftOut = matchStrength(p, known.leftOut);
    const dup: Item['duplicate'] =
      saved === 'sure'
        ? 'saved'
        : earlier === 'sure'
          ? 'batch'
          : leftOut === 'sure' || leftOut === 'weak' || (!k && importedBefore && !saved && !earlier)
            ? 'seen'
            : undefined;
    p.forEach((x) => inBatch.add(x));
    const maybeHave =
      !dup && (saved === 'maybe' || earlier === 'maybe' || (!!k && known.typeDates.has(`${parsed.type}|${parsed.date}`)));
    const strict = strictFor(parsed.type);
    return {
      parsed,
      prints: p,
      key: `${fileNo}-${parsed.index}`,
      fileName,
      include: (!!extras[n]?.newType || (!!parsed.type && !!parsed.date)) && !dup && !maybeHave,
      ...extras[n],
      type: parsed.type,
      date: parsed.date,
      duplicate: dup,
      maybeHave,
      dropTexts: false,
      checked: false,
      texts: parsed.texts.map((t) => {
        const findings = detect(t.raw, { knownNames, allowList, strict });
        return { label: t.label, raw: t.raw, findings, decisions: findings.map(() => undefined) };
      }),
    };
  });
}

export function itemReady(item: Item): boolean {
  if (!item.include) return true;
  if (!item.type || !isValidIsoDate(item.date)) return false;
  if (item.dropTexts || item.texts.length === 0) return true;
  if (item.texts.some((t) => t.draft !== undefined)) return false;
  const decided = item.texts.every((t) => t.decisions.every((d) => d !== undefined));
  return decided && (!strictFor(item.type) || item.checked);
}

function Highlighted({ raw: text, findings, decisions, ph }: TextState & { ph: Placeholders }) {
  const parts: React.ReactNode[] = [];
  let pos = 0;
  findings.forEach((f, i) => {
    parts.push(text.slice(pos, f.start));
    const d = decisions[i];
    parts.push(
      <mark key={i} className={d === 'redact' ? 'redacted' : d === 'allow' ? 'allowed' : 'flag'} title={f.reason}>
        {d === 'redact' ? ph.for(f) : text.slice(f.start, f.end)}
      </mark>,
    );
    pos = f.end;
  });
  parts.push(text.slice(pos));
  return <p className="guard-text">{parts}</p>;
}


export function ImportScreen({ settings, records, onImport, onSaveDocType, onDirtyChange }: Props) {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Batch | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [showDuplicates, setShowDuplicates] = useState(false);
  useEffect(() => onDirtyChange?.(result !== null), [result, onDirtyChange]);

  const known = useMemo<Known>(() => {
    const events = records.filter((r): r is EvidenceEvent => r.kind === 'event');
    return {
      keys: new Set(events.filter((r) => r.importKey).map((r) => r.importKey!)),
      prints: new Set(events.flatMap((r) => r.importPrints ?? [])),
      leftOut: new Set(settings?.leftOutPrints ?? []),
      typeDates: new Set(events.map((r) => `${r.type}|${r.date}`)),
    };
  }, [records, settings?.leftOutPrints]);

  /** Reads one or more PDFs on this device and adds their entries to the review. The same file
   * chosen twice is read once, and an entry already in the portfolio or in an earlier file of
   * this import is left unticked. */
  async function readFiles(files: File[]) {
    if (!files.length) return;
    setBusy(true);
    const notes: string[] = [];
    const batch: Batch = result ?? { namesForGuard: [], hashes: [], files: [] };
    const reads: { name: string; fileNo: number; parsed: ParseResult; prints: string[][]; extras: Extra[]; before: boolean }[] = [];
    let importedBefore = 0;
    const prior = new Map((settings?.importedFiles ?? []).map((f) => [f.hash, f]));
    try {
      for (const [n, file] of files.entries()) {
        setStatus(`Reading ${files.length > 1 ? `PDF ${n + 1} of ${files.length}` : 'the PDF'} on this device…`);
        try {
          const data = await file.arrayBuffer();
          const hash = await fileHash(data);
          if (batch.hashes.includes(hash)) {
            notes.push(`${file.name} is identical to a file already added, so it was skipped.`);
            continue;
          }
          const read = await readPdf(data);
          const parsed = parseKaizen(read.pages, { fileName: file.name });
          // Entries the built-in rules could not read: a saved document type reads them, or the
          // app drafts a new one from the form's headings and answer boxes.
          const extras: Extra[] = parsed.events.map((ev, n) => {
            if (ev.type) return {};
            // Earlier entries with the same title starting on the same page own those title lines.
            const skip = parsed.events.slice(0, n).filter((e) => e.page === ev.page && normaliseTitle(e.title) === normaliseTitle(ev.title)).length;
            const { lines, boxed } = layoutForEvent(read.layout, ev, parsed.events[n + 1]?.title, skip);
            const parts = splitForm(lines, boxed);
            const saved = findType(settings?.documentTypes, ev.title);
            if (saved) {
              const applied = applyDocType(ev, saved, parts);
              parsed.events[n] = applied.parsed;
              parsed.namesForGuard.push(...applied.names);
              return { parts, boxed, docType: saved };
            }
            return parts.length ? { parts, boxed, newType: draftType(ev.title, parts) } : { parts, boxed };
          });
          if (parsed.looksScanned) {
            notes.push(`${file.name}: no text found. It looks like a scanned image, which the app cannot read. Download it from Kaizen again as a text PDF.`);
            continue;
          }
          const before = prior.get(hash);
          if (before) {
            importedBefore++;
            notes.push(`${file.name} was imported before, on ${toUkNumeric(before.importedAt.slice(0, 10))}.`);
          }
          const prints = await Promise.all(parsed.events.map((ev) => entryPrints(ev)));
          batch.hashes.push(hash);
          batch.files.push(file.name);
          reads.push({ name: file.name, fileNo: batch.hashes.length, parsed, prints, extras, before: !!before });
        } catch (e) {
          notes.push(`Could not read ${file.name}: ${(e as Error).message}`);
        }
      }
      if (!reads.length) {
        setStatus(notes.join(' ') || 'No PDF was read.');
        return;
      }
      // Every name from every file is checked in every file's text.
      const names = new Set(batch.namesForGuard);
      for (const r of reads) r.parsed.namesForGuard.forEach((x) => names.add(x));
      batch.namesForGuard = [...names];
      for (const r of reads) {
        if (r.parsed.generatedOn && (!batch.generatedOn || r.parsed.generatedOn > batch.generatedOn)) batch.generatedOn = r.parsed.generatedOn;
      }
      const inBatch = new Set(items.flatMap((x) => x.prints));
      const allow = settings?.guardAllowList ?? [];
      const added: Item[] = [];
      for (const r of reads) added.push(...buildItems(r.parsed, r.prints, r.extras, r.name, r.fileNo, known, inBatch, batch.namesForGuard, allow, r.before));
      setResult({ ...batch });
      // Names from the new files are also looked for in entries already on screen. Decisions
      // already made on an alert are kept.
      const recheck = (x: Item): Item => ({
        ...x,
        texts: x.texts.map((t) => {
          if (t.draft !== undefined) return t;
          const findings = detect(t.raw, { knownNames: batch.namesForGuard, allowList: allow, strict: strictFor(x.type) });
          const decisions = findings.map((f) => {
            const old = t.findings.findIndex((o) => o.start === f.start && o.end === f.end);
            return old >= 0 ? t.decisions[old] : undefined;
          });
          return { ...t, findings, decisions };
        }),
      });
      setItems((xs) => [...xs.map(recheck), ...added]);
      const fresh = added.filter((x) => !x.duplicate).length;
      const have = added.filter((x) => x.duplicate === 'saved').length;
      const twice = added.filter((x) => x.duplicate === 'batch').length;
      const leftBefore = added.filter((x) => x.duplicate === 'seen').length;
      const which = reads.length === 1 ? 'this file' : `these ${reads.length} files`;
      setStatus(
        [
          fresh ? `Read ${reads.length} ${reads.length === 1 ? 'file' : 'files'} on this device.` : `Nothing new in ${which}.`,
          have ? `${have} ${have === 1 ? 'entry is' : 'entries are'} already in your portfolio.` : '',
          twice ? `${twice} ${twice === 1 ? 'entry appears' : 'entries appear'} twice in this import.` : '',
          leftBefore ? `${leftBefore} ${leftBefore === 1 ? 'entry was' : 'entries were'} left out last time.` : '',
          have + twice + leftBefore ? `${have + twice + leftBefore === 1 ? 'It is' : 'They are'} hidden.` : '',
          ...notes,
        ]
          .filter(Boolean)
          .join(' '),
      );
    } finally {
      setBusy(false);
    }
  }

  const update = (i: number, patch: Partial<Item>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const decide = (i: number, t: number, f: number, d: Decision) =>
    setItems((xs) =>
      xs.map((x, j) =>
        j !== i
          ? x
          : { ...x, texts: x.texts.map((tx, k) => (k !== t ? tx : { ...tx, decisions: tx.decisions.map((old, n) => (n === f ? d : old)) })) },
      ),
    );

  /** Starts, updates or finishes editing a text. Finishing runs the guard again on the edited
   * text, so every edit is checked before anything can be imported. */
  /** Saves a checked document type, then reads every entry of that kind in this import with it. */
  async function saveNewType(draft: Omit<DocumentType, 'id' | 'createdAt'>) {
    const type: DocumentType = { ...draft, id: newId(), createdAt: nowStamp() };
    await onSaveDocType?.(type);
    const allow = settings?.guardAllowList ?? [];
    const names = new Set(result?.namesForGuard ?? []);
    const updated = await Promise.all(
      items.map(async (x) => {
        if (!x.parts || x.type || normaliseTitle(x.parsed.title) !== type.match) return x;
        const applied = applyDocType(x.parsed, type, x.parts);
        applied.names.forEach((n) => names.add(n));
        return { ...x, parsed: applied.parsed, type: applied.parsed.type, date: applied.parsed.date ?? x.date, docType: type, newType: undefined, prints: await entryPrints(applied.parsed) };
      }),
    );
    const knownNames = [...names];
    const readCount = updated.filter((x) => x.docType?.id === type.id).length;
    setStatus(`Saved “${type.name}”. ${readCount === 1 ? '1 entry' : `${readCount} entries`} read with it. Forms like it will be read by themselves from now on; you can change it in Settings.`);
    if (result) setResult({ ...result, namesForGuard: knownNames });
    setItems(
      updated.map((x) =>
        x.docType?.id !== type.id
          ? x
          : {
              ...x,
              texts: x.parsed.texts.map((t) => {
                const findings = detect(t.raw, { knownNames, allowList: allow, strict: false });
                return { label: t.label, raw: t.raw, findings, decisions: findings.map(() => undefined) };
              }),
            },
      ),
    );
  }

  const editText = (i: number, t: number, action: 'start' | 'cancel' | 'done' | { draft: string }) =>
    setItems((xs) =>
      xs.map((x, j) => {
        if (j !== i) return x;
        return {
          ...x,
          checked: false,
          // Keep the text on screen after an edit, even if no alerts are left.
          showTexts: true,
          texts: x.texts.map((tx, k) => {
            if (k !== t) return tx;
            if (action === 'start') return { ...tx, draft: tx.raw };
            if (action === 'cancel') return { ...tx, draft: undefined };
            if (action === 'done') {
              const raw = (tx.draft ?? tx.raw).trim();
              const findings = detect(raw, {
                knownNames: result?.namesForGuard ?? [],
                allowList: settings?.guardAllowList ?? [],
                strict: strictFor(x.type),
              });
              return { label: tx.label, raw, findings, decisions: findings.map(() => undefined) };
            }
            return { ...tx, draft: action.draft };
          }),
        };
      }),
    );

  function cancel() {
    // Drops the parsed PDF, including the in-memory name list.
    setResult(null);
    setShowDuplicates(false);
    setItems([]);
    setStatus('Import cancelled. Nothing was saved.');
  }

  async function doImport() {
    const allowed = new Set(settings?.guardAllowList ?? []);
    const out: EvidenceEvent[] = [];
    for (const item of items) {
      if (!item.include) continue;
      const p = item.parsed;
      const ph = new Placeholders();
      const texts = item.dropTexts
        ? []
        : item.texts.map((t) => {
            t.findings.forEach((f, n) => t.decisions[n] === 'allow' && allowed.add(f.text));
            return { label: t.label, text: applyDecisions(t.raw, t.findings, t.decisions as Decision[], ph) };
          });
      const ev: EvidenceEvent = {
        id: newId(),
        updatedAt: nowStamp(),
        kind: 'event',
        type: item.type!,
        date: item.date!,
        status: 'completed',
        capabilityCodes: p.capabilityCodes,
        significantConcerns: p.significantConcerns,
        assessorIsConsultant: p.assessorIsConsultant,
        origin: 'pdf',
        importKey: importKey({ ...p, type: item.type, date: item.date }),
        importPrints: item.prints,
        texts,
      };
      if (item.type === 'OTHER' && item.docType) {
        ev.docTypeId = item.docType.id;
        ev.docTypeName = item.docType.name;
      }
      if (item.type === 'DOPS') {
        ev.dops = {
          mandatory: p.dops?.mandatory ?? false,
          procedure: p.dops?.procedure,
          competentUnsupervised: p.dops?.competentUnsupervised ?? false,
          simulated: p.dops?.simulated ?? false,
        };
      }
      if (item.type === 'MSF') ev.msf = { closed: true, responses: 0, compositionOk: 'unknown' };
      out.push(ev);
    }
    await onImport(out, {
      guardAllowList: [...allowed],
      lastImport: { generatedOn: result?.generatedOn, importedAt: nowStamp(), events: out.length },
      // Only a fingerprint of each file is kept, to recognise it if it is chosen again.
      importedFiles: [
        ...(settings?.importedFiles ?? []).filter((f) => !result?.hashes.includes(f.hash)),
        ...(result?.hashes ?? []).map((hash) => ({ hash, importedAt: nowStamp() })),
      ].slice(-200),
      documentTypes: settings?.documentTypes?.map((d) => ({ ...d, used: (d.used ?? 0) + out.filter((e) => e.docTypeId === d.id).length })),
      // Entries looked at and left out, so they stay hidden in a later import. Fingerprints only.
      leftOutPrints: [
        ...new Set([...(settings?.leftOutPrints ?? []), ...items.filter((x) => !x.include && !x.duplicate).flatMap((x) => x.prints)]),
      ].slice(-3000),
    });
    setResult(null);
    setShowDuplicates(false);
    setItems([]);
    setStatus(`Imported ${out.length} entries. The ${(result?.files.length ?? 1) > 1 ? 'PDFs' : 'PDF'} and every name in ${(result?.files.length ?? 1) > 1 ? 'them' : 'it'} have been discarded.`);
  }

  // Rows open and closed by the trainee. Only the first entry needing a decision opens by itself.
  const [open, setOpen] = useState<Set<string>>(new Set());
  // Which section each row sits in. Kept fixed while rows are being worked on, so a row does not
  // jump away mid-decision; worked out again when a row is closed or on "Next to check".
  const [frozen, setFrozen] = useState<Record<string, Group>>({});
  const regroup = (xs: Item[] = items) => setFrozen(Object.fromEntries(xs.map((x) => [x.key, groupFor(x)])));
  const groupOf = (x: Item): Group => frozen[x.key] ?? groupFor(x);

  // New files: work out sections, and open the first entry needing a decision if none is open.
  const keysSeen = items.map((x) => x.key).join(',');
  useEffect(() => {
    regroup();
    setOpen((o) => {
      if ([...o].some((k) => items.some((x) => x.key === k))) return o;
      const first = sortRows(items.filter((x) => groupFor(x) === 'check'))[0];
      return first ? new Set([first.key]) : new Set();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keysSeen]);

  function toggle(key: string) {
    setOpen((o) => {
      const next = new Set(o);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    regroup();
  }

  /** Closes the given row and opens the next entry that needs a decision, then puts the focus on
   * its first undecided control. */
  function nextToCheck(fromKey?: string) {
    const pending = sortRows(items.filter((x) => groupFor(x) === 'check' && x.key !== fromKey));
    regroup();
    const target = pending[0];
    setOpen((o) => {
      const next = new Set(o);
      if (fromKey) next.delete(fromKey);
      if (target) next.add(target.key);
      return next;
    });
    if (!target) {
      setTimeout(() => document.querySelector<HTMLElement>('.import-bar button.primary')?.focus(), 0);
      return;
    }
    setTimeout(() => {
      const panel = document.getElementById(`panel-${target.key}`);
      const el =
        panel?.querySelector<HTMLElement>('[data-undecided="true"], select[data-missing="true"], input[data-missing="true"]') ??
        document.getElementById(`toggle-${target.key}`);
      el?.scrollIntoView({ block: 'center' });
      el?.focus();
    }, 0);
  }

  const redactAll = (i: number) =>
    setItems((xs) =>
      xs.map((x, j) =>
        j !== i ? x : { ...x, texts: x.texts.map((t) => ({ ...t, decisions: t.decisions.map((d) => d ?? 'redact') })) },
      ),
    );

  const included = items.filter((x) => x.include && !x.duplicate);
  const counts = { check: 0, ready: 0, off: 0, seen: 0 } as Record<Group, number>;
  for (const x of items) counts[groupFor(x)]++;
  const notReady = counts.check;
  const indexed = items.map((x, i) => ({ x, i }));
  const sections: { group: Group; title: string }[] = [
    { group: 'check', title: 'Needs you' },
    { group: 'ready', title: 'Ready to import' },
    { group: 'off', title: 'Not importing' },
    ...(showDuplicates ? [{ group: 'seen' as Group, title: 'Already seen before' }] : []),
  ];
  const showFile = (result?.files.length ?? 0) > 1;
  const [importNote, setImportNote] = useState('');

  return (
    <section className="panel">
      <div className="row spread import-title">
        <h2>Import from Kaizen</h2>
        {result && (
          <label className="button noprint">
            <Icon name="upload" size={14} /> Add more PDFs
              <input
                type="file"
                multiple
                accept="application/pdf,.pdf"
                className="visually-hidden"
                disabled={busy}
                onChange={(e) => {
                  void readFiles(pdfsOf(e.target.files));
                  e.target.value = '';
                }}
              />
          </label>
        )}
      </div>
      <ol className="steps" aria-label="Import steps">
        <li className={result ? 'done' : 'current'} aria-current={result ? undefined : 'step'}>
          <span>1</span> Choose PDFs
        </li>
        <li className={result ? 'current' : ''} aria-current={result ? 'step' : undefined}>
          <span>2</span> Check entries
        </li>
        <li>
          <span>3</span> Import
        </li>
      </ol>
      {!result && (
        <>
          <p className="muted">
            In Kaizen, download each form as a PDF, or open <strong>Reports</strong>, choose{' '}
            <strong>All ePortfolio Report</strong>, then <strong>Generate</strong>.
          </p>
          <label
            className="dropzone"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void readFiles(pdfsOf(e.dataTransfer.files));
            }}
          >
            <input
              type="file"
              multiple
              accept="application/pdf,.pdf"
              className="visually-hidden"
              disabled={busy}
              onChange={(e) => {
                void readFiles(pdfsOf(e.target.files));
                e.target.value = '';
              }}
            />
            <Icon name="upload" size={40} />
            <strong className="dz-title">Choose or drop your Kaizen PDFs</strong>
            <span className="small muted">You can choose several at once. A file added twice is only read once.</span>
            <span className="small muted">
              <Icon name="shield" size={14} /> The files stay on this device. They are read here and never uploaded.
            </span>
          </label>
        </>
      )}
      <p role="status" className={result ? 'small muted' : ''}>
        {status}
        {result && counts.seen > 0 && (
          <>
            {' '}
            <button className="link inline" onClick={() => setShowDuplicates(!showDuplicates)}>
              {showDuplicates ? 'Hide them' : 'Show them'}
            </button>
          </>
        )}
      </p>

      {result && (
        <>
          <div className="count-tiles" role="status" aria-live="polite">
            <span className="tile">
              <strong>{counts.check + counts.ready + counts.off}</strong> new {counts.check + counts.ready + counts.off === 1 ? 'entry' : 'entries'}
            </span>
            <span className="tile t-ready">
              <strong>{counts.ready}</strong> ready
            </span>
            {counts.check > 0 && (
              <span className="tile t-check">
                <strong>{counts.check}</strong> need you
              </span>
            )}
            {counts.off > 0 && (
              <span className="tile">
                <strong>{counts.off}</strong> not importing
              </span>
            )}
          </div>
          <details className="note small">
            <summary>What happens to names and dates</summary>
            Names, GMC numbers and Location lines have been dropped. Free text is checked for names, places and patient
            details before anything is kept: redacted people become A, B, C and places X, Y, Z. Draft or requested status
            is not shown in the PDF, so every entry is treated as completed: untick any that are not.
            {result.generatedOn && ` Report generated ${formatDate(result.generatedOn)}.`}
          </details>

          {sections.map(({ group, title }) => {
            const rows = sortRows(indexed.filter(({ x }) => groupOf(x) === group).map(({ x }) => x)).map((x) => ({
              x,
              i: items.indexOf(x),
            }));
            if (!rows.length) return null;
            return (
              <div key={group} className={`review-group g-${group}`}>
                <h3 className="group-title">
                  {title} <span className="muted">({rows.length})</span>
                </h3>
                <ul className="review-list">
                  {rows.map(({ x: item, i }) => (
                    <ReviewRow
                      key={item.key}
                      item={item}
                      open={open.has(item.key)}
                      showFile={showFile}
                      onToggle={() => toggle(item.key)}
                      onChange={(p) => update(i, p)}
                      onDecide={(t, f, d) => decide(i, t, f, d)}
                      onEdit={(t, a) => editText(i, t, a)}
                      onRedactAll={() => redactAll(i)}
                      onNext={() => nextToCheck(item.key)}
                      onSaveType={saveNewType}
                    />
                  ))}
                </ul>
              </div>
            );
          })}

          <div className="row sticky-actions import-bar">
            <button
              className="primary"
              aria-disabled={notReady > 0 || included.length === 0}
              onClick={() => {
                if (included.length === 0) setImportNote('Tick at least one entry to import.');
                else if (notReady > 0) setImportNote(`Check ${notReady} ${notReady === 1 ? 'entry' : 'entries'} before importing.`);
                else {
                  setImportNote('');
                  void doImport();
                }
              }}
            >
              Import {included.length} {included.length === 1 ? 'entry' : 'entries'}
            </button>
            <button onClick={cancel}>Cancel</button>
            {notReady > 0 && (
              <button className="link" onClick={() => nextToCheck()}>
                {notReady} still {notReady === 1 ? 'needs' : 'need'} you · go to next ›
              </button>
            )}
            {importNote && <span className="small warn" role="alert">{importNote}</span>}
          </div>
        </>
      )}
    </section>
  );
}

type Group = 'check' | 'ready' | 'off' | 'seen';

function groupFor(x: Item): Group {
  if (x.duplicate) return 'seen';
  if (!x.include) return 'off';
  return itemReady(x) ? 'ready' : 'check';
}

/** Oldest first; entries with no date at the top, as they need one. */
function sortRows(xs: Item[]): Item[] {
  return [...xs].sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.key.localeCompare(b.key, undefined, { numeric: true }));
}

const undecidedCount = (item: Item) =>
  item.dropTexts ? 0 : item.texts.reduce((n, t) => n + t.decisions.filter((d) => d === undefined).length, 0);

/** The short description on a collapsed row: capabilities, then what is in the entry. */
function rowSummary(item: Item): string {
  const p = item.parsed;
  const n = p.capabilityCodes.length;
  const parts = [n ? `${n} ${n === 1 ? 'capability' : 'capabilities'}` : 'no codes'];
  if (!item.type && item.newType) parts.push(`New kind of form · ${item.newType.fields.length} headings found`);
  else if (!item.type) parts.push(`“${p.title.slice(0, 40)}” in the PDF`);
  if (p.dops?.procedure) parts.push(`${PROCEDURE_LABELS[p.dops.procedure]}${p.dops.competentUnsupervised ? ' · competent unsupervised' : ''}`);
  if (p.significantConcerns) parts.push('Concerns raised');
  if (item.type && !p.dops?.procedure && p.texts.length) {
    const labels = p.texts.map((t) => t.label);
    parts.push(labels.slice(0, 2).join(', ') + (labels.length > 2 ? ` and ${labels.length - 2} more` : ''));
  }
  return parts.join(' · ');
}

/** The status chip on a row: what the entry still needs, or why it is not being imported. */
function statusChip(item: Item): { text: string; cls: string } {
  if (item.duplicate === 'saved') return { text: 'Already imported', cls: 'muted' };
  if (item.duplicate === 'batch') return { text: 'Also earlier in this import', cls: 'muted' };
  if (item.duplicate === 'seen') return { text: 'Left out last time', cls: 'muted' };
  if (!item.include && item.maybeHave) return { text: 'You may have this already', cls: 'muted' };
  if (!item.include) return { text: 'Not importing', cls: 'muted' };
  if (!item.type && item.newType) return { text: 'New kind of form: check once', cls: 'check' };
  if (!item.type && !isValidIsoDate(item.date)) return { text: 'Choose type and date', cls: 'check' };
  if (!item.type) return { text: 'Choose type', cls: 'check' };
  if (!isValidIsoDate(item.date)) return { text: 'Add date', cls: 'check' };
  if (!item.dropTexts && item.texts.some((t) => t.draft !== undefined)) return { text: 'Finish editing', cls: 'check' };
  const n = undecidedCount(item);
  if (n) return { text: `${n} ${n === 1 ? 'word' : 'words'} to check`, cls: 'check' };
  if (!item.dropTexts && item.texts.length && strictFor(item.type) && !item.checked) return { text: 'Confirm safeguarding', cls: 'check' };
  return { text: 'Ready', cls: 'ready' };
}

function ReviewRow({
  item,
  open,
  showFile,
  onToggle,
  onChange,
  onDecide,
  onEdit,
  onRedactAll,
  onNext,
  onSaveType,
}: {
  item: Item;
  open: boolean;
  showFile: boolean;
  onToggle(): void;
  onChange(p: Partial<Item>): void;
  onDecide(text: number, finding: number, d: Decision): void;
  onEdit(text: number, action: 'start' | 'cancel' | 'done' | { draft: string }): void;
  onRedactAll(): void;
  onNext(): void;
  onSaveType(draft: Omit<DocumentType, 'id' | 'createdAt'>): Promise<void>;
}) {
  const p = item.parsed;
  const strict = strictFor(item.type);
  // A form the app has not seen: the document-type editor is the one thing to deal with.
  const editingType = !item.type && !!item.newType;
  const alerts = item.texts.reduce((a, t) => a + t.findings.length, 0);
  const left = undecidedCount(item);
  const chip = statusChip(item);
  const typeLabel = item.type
    ? item.type === 'OTHER' && item.docType
      ? item.docType.name
      : EVENT_TYPE_LABELS[item.type]
    : item.newType
      ? item.newType.name
      : 'Type not recognised';
  const dateLabel = isValidIsoDate(item.date) ? formatDate(item.date) : 'No date';
  const codes = p.capabilityCodes.length;
  // Same letters as the import will use, so the preview matches what is kept.
  const ph = new Placeholders();
  const textsShown = !item.dropTexts && (alerts > 0 || strict || item.showTexts);
  return (
    <li className={`review-row ${open ? 'open' : ''} ${chip.cls === 'check' ? 'pending' : ''} ${item.include ? '' : 'excluded'}`}>
      <div className="row-head">
        <input
          type="checkbox"
          className="row-tick"
          checked={item.include}
          aria-label={`Import ${typeLabel}, ${dateLabel}`}
          // A hidden row (already imported, repeated, or left out) can still be ticked back in, so
          // an entry wrongly taken for one already held is never lost.
          onChange={(e) => onChange(e.target.checked && item.duplicate ? { include: true, duplicate: undefined } : { include: e.target.checked })}
        />
        <h4 className="row-title">
          <button
            id={`toggle-${item.key}`}
            className="row-toggle"
            aria-expanded={open}
            aria-controls={`panel-${item.key}`}
            onClick={onToggle}
          >
            <span className="row-main">
              <span className="row-date">{dateLabel}</span>
              <span className={item.type ? 'row-type' : 'row-type warn'}>{typeLabel}</span>
              <span className="row-codes muted">{rowSummary(item)}</span>
            </span>
            <span className={`status-chip sc-${chip.cls}`}>{chip.text}</span>
            <Icon name="chevron" size={16} className="chev" />
          </button>
        </h4>
      </div>

      {open && (
        <div className="row-panel" id={`panel-${item.key}`}>
          {!editingType && (
          <div className="row details">
            <label className="field">
              <span className="small muted">Type</span>
              <select
                value={item.type ?? ''}
                data-missing={!item.type || undefined}
                onChange={(e) => onChange({ type: (e.target.value || undefined) as EventType | undefined })}
              >
                <option value="">Choose type…</option>
                {EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>{EVENT_TYPE_LABELS[t]}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="small muted">Date</span>
              <DateInput
                value={item.date ?? ''}
                data-missing={!isValidIsoDate(item.date) || undefined}
                onChange={(e) => onChange({ date: e.target.value || undefined })}
              />
            </label>
            {strict && <span className="badge s-missing">Safeguarding: read carefully</span>}
          </div>
          )}
          {!p.type && !editingType && <p className="small muted">Title in the PDF: “{p.title.slice(0, 80)}”</p>}
          {editingType && item.newType && item.parts && (
            <DocTypeEditor
              draft={item.newType}
              parts={item.parts}
              boxed={item.boxed}
              onSave={(d) => void onSaveType(d)}
              cancelLabel="Not a form: leave it out"
              onCancel={() => onChange({ include: false })}
            />
          )}
          {item.docType && <p className="small muted">Read with your document type “{item.docType.name}”. You can change it in Settings.</p>}
          <p className="small">
            {codes ? p.capabilityCodes.join(', ') : 'No capability codes found.'}
            {p.dops?.procedure && ` · ${PROCEDURE_LABELS[p.dops.procedure]}`}
            {p.dops && ` · ${p.dops.competentUnsupervised ? 'Competent to perform unsupervised' : 'Not rated competent unsupervised'}`}
            {p.significantConcerns && ' · Concerns raised'}
            <span className="muted">
              {' · '}From {showFile ? `${item.fileName}, ` : ''}
              {p.lastPage && p.lastPage !== p.page ? `pages ${p.page} to ${p.lastPage}` : `page ${p.page}`}
            </span>
          </p>
          {!editingType && p.warnings.map((w) => (
            <p key={w} className="small warn">{w}</p>
          ))}

          {item.include && item.texts.length > 0 && (
            <div className="texts">
              <div className="row">
                <strong className="small">
                  Free text: {alerts === 0 ? 'nothing flagged' : left ? `${left} ${left === 1 ? 'word' : 'words'} to check` : 'all checked'}
                </strong>
                {!item.dropTexts && left > 0 && (
                  <button className="primary small" onClick={onRedactAll}>
                    {left === 1 ? 'Redact it' : left === 2 ? 'Redact both' : `Redact all ${left}`}
                  </button>
                )}
                <label className="check small">
                  <input type="checkbox" checked={item.dropTexts} onChange={(e) => onChange({ dropTexts: e.target.checked })} />
                  Leave out the text
                </label>
                {!item.dropTexts && alerts === 0 && !strict && (
                  <button className="chip" onClick={() => onChange({ showTexts: !item.showTexts })}>
                    {item.showTexts ? 'Hide text' : 'Show and edit text'}
                  </button>
                )}
              </div>
              {textsShown &&
                item.texts.map((t, ti) => (
                  <div key={ti} className="text-block">
                    <div className="row small muted">
                      <span>{t.label}</span>
                      {t.draft === undefined && (
                        <button className="chip" id={`edit-${item.key}-${ti}`} onClick={() => onEdit(ti, 'start')}>
                          Edit text
                        </button>
                      )}
                    </div>
                    {t.draft !== undefined ? (
                      <>
                        <textarea
                          aria-label={`Edit ${t.label}`}
                          value={t.draft}
                          rows={Math.min(10, Math.max(3, Math.ceil(t.draft.length / 80)))}
                          onChange={(e) => onEdit(ti, { draft: e.target.value })}
                        />
                        <div className="row small">
                          <button
                            className="primary"
                            onClick={() => {
                              onEdit(ti, 'done');
                              setTimeout(() => document.getElementById(`edit-${item.key}-${ti}`)?.focus(), 0);
                            }}
                          >
                            Done editing
                          </button>
                          <button onClick={() => onEdit(ti, 'cancel')}>Cancel edit</button>
                          <span className="muted">The edited text is checked again when you finish.</span>
                        </div>
                      </>
                    ) : (
                      <Highlighted {...t} ph={ph} />
                    )}
                    {t.draft === undefined &&
                      t.findings.map((f, fi) => (
                        <div key={fi} className="row small finding">
                          <span>
                            “{f.text}”: {f.reason}
                          </span>
                          <span className="segmented" role="group" aria-label={`“${f.text}”`}>
                            <button
                              className={t.decisions[fi] === 'redact' ? 'chip on' : 'chip'}
                              aria-pressed={t.decisions[fi] === 'redact'}
                              data-undecided={t.decisions[fi] === undefined || undefined}
                              onClick={() => onDecide(ti, fi, 'redact')}
                            >
                              Redact
                            </button>
                            <button
                              className={t.decisions[fi] === 'allow' ? 'chip on' : 'chip'}
                              aria-pressed={t.decisions[fi] === 'allow'}
                              onClick={() => onDecide(ti, fi, 'allow')}
                            >
                              Not identifying
                            </button>
                          </span>
                        </div>
                      ))}
                  </div>
                ))}
              {!item.dropTexts && strict && (
                <label className="check small">
                  <input
                    type="checkbox"
                    checked={item.checked}
                    data-undecided={!item.checked || undefined}
                    onChange={(e) => onChange({ checked: e.target.checked })}
                  />
                  I have read this safeguarding text and it does not identify the child, family or anyone else
                </label>
              )}
            </div>
          )}

          <div className="row row-foot">
            <button className="link" onClick={onNext}>
              {chip.cls === 'ready' ? 'Done · next to check ›' : 'Skip for now · next to check ›'}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
