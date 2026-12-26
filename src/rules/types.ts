import type { CourseType, EventType, ExamType, Grade, MandatoryProcedure } from '../domain/types';

export interface Source {
  title: string;
  url: string;
  /** Printed page number in the source document, where it helps. */
  page?: string;
}

export type Confidence = 'Confirmed' | 'Uncertain';

/** What a requirement asks of one grade. */
export type GradeTarget =
  /** No minimum (Mini-CEX, CbD). Counted and shown, never a gap. */
  | { kind: 'noMinimum'; note?: string }
  /** Optional or suggested at this grade. Never a gap. */
  | { kind: 'optional'; note?: string }
  /** Not part of this grade at all. */
  | { kind: 'notApplicable'; note?: string }
  /** Needs this many inside the current ARCP window. */
  | { kind: 'count'; count: number }
  /** A count shared by two grades, e.g. 1 HAT across ST1 and ST2. Counts in the current
   * ARCP window; at the second grade, earlier ones may also count, so the trainee confirms. */
  | { kind: 'pair'; count: number; grades: [Grade, Grade]; position: 'first' | 'second' }
  /** Must be done once, by the ARCP that closes `dueGrade`. Counts at any date. */
  | { kind: 'milestone'; dueGrade: Grade; dueLabel: string }
  /** The rule is too unclear to check automatically; the trainee confirms by hand. */
  | { kind: 'confirmByHand'; note: string };

export type Check =
  /** Completed events of one type inside the ARCP window. */
  | { kind: 'eventCount'; eventType: EventType; consultantRule?: boolean }
  /** ePaed MSF: closed with at least `minResponses` responses. */
  | { kind: 'msf'; minResponses: number }
  /** One mandatory DOPS rated "Competent to perform unsupervised", in a real setting
   * unless `simulationAllowed`. `alsoMetByCourses` lets a current course stand in. */
  | {
      kind: 'mandatoryDops';
      procedure: MandatoryProcedure;
      simulationAllowed: boolean;
      alsoMetByCourses?: CourseType[];
    }
  /** At least one of these courses passed, and current (not expired) at the next ARCP. */
  | { kind: 'course'; anyOf: CourseType[] }
  /** All of these exams passed. */
  | { kind: 'exams'; allOf: ExamType[] }
  /** A completed event of this type at any date (one-off reports). */
  | { kind: 'eventEver'; eventType: EventType };

export type RequirementGroup = 'Assessments' | 'Procedures (DOPS)' | 'Courses and exams' | 'Supervisor reports';

export interface Requirement {
  id: string;
  label: string;
  group: RequirementGroup;
  check: Check;
  perGrade: Record<Grade, GradeTarget>;
  confidence: Confidence;
  /** Why it is Uncertain, shown beside the rule. */
  uncertainNote?: string;
  source: Source;
}

export interface KeyCapability {
  /** Position in the syllabus list, which is the KC number Kaizen prints. */
  kc: number;
  /** Wording copied from the RCPCH syllabus PDF. */
  text: string;
}

export interface SyllabusDomain {
  number: number;
  name: string;
  learningOutcome: string;
  keyCapabilities: KeyCapability[];
  /** RCPCH Illustrations: example scenarios for the whole learning outcome. */
  illustrations?: string[];
  /** For each Illustration, in the same order, the KC numbers it reflects (closest first). */
  illustrationKcs?: number[][];
}

/** Kaizen splits some capabilities into numbered parts, e.g. KC3.3 for lumbar puncture. */
export interface SubCapability {
  sub: number;
  label: string;
}

export interface Rulebook {
  id: string;
  /** e.g. "2026/27" */
  trainingYear: string;
  /** First and last day this rulebook applies to (an ARCP date inside this range). */
  validFrom: string;
  validTo: string;
  status: Confidence;
  summary: string;
  sources: Source[];
  requirements: Requirement[];
  /** Core (ST1 to ST4) learning outcomes and key capabilities. */
  domains: SyllabusDomain[];
  domainsSource: Source;
  /** Generic specialty (ST5 to ST7) learning outcomes and key capabilities. */
  specialtyDomains: SyllabusDomain[];
  specialtySource: Source;
  /** Parts of a capability, keyed by its canonical code, e.g. "DO3 CLO3 KC3". */
  subCapabilities: Record<string, { items: SubCapability[]; note: string }>;
}
