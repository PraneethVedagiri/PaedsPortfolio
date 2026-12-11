import { START_CCT_CUTOFF } from '../rules/rulebook-2026-27';
import type { GradeTarget, Requirement, Rulebook, Source } from '../rules/types';
import { canonicalKey, extractCodes } from './capabilities';
import { daysBetween, formatDate, toDayNumber } from './dates';
import { arcpWindow, expectedByNow, isInWindow, timeUsedYears, type ArcpWindow } from './pace';
import {
  GRADES,
  type Course,
  type EvidenceEvent,
  type Exam,
  type Grade,
  type IsoDate,
  type PortfolioRecord,
  type Settings,
} from './types';

export type GapStatus = 'done' | 'onTrack' | 'behind' | 'missing' | 'notNeeded' | 'cantTell';

export const STATUS_LABELS: Record<GapStatus, string> = {
  done: 'Done',
  onTrack: 'On track',
  behind: 'Behind',
  missing: 'Missing',
  notNeeded: 'Not needed this grade',
  cantTell: "Can't tell",
};

export interface RequirementResult {
  requirement: Requirement;
  status: GapStatus;
  /** Why it has this status, in one plain sentence. */
  reason: string;
  /** e.g. "1 of 1" */
  countText?: string;
  source: Source;
}

export interface ConcernFlag {
  event: EvidenceEvent;
}

export interface GapReport {
  window: ArcpWindow;
  daysToArcp: number;
  usedYears: number;
  results: RequirementResult[];
  concerns: ConcernFlag[];
  counts: Record<GapStatus, number>;
}

interface Ctx {
  settings: Settings;
  today: IsoDate;
  window: ArcpWindow;
  usedYears: number;
  /** ARCP is within the "Missing" window. */
  nearArcp: boolean;
  events: EvidenceEvent[];
  courses: Course[];
  exams: Exam[];
}

const gradeIndex = (g: Grade) => GRADES.indexOf(g);

