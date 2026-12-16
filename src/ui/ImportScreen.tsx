import { useEffect, useMemo, useState } from 'react';
import { formatDate, isValidIsoDate } from '../domain/dates';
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
import { readPdfLines } from '../import/pdfText';
import { applyDecisions, detect, Placeholders, type Decision, type Finding } from '../privacy/guard';
import { newId, nowStamp } from '../storage/storage';
import { Icon } from './Icon';

interface Props {
  settings: Settings | null;
  records: PortfolioRecord[];
  onImport(records: EvidenceEvent[], settingsPatch: Partial<Settings>): Promise<void>;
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
   * import. 'seen': from a file imported before, but left out then (no type or date). */
  duplicate?: 'saved' | 'batch' | 'seen';
  texts: TextState[];
  /** "Leave out the text": keep the entry without any free text. */
  dropTexts: boolean;
  /** Strict mode: the trainee has read the text, even with no alerts. */
  checked: boolean;
  /** Shows text that had no alerts, so it can still be edited. */
  showTexts?: boolean;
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

function buildItems(
  result: ParseResult,
  fileName: string,
  fileNo: number,
  existing: Set<string>,
  inBatch: Set<string>,
  knownNames: string[],
  allowList: string[],
  importedBefore: boolean,
): Item[] {
  return result.events.map((parsed) => {
    // Only an entry whose type and date are known can be matched with another.
    const k = parsed.type && parsed.date ? importKey(parsed) : undefined;
    const dup = k && existing.has(k) ? 'saved' : k && inBatch.has(k) ? 'batch' : !k && importedBefore ? 'seen' : undefined;
    if (k) inBatch.add(k);
    const strict = strictFor(parsed.type);
    return {
      parsed,
      key: `${fileNo}-${parsed.index}`,
      fileName,
      include: !!parsed.type && !!parsed.date && !dup,
      type: parsed.type,
      date: parsed.date,
      duplicate: dup,
      dropTexts: false,
      checked: false,
      texts: parsed.texts.map((t) => {
        const findings = detect(t.raw, { knownNames, allowList, strict });
        return { label: t.label, raw: t.raw, findings, decisions: findings.map(() => undefined) };
      }),
    };
  });
}

/** Says what is still needed before an entry can be imported. */
function pendingReason(item: Item): string {
  if (!item.type) return 'choose a type.';
  if (!isValidIsoDate(item.date)) return 'enter a date.';
  if (item.texts.some((t) => (t as { draft?: string }).draft !== undefined)) return 'finish editing the text.';
  if (!item.texts.every((t) => t.decisions.every((d) => d !== undefined)))
    return 'choose Redact or Not identifying for each highlighted word, or leave out the text.';
  return 'tick the safeguarding confirmation below the text.';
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

export function ImportScreen({ settings, records, onImport, onDirtyChange }: Props) {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Batch | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [showDuplicates, setShowDuplicates] = useState(false);
  useEffect(() => onDirtyChange?.(result !== null), [result, onDirtyChange]);

  const existingKeys = useMemo(
    () => new Set(records.filter((r): r is EvidenceEvent => r.kind === 'event' && !!r.importKey).map((r) => r.importKey!)),
    [records],
  );

  /** Reads one or more PDFs on this device and adds their entries to the review. The same file
   * chosen twice is read once, and an entry already in the portfolio or in an earlier file of
   * this import is left unticked. */
  async function readFiles(files: File[]) {
    if (!files.length) return;
    setBusy(true);
    const notes: string[] = [];
    const batch: Batch = result ?? { namesForGuard: [], hashes: [], files: [] };
    const reads: { name: string; fileNo: number; parsed: ParseResult; before: boolean }[] = [];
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
          const pages = await readPdfLines(data);
          const parsed = parseKaizen(pages, { fileName: file.name });
          if (parsed.looksScanned) {
            notes.push(`${file.name}: no text found. It looks like a scanned image, which the app cannot read. Download it from Kaizen again as a text PDF.`);
            continue;
          }
          const before = prior.get(hash);
          if (before) importedBefore++;
          batch.hashes.push(hash);
          batch.files.push(file.name);
          reads.push({ name: file.name, fileNo: batch.hashes.length, parsed, before: !!before });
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
      const inBatch = new Set(items.map((x) => importKey({ ...x.parsed, type: x.type, date: x.date })));
      const allow = settings?.guardAllowList ?? [];
      const added: Item[] = [];
      for (const r of reads) added.push(...buildItems(r.parsed, r.name, r.fileNo, existingKeys, inBatch, batch.namesForGuard, allow, r.before));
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
      const dupes = added.length - fresh;
      setStatus(
        [
          fresh
            ? `Found ${fresh} new ${fresh === 1 ? 'entry' : 'entries'} in ${reads.length} ${reads.length === 1 ? 'file' : 'files'}.`
            : `No new entries in ${reads.length === 1 ? 'this file' : `these ${reads.length} files`}.`,
          dupes ? `${dupes} ${dupes === 1 ? 'entry' : 'entries'} already imported, repeated or left out before ${dupes === 1 ? 'is' : 'are'} hidden.` : '',
          importedBefore ? `${importedBefore} of the files ${importedBefore === 1 ? 'was' : 'were'} imported before.` : '',
          fresh ? 'Check them below before importing.' : '',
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
        texts,
      };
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
    });
    setResult(null);
    setShowDuplicates(false);
    setItems([]);
    setStatus(`Imported ${out.length} entries. The ${(result?.files.length ?? 1) > 1 ? 'PDFs' : 'PDF'} and every name in ${(result?.files.length ?? 1) > 1 ? 'them' : 'it'} have been discarded.`);
  }

  function goToNextPending() {
    const el = document.querySelector<HTMLElement>('article.review.pending');
    el?.scrollIntoView({ block: 'center' });
    el?.focus();
  }

  const included = items.filter((x) => x.include);
  const notReady = included.filter((x) => !itemReady(x)).length;
  const hidden = items.filter((x) => x.duplicate).length;
  const order = items
    .map((x, i) => ({ x, i }))
    // Entries already in the portfolio, or repeated from an earlier file, are hidden unless asked for.
    .filter(({ x }) => showDuplicates || !x.duplicate)
    .sort((a, b) => Number(!!a.x.parsed.type) - Number(!!b.x.parsed.type) || a.i - b.i);

  return (
    <section className="panel">
      <h2>Import from Kaizen</h2>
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
            In Kaizen, open <strong>Reports</strong>, choose <strong>All ePortfolio Report</strong>, then{' '}
            <strong>Generate</strong> and download the PDF.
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
              <Icon name="shield" size={14} /> The file stays on this device. It is read here and never uploaded.
            </span>
          </label>
        </>
      )}
      <p role="status">{status}</p>

