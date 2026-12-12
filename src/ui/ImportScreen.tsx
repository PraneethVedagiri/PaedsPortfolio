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
import { applyDecisions, detect, type Decision, type Finding } from '../privacy/guard';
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
}

interface Item {
  parsed: ParsedEvent;
  include: boolean;
  type?: EventType;
  date?: string;
  duplicate: boolean;
  texts: TextState[];
  /** "Leave out the text": keep the entry without any free text. */
  dropTexts: boolean;
  /** Strict mode: the trainee has read the text, even with no alerts. */
  checked: boolean;
}

const strictFor = (t?: EventType) => t === 'SAFEGUARDING_CBD';

function buildItems(result: ParseResult, existing: Set<string>, allowList: string[]): Item[] {
  return result.events.map((parsed) => {
    const dup = existing.has(importKey(parsed));
    const strict = strictFor(parsed.type);
    return {
      parsed,
      include: !!parsed.type && !!parsed.date && !dup,
      type: parsed.type,
      date: parsed.date,
      duplicate: dup,
      dropTexts: false,
      checked: false,
      texts: parsed.texts.map((t) => {
        const findings = detect(t.raw, { knownNames: result.namesForGuard, allowList, strict });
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
  const decided = item.texts.every((t) => t.decisions.every((d) => d !== undefined));
  return decided && (!strictFor(item.type) || item.checked);
}

function Highlighted({ raw: text, findings, decisions }: TextState) {
  const parts: React.ReactNode[] = [];
  let pos = 0;
  findings.forEach((f, i) => {
    parts.push(text.slice(pos, f.start));
    const d = decisions[i];
    parts.push(
      <mark key={i} className={d === 'redact' ? 'redacted' : d === 'allow' ? 'allowed' : 'flag'} title={f.reason}>
        {d === 'redact' ? `[${f.kind}]` : text.slice(f.start, f.end)}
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
  const [result, setResult] = useState<ParseResult | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => onDirtyChange?.(result !== null), [result, onDirtyChange]);

  const existingKeys = useMemo(
    () => new Set(records.filter((r): r is EvidenceEvent => r.kind === 'event' && !!r.importKey).map((r) => r.importKey!)),
    [records],
  );

  async function readFile(file: File) {
    setBusy(true);
    setStatus('Reading the PDF on this device…');
    try {
      const pages = await readPdfLines(await file.arrayBuffer());
      const parsed = parseKaizen(pages);
      if (parsed.looksScanned) {
        setStatus('No text found. This looks like a scanned image, which the app cannot read. Download the report from Kaizen again as a text PDF.');
        return;
      }
      setResult(parsed);
      setItems(buildItems(parsed, existingKeys, settings?.guardAllowList ?? []));
      setStatus(`Found ${parsed.events.length} entries. Check them below before importing.`);
    } catch (e) {
      setStatus(`Could not read this PDF: ${(e as Error).message}`);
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

  function cancel() {
    // Drops the parsed PDF, including the in-memory name list.
    setResult(null);
    setItems([]);
    setStatus('Import cancelled. Nothing was saved.');
  }

  async function doImport() {
    const allowed = new Set(settings?.guardAllowList ?? []);
    const out: EvidenceEvent[] = [];
    for (const item of items) {
      if (!item.include) continue;
      const p = item.parsed;
      const texts = item.dropTexts
        ? []
        : item.texts.map((t) => {
            t.findings.forEach((f, n) => t.decisions[n] === 'allow' && allowed.add(f.text));
            return { label: t.label, text: applyDecisions(t.raw, t.findings, t.decisions as Decision[]) };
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
    });
    setResult(null);
    setItems([]);
    setStatus(`Imported ${out.length} entries. The PDF and every name in it have been discarded.`);
  }

  function goToNextPending() {
    const el = document.querySelector<HTMLElement>('article.review.pending');
    el?.scrollIntoView({ block: 'center' });
    el?.focus();
  }

  const included = items.filter((x) => x.include);
  const notReady = included.filter((x) => !itemReady(x)).length;
  const order = items
    .map((x, i) => ({ x, i }))
    .sort((a, b) => Number(!!a.x.parsed.type) - Number(!!b.x.parsed.type) || a.i - b.i);

  return (
    <section className="panel">
      <h2>Import from Kaizen</h2>
      <ol className="steps" aria-label="Import steps">
        <li className={result ? 'done' : 'current'} aria-current={result ? undefined : 'step'}>
          <span>1</span> Choose PDF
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
              const f = e.dataTransfer.files[0];
              if (f) void readFile(f);
            }}
          >
            <input type="file" accept="application/pdf,.pdf" className="visually-hidden" disabled={busy} onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])} />
            <Icon name="upload" size={40} />
            <strong className="dz-title">Choose or drop your Kaizen PDF</strong>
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
          {order.map(({ x: item, i }) => (
            <ReviewItem key={item.parsed.index} item={item} onChange={(p) => update(i, p)} onDecide={(t, f, d) => decide(i, t, f, d)} />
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
}: {
  item: Item;
  onChange(p: Partial<Item>): void;
  onDecide(text: number, finding: number, d: Decision): void;
}) {
  const p = item.parsed;
  const strict = strictFor(item.type);
  const alerts = item.texts.reduce((a, t) => a + t.findings.length, 0);
  const ready = itemReady(item);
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
        <span className="small muted">Page {p.page}</span>
        {item.duplicate && <span className="small">Already imported</span>}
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
          </div>
          {!item.dropTexts && (alerts > 0 || strict) &&
            item.texts.map((t, ti) => (
              <div key={ti} className="text-block">
                <div className="small muted">{t.label}</div>
                <Highlighted {...t} />
                {t.findings.map((f, fi) => (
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
