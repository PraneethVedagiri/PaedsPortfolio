import { toDayNumber } from '../domain/dates';
import { RULEBOOK_2026_27 } from './rulebook-2026-27';
import type { Rulebook } from './types';

export const RULEBOOKS: Rulebook[] = [RULEBOOK_2026_27];

export interface RulebookChoice {
  rulebook: Rulebook;
  /** True when no rulebook covers the ARCP date and the latest one is used instead. */
  fallback: boolean;
}

/** The rulebook an ARCP is judged against, chosen by the ARCP date. */
export function rulebookFor(nextArcpDate: string | undefined): RulebookChoice {
  if (nextArcpDate) {
    const d = toDayNumber(nextArcpDate);
    const match = RULEBOOKS.find((r) => d >= toDayNumber(r.validFrom) && d <= toDayNumber(r.validTo));
    if (match) return { rulebook: match, fallback: false };
  }
  return { rulebook: RULEBOOKS[RULEBOOKS.length - 1], fallback: true };
}

export type { Rulebook, Requirement, Source } from './types';
