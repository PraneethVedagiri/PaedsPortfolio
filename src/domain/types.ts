// Core data types. Every stored record has a permanent unique id and a "last changed"
// time, so accounts and sync can be added later without changing the screens.
//
// Privacy: no record holds names, locations or free-text case content. Phase 1 has no
// free-text fields at all; they arrive with the de-identification guard in a later phase.

export const GRADES = ['ST1', 'ST2', 'ST3', 'ST4', 'ST5', 'ST6', 'ST7'] as const;
export type Grade = (typeof GRADES)[number];

/** ISO calendar date, YYYY-MM-DD. */
export type IsoDate = string;

export interface BaseRecord {
  id: string;
  /** ISO timestamp of the last change. */
  updatedAt: string;
}

export const EVENT_TYPES = [
  'MINI_CEX',
  'CBD',
  'SAFEGUARDING_CBD',
  'LEADER',
  'ACAT',
  'ECAT',
  'HAT',
  'DOC',
  'DOPS',
  'MSF',
  'ESTR',
  'TIER2_REPORT',
  'START',
  // A form the trainee taught the app (see import/documentTypes.ts); its name is on the record.
  'OTHER',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  MINI_CEX: 'Mini-CEX',
  CBD: 'CbD',
  SAFEGUARDING_CBD: 'Safeguarding CbD',
  LEADER: 'LEADER',
  ACAT: 'ACAT',
  ECAT: 'ECAT',
  HAT: 'HAT',
  DOC: 'DOC',
  DOPS: 'DOPS',
  MSF: 'ePaed MSF',
  ESTR: 'Educational Supervisor Trainer Report',
  TIER2_REPORT: 'Trainer report: readiness for tier 2',
  START: 'START',
  OTHER: 'Other document',
};

export type EventStatus = 'completed' | 'draft' | 'requested';

export const MANDATORY_PROCEDURES = [
  'PERIPHERAL_CANNULA',
  'LUMBAR_PUNCTURE',
  'NEONATAL_UVC',
  'INTRAOSSEOUS',
] as const;
export type MandatoryProcedure = (typeof MANDATORY_PROCEDURES)[number];

export const PROCEDURE_LABELS: Record<MandatoryProcedure, string> = {
  PERIPHERAL_CANNULA: 'Peripheral venous cannula',
  LUMBAR_PUNCTURE: 'Lumbar puncture',
  NEONATAL_UVC: 'Neonatal umbilical venous catheterisation',
  INTRAOSSEOUS: 'Intraosseous needle insertion',
};

export interface DopsDetails {
  mandatory: boolean;
  /** Set when mandatory. */
  procedure?: MandatoryProcedure;
  /** True only when the DOPS capability indicator is "Competent to perform unsupervised". */
  competentUnsupervised: boolean;
  /** Done in simulation. Only intraosseous may count when simulated. */
  simulated: boolean;
}

/** Yes, no, or the PDF / trainee cannot tell. */
export type TriState = 'yes' | 'no' | 'unknown';

export interface MsfDetails {
  closed: boolean;
  responses: number;
  /** Respondents include the ES/CS and at least 2 other consultants. */
  compositionOk: TriState;
}

/** A free-text field kept on this device only, after the de-identification guard. */
export interface EventText {
  /** The field's label, e.g. "Initial reflections". */
  label: string;
  /** Redacted text: people replaced with A, B, C, places with X, Y, Z, and other details with [date], [number] and similar. */
  text: string;
}

export interface EvidenceEvent extends BaseRecord {
  kind: 'event';
  type: EventType;
  date: IsoDate;
  status: EventStatus;
  /** Kaizen key capability codes, stored exactly as Kaizen prints them, e.g. "DO4 CLO4 KC2". */
  capabilityCodes: string[];
  /** Assessor answered Yes to "significant concerns which should be discussed with the ES". */
  significantConcerns: boolean;
  /** Assessor was a consultant. Used for the DOC and core Mini-CEX consultant rules. */
  assessorIsConsultant: TriState;
  dops?: DopsDetails;
  msf?: MsfDetails;
  /** Where the entry came from. Missing means typed by hand. */
  origin?: 'manual' | 'pdf';
  /** Fingerprint of an imported entry, so uploading a newer PDF does not duplicate it. */
  importKey?: string;
  /** One-way fingerprints of the entry as it was in the PDF (see import/fingerprint.ts), so it is
   * recognised in a later PDF even after its type or date was changed here. No content. */
  importPrints?: string[];
  /** For type OTHER: the document type the trainee saved, and its name. */
  docTypeId?: string;
  docTypeName?: string;
  /** Free-text fields from the PDF, redacted by the guard. Never sent anywhere. */
  texts?: EventText[];
}

