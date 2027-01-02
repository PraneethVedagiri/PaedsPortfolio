// Every rule for reading a Kaizen "All ePortfolio Report" PDF lives in this one file, so a
// Kaizen layout change only needs this file updated. Layouts come from the build spec,
// which saw one full CbD and one completed DOPS (structure only), plus blank forms for
// Mini-CEX, HAT, LEADER, Safeguarding CbD, DOC and MSF set-up. Anything not yet seen in a
// real export is marked UNSEEN and may need adjusting once an anonymised sample arrives.

import type { EventType } from '../domain/types';

export interface TitleRule {
  re: RegExp;
  type: EventType;
  /** True when the title has not been seen in a real export yet. */
  unseen?: boolean;
}

/** Event titles, most specific first, so "Safeguarding Case Based Discussion" and
 * "LEADER Case Based Discussion" are never counted as an ordinary CbD. */
export const TITLE_RULES: TitleRule[] = [
  { re: /^Safeguarding Case Based Discussion\b/i, type: 'SAFEGUARDING_CBD' },
  { re: /^LEADER Case Based Discussion\b/i, type: 'LEADER' },
  { re: /^CBD \(Case Based Discussion\) assessment\b/i, type: 'CBD' },
  { re: /^Mini-CEX assessment\b/i, type: 'MINI_CEX' },
  { re: /^\d{4} Progress\+ Directly Observed Procedural Skills?\b/i, type: 'DOPS' },
  { re: /^DOPS \(Directly Observed Procedural Skills?\) assessment\b/i, type: 'DOPS' },
  { re: /^Handover Assessment Tool \(HAT\)/i, type: 'HAT' },
  { re: /^Discussion of Correspondence \(DOC\) assessment\b/i, type: 'DOC' },
  // UNSEEN titles: best guesses until a real export is seen.
  { re: /^ACAT\b|^Acute Care Assessment Tool\b/i, type: 'ACAT', unseen: true },
  { re: /^ECAT\b|^Epilepsy Clinical Assessment Tool\b|^Extended Clinical Assessment Tool\b/i, type: 'ECAT', unseen: true },
  { re: /^(?:ePaed )?MSF\b|^ePaed Multi[- ]Source Feedback\b|^Multi[- ]Source Feedback\b/i, type: 'MSF', unseen: true },
  { re: /^Educational Supervisor(?:'s)? (?:Trainer )?Report\b|^ESTR\b/i, type: 'ESTR', unseen: true },
  { re: /^Trainer Report[:\s-]*Readiness for Tier 2\b/i, type: 'TIER2_REPORT', unseen: true },
  { re: /^START\b|^Specialty Trainee Assessment of Readiness for Tenure\b/i, type: 'START', unseen: true },
];

/** Lines that look like an event title but match no rule, shown as "unclassified". */
export const UNKNOWN_TITLE_RE = /\b(?:assessment|Case Based Discussion|Procedural Skills?|Assessment Tool)\s*$|^(?:\S+\s+){1,4}(?:Feedback|Report)\s*$/i;

/** Form headings and questions, which are never event titles. */
export const NOT_A_TITLE_RE = /^(?:areas?|please|overall|what|how|did|does|do|are|is|was|were|any|global|summary|comments?|agreed|section|trainee|assessor|date)\b/i;

/** Kaizen's own form titles, e.g. "2023 Progress+ Mini-CEX - Mini Clinical Evaluation Exercise".
 * The form name after "Progress+" says the type. */
export const PROGRESS_TITLE_RE = /^\d{4}\s+(?:RCPCH\s+)?Progress\+\s+(?!Core\b|Curriculum\b|Specialty\b|.*\bDomain\b|.*\bLearning outcomes\b)(.+)$/i;

/** Names each form type, in title lines and file names. Order matters: the more specific first. */
export const FORM_NAME_RULES: { re: RegExp; type: EventType }[] = [
  { re: /safeguarding/i, type: 'SAFEGUARDING_CBD' },
  { re: /\bleader\b/i, type: 'LEADER' },
  { re: /mini[- ]?cex|mini clinical evaluation/i, type: 'MINI_CEX' },
  { re: /\bdops\b|directly observed procedural/i, type: 'DOPS' },
  { re: /\bhat\b|handover assessment/i, type: 'HAT' },
  { re: /\bdoc\b|discussion of correspondence/i, type: 'DOC' },
  { re: /\bacat\b|acute care assessment/i, type: 'ACAT' },
  { re: /\becat\b|epilepsy clinical assessment/i, type: 'ECAT' },
  { re: /\bmsf\b|multi[- ]?source feedback/i, type: 'MSF' },
  { re: /tier ?2/i, type: 'TIER2_REPORT' },
  { re: /\bestr\b|educational supervisor/i, type: 'ESTR' },
  { re: /\bstart\b|readiness for tenure/i, type: 'START' },
  { re: /\bcbd\b|case[- ]based discussion/i, type: 'CBD' },
];

/** The type a form name or file name points to, if any. */
export function typeFromFormName(name: string): EventType | undefined {
  const text = name.replace(/[_]+/g, ' ');
  return FORM_NAME_RULES.find((r) => r.re.test(text))?.type;
}

export type FieldKind =
  | 'eventDate'
  | 'filledInOn'
  | 'createdOn'
  | 'assessorPosition'
  | 'dopsMandatory'
  | 'dopsProcedure'
  | 'dopsIndicator'
  | 'grade'
  | 'curriculum'
  | 'freeText'
  /** A person's name or a location: read only to feed the guard's search list, then dropped. */
  | 'discard'
  | 'ignore';

export interface FieldRule {
  re: RegExp;
  kind: FieldKind;
  /** The whole label, for long labels that a PDF may wrap over two or three lines. */
  full?: string;
  /** Label shown on the review screen for free text. */
  label?: string;
}

/** Labelled fields. A value is on the same line after the label, or on the lines below it
 * up to the next label or title. */
export const FIELD_RULES: FieldRule[] = [
  // Dates. Kaizen spells it "Event occured on" (sic).
  { re: /^Event occ?urr?ed on:?/i, kind: 'eventDate' },
  { re: /^Date occ?urr?ed on:?/i, kind: 'eventDate' },
  { re: /^FILLED IN ON:?/i, kind: 'filledInOn' },
  { re: /^Created on:?/i, kind: 'createdOn' },
  { re: /^End date:?/i, kind: 'ignore' },

  // The concerns question is read from the whole entry (see CONCERNS_RE), because it often
  // wraps. This rule only stops the question running into the free text above it.
  { re: /^(?:Are there any )?significant concerns/i, kind: 'ignore' },

  // Assessor.
  { re: /^Assessor'?s position:?/i, kind: 'assessorPosition' },

  // DOPS.
  {
    re: /^Is this DOPS for a mandatory or optional procedure:?/i,
    full: 'Is this DOPS for a mandatory or optional procedure:',
    kind: 'dopsMandatory',
  },
  { re: /^Mandatory DOPS:?/i, kind: 'dopsProcedure' },
  { re: /^DOPS capability indicator:?/i, kind: 'dopsIndicator' },
  { re: /^Time take(?:n)? to observe and feedback/i, kind: 'ignore' },
  { re: /^Have you rated any section/i, kind: 'ignore' },
  { re: /^(?:Technical ability|Aseptic technique|Post procedure management):?/i, kind: 'ignore' },

  // Profile.
  { re: /^Progress\+ Core grade in current training post:?/i, kind: 'grade' },
  // Seen in both profile and assessor boxes, so it cannot tell who it describes.
  { re: /^Progress\+ Specialty Grade in current training post:?/i, kind: 'ignore' },
  { re: /^RCPCH Curriculum Access:?/i, kind: 'curriculum' },
  { re: /^Role:?/i, kind: 'ignore' },
  { re: /^RCPCH Progress\+? (?:sub-specialty|specialty) curricula:?/i, kind: 'ignore' },

  // Names and locations: never kept.
  { re: /^Location:?/i, kind: 'discard' },
  { re: /^Section filled in by:?/i, kind: 'discard' },
  { re: /^Full Name:?/i, kind: 'discard' },
  { re: /^GMC Number:?/i, kind: 'discard' },
  { re: /^About:?$/i, kind: 'discard' },
  { re: /^Assessor(?:'s)? name:?/i, kind: 'discard' },
  { re: /^(?:Educational|Clinical) Supervisor:?/i, kind: 'discard' },

  // Free text: kept on this device only, after the guard.
  { re: /^Brief clinical summary of the case:?/i, kind: 'freeText', label: 'Case summary' },
  { re: /^Brief summary of the case:?/i, kind: 'freeText', label: 'Case summary' },
  { re: /^Areas to consider for discussion and feedback:?/i, kind: 'freeText', label: 'Areas to consider' },
  {
    re: /^Please insert a brief summary of the case and the reasons why safeguarding concerns were raised\.?/i,
    full: 'Please insert a brief summary of the case and the reasons why safeguarding concerns were raised.',
    kind: 'freeText',
    label: 'Case summary and safeguarding concerns',
  },
  {
    re: /^Please record your initial reflections on this event here:?/i,
    full: 'Please record your initial reflections on this event here:',
    kind: 'freeText',
    label: 'Initial reflections',
  },
  { re: /^Initial reflections:?/i, kind: 'freeText', label: 'Initial reflections' },
  { re: /^Full reflections on case\/ ?event:?/i, kind: 'freeText', label: 'Reflections' },
  { re: /^Description \(optional\):?/i, kind: 'freeText', label: 'Description' },
  { re: /^Areas of strength and suggestions for development:?(?: Comments:?)?/i, kind: 'freeText', label: 'Assessor comments' },
  { re: /^Agreed Learning Objectives:?/i, kind: 'freeText', label: 'Agreed learning objectives' },
  { re: /^Category of abuse:?/i, kind: 'freeText', label: 'Category of abuse' },
  { re: /^Clinical Problem:?/i, kind: 'freeText', label: 'Clinical problem' },
  { re: /^Focus of clinical encounter:?/i, kind: 'freeText', label: 'Focus of encounter' },
  { re: /^Clinical setting(?: Safeguarding CBD)?:?/i, kind: 'freeText', label: 'Clinical setting' },

  // Linking sections: the codes are read from the whole entry, the wording is ignored.
  { re: /^Are you intending to link to key capabilities/i, kind: 'ignore' },
  { re: /^Please select your domain/i, kind: 'ignore' },
  { re: /^Now select key capabilities/i, kind: 'ignore' },
  { re: /^Linking to your curriculum/i, kind: 'ignore' },
  { re: /^\d{4} (?:RCPCH )?Progress\+? .*(?:Learning outcomes|Key Capabilities)/i, kind: 'ignore' },
  { re: /^Key Capability \d/i, kind: 'ignore' },
];

/** Dates as Kaizen prints them: "8 JUN, 2026", "8 Jun 2026" or "08/06/2026". */
export const DATE_PATTERNS: RegExp[] = [
  /\b(\d{1,2}) (JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*,? (\d{4})\b/i,
  /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/,
];

/** The report's own "generated" date, for the data freshness line. UNSEEN label. */
export const GENERATED_ON_RE = /\b(?:Generated|Report generated|Created|Printed)(?: on| at)?:?\s*(.+)$/i;

/** Mandatory DOPS procedure names as Kaizen prints them. */
export const PROCEDURE_RULES: { re: RegExp; procedure: 'PERIPHERAL_CANNULA' | 'LUMBAR_PUNCTURE' | 'NEONATAL_UVC' | 'INTRAOSSEOUS' }[] = [
  { re: /lumbar puncture/i, procedure: 'LUMBAR_PUNCTURE' },
  { re: /peripheral (?:venous )?cannul/i, procedure: 'PERIPHERAL_CANNULA' },
  { re: /umbilical venous|\bUVC\b/i, procedure: 'NEONATAL_UVC' },
  { re: /intra-?osseous|\bIO\b/i, procedure: 'INTRAOSSEOUS' },
];

/** "...significant concerns which should be discussed with the educational supervisor? Yes",
 * matched across line breaks. */
export const CONCERNS_RE = /significant concerns which should be discussed with the educational supervisor\??:?\s*(Yes|No)\b/i;

export const COMPETENT_UNSUPERVISED_RE = /competent to perform unsupervised/i;
export const SIMULATED_RE = /\bsimulat(?:ed|ion)\b/i;
export const CONSULTANT_RE = /\bconsultant\b|\bSAS\b|associate specialist|specialty doctor/i;