      {result && (
        <>
          <p className="note small">
            Names, GMC numbers and Location lines have been dropped. Free text is checked for names, places and patient
            details before anything is kept. Draft or requested status is not shown in the PDF, so every entry is treated
            as completed: untick any that are not.
            {result.generatedOn && ` Report generated ${formatDate(result.generatedOn)}.`}
          </p>
          <label className="button small noprint">
            <Icon name="upload" size={14} /> Add another PDF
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
          {hidden > 0 && (
            <button className="link small" onClick={() => setShowDuplicates(!showDuplicates)}>
              {showDuplicates ? `Hide the ${hidden} hidden ${hidden === 1 ? 'entry' : 'entries'}` : `Show the ${hidden} hidden ${hidden === 1 ? 'entry' : 'entries'}`}
            </button>
          )}
          {order.map(({ x: item, i }) => (
            <ReviewItem key={item.key} item={item} showFile={(result?.files.length ?? 0) > 1} onChange={(p) => update(i, p)} onDecide={(t, f, d) => decide(i, t, f, d)} onEdit={(t, a) => editText(i, t, a)} />
          ))}
          <div className="row sticky-actions">
            <button className="primary" disabled={notReady > 0 || included.length === 0} onClick={doImport}>
              Import {included.length} {included.length === 1 ? 'entry' : 'entries'}
            </button>
            <button onClick={cancel}>Cancel</button>
            {notReady > 0 && (
              <button className="link" onClick={goToNextPending}>
                {notReady} still {notReady === 1 ? 'needs' : 'need'} checking: go to next
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function ReviewItem({
  item,
  onChange,
  onDecide,
  onEdit,
  showFile,
}: {
  item: Item;
  showFile: boolean;
  onChange(p: Partial<Item>): void;
  onDecide(text: number, finding: number, d: Decision): void;
  onEdit(text: number, action: 'start' | 'cancel' | 'done' | { draft: string }): void;
}) {
  const p = item.parsed;
  const strict = strictFor(item.type);
  const alerts = item.texts.reduce((a, t) => a + t.findings.length, 0);
  const ready = itemReady(item);
  // Same letters as the import will use, so the preview matches what is kept.
  const ph = new Placeholders();
  return (
    <article className={`review ${item.include ? '' : 'excluded'} ${ready ? '' : 'pending'}`} tabIndex={-1}>
      {!ready && <p className="small warn"><strong>Needs checking:</strong> {pendingReason(item)}</p>}
      <div className="row">
        <label className="check">
          <input type="checkbox" checked={item.include} onChange={(e) => onChange({ include: e.target.checked })} />
          Import
        </label>
        <select aria-label="Type" value={item.type ?? ''} onChange={(e) => onChange({ type: (e.target.value || undefined) as EventType | undefined })}>
          <option value="">Choose type…</option>
          {EVENT_TYPES.map((t) => (
            <option key={t} value={t}>{EVENT_TYPE_LABELS[t]}</option>
          ))}
        </select>
        <input type="date" aria-label="Date" value={item.date ?? ''} onChange={(e) => onChange({ date: e.target.value || undefined })} />
        <span className="small muted">
          {showFile ? `${item.fileName}, page ${p.page}` : `Page ${p.page}`}
        </span>
        {item.duplicate === 'saved' && <span className="small">Already imported</span>}
        {item.duplicate === 'batch' && <span className="small">Also in an earlier file</span>}
        {item.duplicate === 'seen' && <span className="small">Left out last time this file was imported</span>}
        {strict && <span className="badge s-missing">Strict check</span>}
      </div>
      {!p.type && <p className="small muted">Title in the PDF: “{p.title.slice(0, 80)}”</p>}
      <p className="small">
        {p.capabilityCodes.length ? p.capabilityCodes.join(', ') : 'No capability codes found.'}
        {p.dops?.procedure && ` · ${PROCEDURE_LABELS[p.dops.procedure]}`}
        {p.dops && ` · ${p.dops.competentUnsupervised ? 'Competent to perform unsupervised' : 'Not rated competent unsupervised'}`}
        {p.significantConcerns && ' · Concerns raised'}
      </p>
      {p.warnings.map((w) => (
        <p key={w} className="small warn">{w}</p>
      ))}

      {item.include && item.texts.length > 0 && (
        <div className="texts">
          <div className="row">
            <strong className="small">
              Free text: {alerts === 0 ? 'no alerts' : `${alerts} ${alerts === 1 ? 'alert' : 'alerts'}`}
            </strong>
            <label className="check small">
              <input type="checkbox" checked={item.dropTexts} onChange={(e) => onChange({ dropTexts: e.target.checked })} />
              Leave out the text (keep the entry without it)
            </label>
            {!item.dropTexts && alerts === 0 && !strict && (
              <button className="chip" onClick={() => onChange({ showTexts: !item.showTexts })}>
                {item.showTexts ? 'Hide text' : 'Show and edit text'}
              </button>
            )}
          </div>
          {!item.dropTexts && (alerts > 0 || strict || item.showTexts) &&
            item.texts.map((t, ti) => (
              <div key={ti} className="text-block">
                <div className="row small muted">
                  <span>{t.label}</span>
                  {t.draft === undefined && (
                    <button className="chip" onClick={() => onEdit(ti, 'start')}>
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
                      <button className="primary" onClick={() => onEdit(ti, 'done')}>
                        Done editing
                      </button>
                      <button onClick={() => onEdit(ti, 'cancel')}>Cancel edit</button>
                      <span className="muted">The edited text is checked again when you finish.</span>
                    </div>
                  </>
                ) : (
                  <Highlighted {...t} ph={ph} />
                )}
                {t.draft === undefined && t.findings.map((f, fi) => (
                  <div key={fi} className="row small finding">
                    <span>
                      “{f.text}”: {f.reason}
                    </span>
                    <button className={t.decisions[fi] === 'redact' ? 'chip on' : 'chip'} onClick={() => onDecide(ti, fi, 'redact')}>
                      Redact
                    </button>
                    <button className={t.decisions[fi] === 'allow' ? 'chip on' : 'chip'} onClick={() => onDecide(ti, fi, 'allow')}>
                      Not identifying
                    </button>
                  </div>
                ))}
              </div>
            ))}
          {!item.dropTexts && strict && (
            <label className="check small">
              <input type="checkbox" checked={item.checked} onChange={(e) => onChange({ checked: e.target.checked })} />
              I have read this safeguarding text and it does not identify the child, family or anyone else
            </label>
          )}
        </div>
      )}
    </article>
  );
}