export const COURSE_TYPES = ['NLS', 'APLS', 'EPALS', 'SAFEGUARDING_L3'] as const;
export type CourseType = (typeof COURSE_TYPES)[number];
export const COURSE_LABELS: Record<CourseType, string> = {
  NLS: 'NLS',
  APLS: 'APLS',
  EPALS: 'EPALS',
  SAFEGUARDING_L3: 'Safeguarding training (Level 3)',
};

export interface Course extends BaseRecord {
  kind: 'course';
  course: CourseType;
  datePassed: IsoDate;
  /** Blank when unknown. Course expiry periods are Uncertain in the spec, so the trainee enters it. */
  expiryDate?: IsoDate;
}

export const EXAM_TYPES = ['FOP', 'TAS', 'AKP', 'CLINICAL'] as const;
export type ExamType = (typeof EXAM_TYPES)[number];
export const EXAM_LABELS: Record<ExamType, string> = {
  FOP: 'MRCPCH Foundation of Practice (theory)',
  TAS: 'MRCPCH Theory and Science (theory)',
  AKP: 'MRCPCH Applied Knowledge in Practice (theory)',
  CLINICAL: 'MRCPCH Clinical',
};

export interface Exam extends BaseRecord {
  kind: 'exam';
  exam: ExamType;
  passed: boolean;
  date?: IsoDate;
}

export type PortfolioRecord = EvidenceEvent | Course | Exam;

export interface DateRange {
  id: string;
  from: IsoDate;
  /** Inclusive. */
  to: IsoDate;
}

export interface LtftPeriod extends DateRange {
  percent: number;
}

export interface Settings extends BaseRecord {
  grade: Grade;
  gradeStartDate: IsoDate;
  /** Default LTFT percentage; 100 is full time. */
  ltftPercent: number;
  /** Periods at a different LTFT percentage. */
  ltftPeriods: LtftPeriod[];
  /** Periods out of programme, which do not count as training time. */
  oopPeriods: DateRange[];
  lastArcpDate?: IsoDate;
  nextArcpDate: IsoDate;
  cctDate?: IsoDate;
  /** Weeks before ARCP when an unmet requirement turns from Behind/On track to Missing. */
  missingWindowWeeks: number;
  /** The last Kaizen PDF imported, for the data freshness line. */
  lastImport?: { generatedOn?: IsoDate; importedAt: string; events: number };
  /** SHA-256 fingerprints of PDFs already imported, so the same file is recognised. No content. */
  importedFiles?: { hash: string; importedAt: string }[];
  /** Document types the trainee taught the app: a form's name and headings only, no answers. */
  documentTypes?: import('../import/documentTypes').DocumentType[];
  /** Fingerprints of entries the trainee chose not to import, so they stay hidden next time. No content. */
  leftOutPrints?: string[];
  /** When a backup was last downloaded, for the backup reminder. */
  lastBackupAt?: string;
  /** Words the trainee marked "Not identifying", so the guard does not flag them again. */
  guardAllowList?: string[];
  /** Matcher learning from confirmed links: code -> word stem -> count. On this device only. */
  matcherLearning?: Record<string, Record<string, number>>;
}

/** The name to show for an entry's type: a saved document type's own name, or the type's label. */
export function eventTypeLabel(ev: { type: EventType; docTypeId?: string; docTypeName?: string }): string {
  if (ev.type !== 'OTHER') return EVENT_TYPE_LABELS[ev.type];
  return (ev.docTypeId && docTypeNames.get(ev.docTypeId)) || ev.docTypeName || EVENT_TYPE_LABELS[ev.type];
}

/** The current names of saved document types, so a renamed type shows its new name on old entries. */
let docTypeNames = new Map<string, string>();
export function setDocTypeNames(types: { id: string; name: string }[] | undefined): void {
  docTypeNames = new Map((types ?? []).map((t) => [t.id, t.name]));
}