function completed(events: EvidenceEvent[]) {
  return events.filter((e) => e.status === 'completed');
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** Status when a requirement is not met. */
function unmetStatus(ctx: Ctx): GapStatus {
  return ctx.nearArcp ? 'missing' : 'behind';
}

/** Is a course current on the next ARCP date? No expiry entered counts as current. */
function courseCurrent(course: Course, arcpDate: IsoDate): boolean {
  return !course.expiryDate || toDayNumber(course.expiryDate) >= toDayNumber(arcpDate);
}

function targetFor(req: Requirement, settings: Settings): GradeTarget {
  const target = req.perGrade[settings.grade];
  // START: ST6 to ST7 only if CCT is on or before 31 March 2028.
  if (req.check.kind === 'eventEver' && req.check.eventType === 'START') {
    if ((settings.grade === 'ST6' || settings.grade === 'ST7') && settings.cctDate) {
      if (toDayNumber(settings.cctDate) <= toDayNumber(START_CCT_CUTOFF)) {
        return { kind: 'milestone', dueGrade: 'ST7', dueLabel: 'needed before CCT' };
      }
    }
    if (settings.grade === 'ST6' || settings.grade === 'ST7') {
      if (!settings.cctDate) {
        return { kind: 'confirmByHand', note: 'Needed only if your CCT is on or before 31 Mar 2028. Add your CCT date in Set up.' };
      }
      return { kind: 'notApplicable', note: 'Not needed: your CCT is after 31 Mar 2028.' };
    }
  }
  return target;
}

// ---------------------------------------------------------------------------------
// "Is it met?" for each kind of check. Returns met + a short description.

interface Met {
  met: boolean;
  /** Number done, for count-based checks. */
  done?: number;
  /** A reason the requirement is not met even though something exists, e.g. "5 of 7 responses". */
  partial?: string;
  detail?: string;
}

function evaluateMet(req: Requirement, ctx: Ctx, target: GradeTarget): Met {
  const c = req.check;
  switch (c.kind) {
    case 'eventCount': {
      const inWindow = completed(ctx.events).filter((e) => e.type === c.eventType && isInWindow(e.date, ctx.window));
      const required = target.kind === 'count' || target.kind === 'pair' ? target.count : 0;
      if (c.consultantRule && inWindow.length > 0 && !inWindow.some((e) => e.assessorIsConsultant === 'yes')) {
        return { met: false, done: inWindow.length, partial: 'none by a consultant yet' };
      }
      return { met: inWindow.length >= required, done: inWindow.length };
    }
    case 'msf': {
      const msfs = completed(ctx.events).filter((e) => e.type === 'MSF' && isInWindow(e.date, ctx.window));
      const good = msfs.filter((e) => e.msf && e.msf.closed && e.msf.responses >= c.minResponses);
      if (good.length > 0) {
        const comp = good.map((e) => e.msf!.compositionOk);
        if (comp.includes('yes')) return { met: true, done: good.length };
        if (comp.includes('unknown')) {
          return { met: true, done: good.length, detail: 'Respondent mix not known: confirm by hand that it includes your ES or CS and 2 other consultants.' };
        }
        return { met: false, done: 0, partial: 'respondents do not include your ES or CS and 2 other consultants' };
      }
      if (msfs.length > 0) {
        const best = msfs.reduce((a, b) => ((a.msf?.responses ?? 0) >= (b.msf?.responses ?? 0) ? a : b));
        const n = best.msf?.responses ?? 0;
        const open = best.msf && !best.msf.closed ? ', still open' : '';
        return { met: false, done: 0, partial: `${n} of ${c.minResponses} responses${open}` };
      }
      return { met: false, done: 0 };
    }
    case 'mandatoryDops': {
      const dops = completed(ctx.events).filter(
        (e) => e.type === 'DOPS' && e.dops?.mandatory && e.dops.procedure === c.procedure,
      );
      const valid = dops.filter((e) => c.simulationAllowed || !e.dops!.simulated);
      if (valid.some((e) => e.dops!.competentUnsupervised)) return { met: true, done: 1 };
      if (c.alsoMetByCourses) {
        const course = ctx.courses.find(
          (x) => c.alsoMetByCourses!.includes(x.course) && courseCurrent(x, ctx.settings.nextArcpDate),
        );
        if (course) return { met: true, done: 1, detail: `Met by a current ${course.course} certificate.` };
      }
      if (valid.length > 0) return { met: false, done: 0, partial: 'repeat needed (not yet rated competent to perform unsupervised)' };
      if (dops.length > 0) return { met: false, done: 0, partial: 'must be done in a real, not simulated, setting' };
      return { met: false, done: 0 };
    }
    case 'course': {
      const courses = ctx.courses.filter((x) => c.anyOf.includes(x.course));
      if (courses.some((x) => courseCurrent(x, ctx.settings.nextArcpDate))) return { met: true, done: 1 };
      if (courses.length > 0) {
        const latest = courses.reduce((a, b) => ((a.expiryDate ?? '') >= (b.expiryDate ?? '') ? a : b));
        return { met: false, done: 0, partial: `expires ${formatDate(latest.expiryDate)}, before your ARCP` };
      }
      return { met: false, done: 0 };
    }
    case 'exams': {
      const passed = c.allOf.filter((x) => ctx.exams.some((e) => e.exam === x && e.passed));
      return { met: passed.length === c.allOf.length, done: passed.length };
    }
    case 'eventEver': {
      const any = completed(ctx.events).some((e) => e.type === c.eventType);
      return { met: any, done: any ? 1 : 0 };
    }
  }
}

function evaluate(req: Requirement, ctx: Ctx): RequirementResult {
  const target = targetFor(req, ctx.settings);
  const base = { requirement: req, source: req.source };

  switch (target.kind) {
    case 'noMinimum':
    case 'optional':
    case 'notApplicable': {
      const met = evaluateMet(req, ctx, target);
      const label = target.kind === 'noMinimum' ? 'No minimum' : target.kind === 'optional' ? 'Optional at this grade' : 'Not part of this grade';
      const countText = met.done !== undefined && req.check.kind === 'eventCount' ? `${met.done} this window` : undefined;
      return { ...base, status: 'notNeeded', reason: [label + '.', target.note].filter(Boolean).join(' '), countText };
    }
    case 'confirmByHand':
      return { ...base, status: 'cantTell', reason: target.note };

    case 'count': {
      const met = evaluateMet(req, ctx, target);
      const done = met.done ?? 0;
      const countText = `${Math.min(done, target.count)} of ${target.count}`;
      if (met.met) return { ...base, status: 'done', reason: met.detail ?? 'Minimum met for this grade.', countText };
      if (met.partial) {
        // Something exists but does not count yet (e.g. MSF with too few responses).
        return { ...base, status: unmetStatus(ctx), reason: capitalise(met.partial) + '.', countText: req.check.kind === 'msf' ? met.partial : countText };
      }
      if (ctx.nearArcp) {
        return { ...base, status: 'missing', reason: `Not met, and your ARCP is in ${plural(Math.max(0, daysBetween(ctx.today, ctx.settings.nextArcpDate)), 'day')}.`, countText };
      }
      if (target.count === 1) {
        // A requirement of 1 per grade is due by the next ARCP, not pro rata.
        return { ...base, status: 'onTrack', reason: 'Not done yet. Due by your next ARCP.', countText };
      }
      const expected = expectedByNow(target.count, ctx.usedYears);
      if (done >= expected) {
        return { ...base, status: 'onTrack', reason: `${done} done; ${expected} expected by now for the time used.`, countText };
      }
      return { ...base, status: 'behind', reason: `${done} done; ${expected} expected by now for the time used.`, countText };
    }

    case 'pair': {
      const met = evaluateMet(req, ctx, target);
      const [a, b] = target.grades;
      const countText = `${Math.min(met.done ?? 0, target.count)} of ${target.count}`;
      const across = `${target.count} needed across ${a} and ${b}`;
      if (met.met) return { ...base, status: 'done', reason: `Done (${across}).`, countText };
      if (target.position === 'first') {
        return { ...base, status: 'onTrack', reason: `Not done yet. ${capitalise(across)}, so it is due by your ${b} ARCP.`, countText };
      }
      const type = req.check.kind === 'eventCount' ? req.check.eventType : undefined;
      const earlier = completed(ctx.events).some(
        (e) => e.type === type && toDayNumber(e.date) < toDayNumber(ctx.window.start),
      );
      if (earlier) {
        return {
          ...base,
          status: 'cantTell',
          reason: `None in this ARCP window, but you have an earlier one. If it was done in ${a}, this is met (${across}).`,
          countText,
        };
      }
      if (ctx.nearArcp) return { ...base, status: 'missing', reason: `Not done, and your ARCP is close (${across}).`, countText };
      return { ...base, status: 'onTrack', reason: `Not done yet. Due by your next ARCP (${across}).`, countText };
    }

    case 'milestone': {
      const met = evaluateMet(req, ctx, target);
      const total = req.check.kind === 'exams' ? req.check.allOf.length : 1;
      const countText = `${Math.min(met.done ?? 0, total)} of ${total}`;
      if (met.met) return { ...base, status: 'done', reason: met.detail ?? 'Done.', countText };
      const atDueGrade = gradeIndex(ctx.settings.grade) === gradeIndex(target.dueGrade);
      const overdue = gradeIndex(ctx.settings.grade) > gradeIndex(target.dueGrade);
      const what = met.partial ? capitalise(met.partial) + '. ' : 'Not done yet. ';
      const status: GapStatus = atDueGrade && ctx.nearArcp ? 'missing' : 'behind';
      const when = overdue ? `This was ${target.dueLabel}.` : `${capitalise(target.dueLabel)}.`;
      return { ...base, status, reason: what + when, countText };
    }
  }
}

function capitalise(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function runGapCheck(
  rulebook: Rulebook,
  settings: Settings,
  records: PortfolioRecord[],
  today: IsoDate,
): GapReport {
  const window = arcpWindow(settings);
  const daysToArcp = daysBetween(today, settings.nextArcpDate);
  const usedYears = timeUsedYears(settings, today);
  const ctx: Ctx = {
    settings,
    today,
    window,
    usedYears,
    nearArcp: daysToArcp <= settings.missingWindowWeeks * 7,
    events: records.filter((r): r is EvidenceEvent => r.kind === 'event'),
    courses: records.filter((r): r is Course => r.kind === 'course'),
    exams: records.filter((r): r is Exam => r.kind === 'exam'),
  };
  const results = rulebook.requirements.map((r) => evaluate(r, ctx));
  const concerns = completed(ctx.events)
    .filter((e) => e.significantConcerns)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((event) => ({ event }));
  const counts = { done: 0, onTrack: 0, behind: 0, missing: 0, notNeeded: 0, cantTell: 0 } as Record<GapStatus, number>;
  for (const r of results) counts[r.status]++;
  return { window, daysToArcp, usedYears, results, concerns, counts };
}

// ---------------------------------------------------------------------------------
// Key capability coverage.

export interface CapabilityCoverage {
  key: string;
  domain: number;
  kc: number;
  /** Syllabus wording. */
  text: string;
  /** Completed events tagged to this capability, or to any of its parts. */
  events: EvidenceEvent[];
  /** Parts of this capability (e.g. KC3.1 to KC3.4), each with its own events. */
  parts: { code: string; label: string; events: EvidenceEvent[] }[];
}

export interface DomainCoverage {
  number: number;
  name: string;
  learningOutcome: string;
  capabilities: CapabilityCoverage[];
  zeroCount: number;
}

export interface CoverageReport {
  domains: DomainCoverage[];
  /** Codes on events that are not in the rulebook's list. */
  unrecognised: { code: string; events: EvidenceEvent[] }[];
}

export function capabilityCoverage(rulebook: Rulebook, records: PortfolioRecord[]): CoverageReport {
  const events = completed(records.filter((r): r is EvidenceEvent => r.kind === 'event'));
  const byKey = new Map<string, EvidenceEvent[]>();
  const byPart = new Map<string, EvidenceEvent[]>();
  const add = (map: Map<string, EvidenceEvent[]>, k: string, e: EvidenceEvent) => map.set(k, [...(map.get(k) ?? []), e]);
  for (const e of events) {
    const parsed = e.capabilityCodes.flatMap((c) => extractCodes(c));
    for (const k of new Set(parsed.map((p) => p.key))) add(byKey, k, e);
    for (const k of new Set(parsed.filter((p) => p.sub !== undefined).map((p) => `${p.key}.${p.sub}`))) add(byPart, k, e);
  }
  const known = new Set<string>();
  const domains = rulebook.domains.map((d) => {
    const capabilities: CapabilityCoverage[] = d.keyCapabilities.map(({ kc, text }) => {
      const key = canonicalKey(d.number, kc);
      known.add(key);
      const parts = (rulebook.subCapabilities[key]?.items ?? []).map((p) => ({
        code: `${key}.${p.sub}`,
        label: p.label,
        events: byPart.get(`${key}.${p.sub}`) ?? [],
      }));
      return { key, domain: d.number, kc, text, events: byKey.get(key) ?? [], parts };
    });
    return {
      number: d.number,
      name: d.name,
      learningOutcome: d.learningOutcome,
      capabilities,
      zeroCount: capabilities.filter((c) => c.events.length === 0).length,
    };
  });
  const unrecognised = [...byKey.entries()].filter(([k]) => !known.has(k)).map(([code, evs]) => ({ code, events: evs }));
  return { domains, unrecognised };
}
