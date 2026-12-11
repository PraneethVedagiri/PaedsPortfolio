import { addDays, toDayNumber } from './dates';
import type { IsoDate, Settings } from './types';

// Pace, as set out in the spec:
//   Time used = calendar days from the start of the window to today, minus time out of
//   programme, each day weighted by the LTFT percentage that applied on it.
//   Expected by now = requirement × (time used ÷ one whole-time year).

export const WHOLE_TIME_YEAR_DAYS = 365.25;

export interface ArcpWindow {
  /** First day of the window (inclusive). */
  start: IsoDate;
  /** The next ARCP date (inclusive). */
  end: IsoDate;
}

/** The window runs from the day after the last ARCP to the next ARCP date. If the last
 * ARCP is blank, it starts on the date the trainee started their current grade. */
export function arcpWindow(settings: Pick<Settings, 'lastArcpDate' | 'gradeStartDate' | 'nextArcpDate'>): ArcpWindow {
  const start = settings.lastArcpDate ? addDays(settings.lastArcpDate, 1) : settings.gradeStartDate;
  return { start, end: settings.nextArcpDate };
}

export function isInWindow(date: IsoDate, window: ArcpWindow): boolean {
  const d = toDayNumber(date);
  return d >= toDayNumber(window.start) && d <= toDayNumber(window.end);
}

function percentOn(day: number, settings: Pick<Settings, 'ltftPercent' | 'ltftPeriods'>): number {
  // A later period in the list wins if periods overlap.
  let pct = settings.ltftPercent;
  for (const p of settings.ltftPeriods) {
    if (day >= toDayNumber(p.from) && day <= toDayNumber(p.to)) pct = p.percent;
  }
  return pct;
}

function isOutOfProgramme(day: number, settings: Pick<Settings, 'oopPeriods'>): boolean {
  return settings.oopPeriods.some((p) => day >= toDayNumber(p.from) && day <= toDayNumber(p.to));
}

/** Whole-time-equivalent days used from the window start up to and including `today`. */
export function timeUsedDays(
  settings: Pick<Settings, 'ltftPercent' | 'ltftPeriods' | 'oopPeriods' | 'lastArcpDate' | 'gradeStartDate' | 'nextArcpDate'>,
  today: IsoDate,
): number {
  const window = arcpWindow(settings);
  const start = toDayNumber(window.start);
  const end = Math.min(toDayNumber(today), toDayNumber(window.end));
  let total = 0;
  for (let day = start; day < end; day++) {
    if (isOutOfProgramme(day, settings)) continue;
    total += percentOn(day, settings) / 100;
  }
  return total;
}

/** Time used as a fraction of one whole-time year. */
export function timeUsedYears(
  settings: Parameters<typeof timeUsedDays>[0],
  today: IsoDate,
): number {
  return timeUsedDays(settings, today) / WHOLE_TIME_YEAR_DAYS;
}

/** How many of `requirement` should be done by now, rounded down, capped at the requirement. */
export function expectedByNow(requirement: number, usedYears: number): number {
  return Math.min(requirement, Math.floor(requirement * usedYears));
}
