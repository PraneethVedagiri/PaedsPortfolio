import type { Grade } from '../domain/types';
import { CORE_SYLLABUS_2023_V2 } from './syllabus-core-2023-v2';
import { CORE_ILLUSTRATION_KCS, SPECIALTY_ILLUSTRATION_KCS } from './syllabus-illustration-map';
import { CORE_ILLUSTRATIONS, SPECIALTY_ILLUSTRATIONS } from './syllabus-illustrations';
import { GENERIC_SPECIALTY_SYLLABUS_V3 } from './syllabus-specialty-generic-v3';
import type { GradeTarget, Requirement, Rulebook, Source } from './types';

// RCPCH Progress+ rulebook for training year 2026/27.
//
// Every rule points to the RCPCH page it came from. The per-grade numbers were checked
// against the tables in the RCPCH Progress+ Assessment Strategy, version 2 (approved
// from 1 August 2023), pages 6 (core) and 7 (specialty), read from the rendered pages
// so merged cells are seen correctly. The 2027/28 changes (OACS, Professional
// Conversations, PEAC) are not in that document and are not in this rulebook.
//
// To update the rules, change this file only; the app's logic does not need to change.

export const SOURCES = {
  assessmentGuide: {
    title: 'RCPCH Assessment guide (last updated 19 August 2026)',
    url: 'https://www.rcpch.ac.uk/resources/assessment-guide',
  },
  assessmentStrategy: {
    title: 'RCPCH Progress+ Assessment Strategy, version 2 (approved from 1 August 2023)',
    url: 'https://www.rcpch.ac.uk/resources/rcpch-progress-curriculum-syllabi',
  },
  assessmentTable: {
    title: 'Core and Specialty Progress+ Assessment table (2023)',
    url: 'https://www.rcpch.ac.uk/sites/default/files/2023-12/Progress%2B%20Assessment%20table.pdf',
  },
  judgingOutcomes: {
    title: 'Judging learning outcomes at ARCP v2.1.0 (RCPCH 2023)',
    url: 'https://www.rcpch.ac.uk/sites/default/files/2023-11/judging_learning_outcomes_at_arcp_v2_1_0.pdf',
  },
  progression: {
    title: 'Paediatric training and capability-based progression (updated February 2026)',
    url: 'https://www.rcpch.ac.uk/resources/paediatric-training-capability-based-progression',
  },
  faqs: {
    title: 'Progress+ FAQs (updated 2 June 2026)',
    url: 'https://www.rcpch.ac.uk/resources/progressplus-faqs',
  },
  coreSyllabus: {
    title: 'Core Syllabus for Paediatric Training 2023 V2',
    url: 'https://www.rcpch.ac.uk/sites/default/files/2024-11/Core%20Syllabus%20for%20Paediatric%20Training%202023%20V2.pdf',
  },
  specialtySyllabus: {
    title: 'Generic syllabus for specialty training v3 (February 2026)',
    url: 'https://www.rcpch.ac.uk/sites/default/files/2026-02/ProgressPlus-generic-syllabus-specialty-level-training-v3.pdf',
  },
  curriculum: {
    title: 'RCPCH Progress+ curriculum (2023)',
    url: 'https://www.rcpch.ac.uk/resources/rcpch-progress-curriculum-syllabi',
  },
  assessmentReview: {
    title: 'Assessment review: information and updates',
    url: 'https://www.rcpch.ac.uk/resources/assessment-review-information-updates',
  },
} satisfies Record<string, Source>;

/** The Assessment Strategy, at a printed page. Its tables are on pages 6 (core) and 7 (specialty). */
const strategy = (page: string): Source => ({ ...SOURCES.assessmentStrategy, page });

type Core = { ST1: GradeTarget; ST2: GradeTarget; ST3: GradeTarget; ST4: GradeTarget };

/** Same target for ST5, ST6 and ST7. */
function grades(core: Core, specialty: GradeTarget): Record<Grade, GradeTarget> {
  return { ...core, ST5: specialty, ST6: specialty, ST7: specialty };
}

function all(target: GradeTarget): Record<Grade, GradeTarget> {
  return grades({ ST1: target, ST2: target, ST3: target, ST4: target }, target);
}

const noMin: GradeTarget = { kind: 'noMinimum' };
const optional: GradeTarget = { kind: 'optional' };
const one: GradeTarget = { kind: 'count', count: 1 };
const beforeTier2: GradeTarget = {
  kind: 'milestone',
  dueGrade: 'ST3',
  dueLabel: 'needed before tier 2 (ST3 progression point)',
};
const pair = (a: Grade, b: Grade): [GradeTarget, GradeTarget] => [
  { kind: 'pair', count: 1, grades: [a, b], position: 'first' },
  { kind: 'pair', count: 1, grades: [a, b], position: 'second' },
];
const [hat12a, hat12b] = pair('ST1', 'ST2');
const [pair34a, pair34b] = pair('ST3', 'ST4');

const specialtyDops: GradeTarget = {
  kind: 'confirmByHand',
  note: 'Specialty level: 1 per compulsory procedure in your sub-specialty syllabus. Not checked yet.',
};

function mandatoryDops(
  id: string,
  label: string,
  procedure: Requirement['check'] & { kind: 'mandatoryDops' },
): Requirement {
  return {
    id,
    label,
    group: 'Procedures (DOPS)',
    check: procedure,
    perGrade: grades({ ST1: beforeTier2, ST2: beforeTier2, ST3: beforeTier2, ST4: beforeTier2 }, specialtyDops),
    confidence: 'Confirmed',
    source: strategy('6'),
  };
}

const requirements: Requirement[] = [
  // --- Assessments -------------------------------------------------------------
  {
    id: 'mini-cex',
    label: 'Mini-CEX',
    group: 'Assessments',
    check: { kind: 'eventCount', eventType: 'MINI_CEX' },
    // Strategy p.8, note 6: at least one of each SLE type assessed by a senior supervisory
    // clinician (a consultant or senior SAS / specialty doctor).
    perGrade: all({ kind: 'noMinimum', note: 'At least 1 should be assessed by a consultant or senior SAS doctor.' }),
    confidence: 'Confirmed',
    source: strategy('6'),
  },
  {
    id: 'cbd',
    label: 'CbD',
    group: 'Assessments',
    check: { kind: 'eventCount', eventType: 'CBD' },
    perGrade: all(noMin),
    confidence: 'Confirmed',
    source: strategy('6'),
  },
  {
    id: 'acat',
    label: 'ACAT',
    group: 'Assessments',
    check: { kind: 'eventCount', eventType: 'ACAT' },
    perGrade: all(optional),
    confidence: 'Confirmed',
    source: strategy('6'),
  },
  {
    id: 'ecat',
    label: 'ECAT',
    group: 'Assessments',
    check: { kind: 'eventCount', eventType: 'ECAT' },
    perGrade: grades(
      {
        ST1: { kind: 'optional', note: 'Suggested: 1 acute take and 1 neonatal admission before tier 2.' },
        ST2: { kind: 'optional', note: 'Suggested: 1 acute take and 1 neonatal admission before tier 2.' },
        ST3: { kind: 'optional', note: 'Suggested: 1 acute take and 1 neonatal admission before tier 2.' },
        ST4: optional,
      },
      optional,
    ),
    confidence: 'Confirmed',
    source: strategy('6'),
  },
  {
    id: 'safeguarding-cbd',
    label: 'Safeguarding CbD',
    group: 'Assessments',
    check: { kind: 'eventCount', eventType: 'SAFEGUARDING_CBD' },
    perGrade: all(one),
    confidence: 'Confirmed',
    source: strategy('6'),
  },
  {
    id: 'msf',
    label: 'ePaed MSF (closed, at least 7 responses)',
    group: 'Assessments',
    check: { kind: 'msf', minResponses: 7 },
    perGrade: all(one),
    confidence: 'Confirmed',
    source: strategy('6'),
  },
  {
    id: 'hat',
    label: 'HAT',
    group: 'Assessments',
    check: { kind: 'eventCount', eventType: 'HAT' },
    // Strategy p.6: one cell spans ST1 and ST2 ("1"), another spans ST3 and ST4 ("1").
    perGrade: grades({ ST1: hat12a, ST2: hat12b, ST3: pair34a, ST4: pair34b }, optional),
    confidence: 'Confirmed',
    source: strategy('6'),
  },
  {
    id: 'leader',
    label: 'LEADER',
    group: 'Assessments',
    check: { kind: 'eventCount', eventType: 'LEADER' },
    // Strategy p.6 and p.7: optional across ST1 and ST2, 1 across ST3 and ST4, then 1 in each of ST5 to ST7.
    perGrade: grades({ ST1: optional, ST2: optional, ST3: pair34a, ST4: pair34b }, one),
    confidence: 'Confirmed',
    source: strategy('6'),
  },
  {
    id: 'doc',
    label: 'DOC (at least 1 by a consultant or senior SAS doctor)',
    group: 'Assessments',
    check: { kind: 'eventCount', eventType: 'DOC', consultantRule: true },
    perGrade: grades({ ST1: optional, ST2: optional, ST3: optional, ST4: { kind: 'count', count: 2 } }, optional),
    // Strategy p.6: optional across ST1 to ST3, 2 at ST4. The "5 during core" figure in older
    // ARCP guidance is not in the 2023 Strategy, so 2 at ST4 is used.
    confidence: 'Confirmed',
    source: strategy('6'),
  },

  // --- Procedures ---------------------------------------------------------------
  mandatoryDops('dops-cannula', 'DOPS: peripheral venous cannula', {
    kind: 'mandatoryDops',
    procedure: 'PERIPHERAL_CANNULA',
    simulationAllowed: false,
  }),
  mandatoryDops('dops-lp', 'DOPS: lumbar puncture', {
    kind: 'mandatoryDops',
    procedure: 'LUMBAR_PUNCTURE',
    simulationAllowed: false,
  }),
  mandatoryDops('dops-uvc', 'DOPS: neonatal umbilical venous catheterisation', {
    kind: 'mandatoryDops',
    procedure: 'NEONATAL_UVC',
    simulationAllowed: false,
  }),
  mandatoryDops('dops-io', 'DOPS: intraosseous needle (or current APLS / EPALS)', {
    kind: 'mandatoryDops',
    procedure: 'INTRAOSSEOUS',
    simulationAllowed: true,
    alsoMetByCourses: ['APLS', 'EPALS'],
  }),

  // --- Courses and exams --------------------------------------------------------
  {
    id: 'course-nls',
    label: 'NLS (current at ARCP)',
    group: 'Courses and exams',
    check: { kind: 'course', anyOf: ['NLS'] },
    perGrade: grades(
      { ST1: beforeTier2, ST2: beforeTier2, ST3: beforeTier2, ST4: beforeTier2 },
      { kind: 'confirmByHand', note: 'Specialty level: an accredited specialty resuscitation course by ST5.' },
    ),
    confidence: 'Confirmed',
    uncertainNote: 'Course expiry periods are not confirmed; enter the expiry date from your certificate.',
    source: strategy('6'),
  },
  {
    id: 'course-apls',
    label: 'APLS or EPALS (current at ARCP)',
    group: 'Courses and exams',
    check: { kind: 'course', anyOf: ['APLS', 'EPALS'] },
    perGrade: grades(
      { ST1: beforeTier2, ST2: beforeTier2, ST3: beforeTier2, ST4: beforeTier2 },
      { kind: 'confirmByHand', note: 'Specialty level: an accredited specialty resuscitation course by ST5.' },
    ),
    confidence: 'Confirmed',
    uncertainNote: 'Course expiry periods are not confirmed; enter the expiry date from your certificate.',
    source: strategy('6'),
  },
  {
    id: 'course-safeguarding',
    label: 'Safeguarding training (Level 3)',
    group: 'Courses and exams',
    check: { kind: 'course', anyOf: ['SAFEGUARDING_L3'] },
    perGrade: grades(
      { ST1: beforeTier2, ST2: beforeTier2, ST3: beforeTier2, ST4: beforeTier2 },
      optional,
    ),
    confidence: 'Confirmed',
    uncertainNote: 'The Assessment Strategy (p.6 and p.7) lists safeguarding evidence at ST4 to ST7; the progression guidance puts it before tier 2. Shown as needed from ST3 onwards.',
    source: SOURCES.progression,
  },
  {
    id: 'exam-theory',
    label: 'MRCPCH theory papers (all 3)',
    group: 'Courses and exams',
    check: { kind: 'exams', allOf: ['FOP', 'TAS', 'AKP'] },
    perGrade: grades(
      {
        ST1: { kind: 'optional' },
        ST2: { kind: 'optional', note: '1 to 2 papers desirable at ST2.' },
        ST3: { kind: 'milestone', dueGrade: 'ST3', dueLabel: 'all 3 essential at ST3' },
        ST4: { kind: 'milestone', dueGrade: 'ST3', dueLabel: 'all 3 essential at ST3' },
      },
      { kind: 'milestone', dueGrade: 'ST3', dueLabel: 'all 3 essential at ST3' },
    ),
    // Strategy p.6: "1-2 written exams (desirable)" at ST2, "All 3 written exams (essential)" at ST3.
    confidence: 'Confirmed',
    source: strategy('6'),
  },
  {
    id: 'exam-clinical',
    label: 'MRCPCH Clinical',
    group: 'Courses and exams',
    check: { kind: 'exams', allOf: ['CLINICAL'] },
    perGrade: grades(
      {
        ST1: optional,
        ST2: optional,
        ST3: optional,
        ST4: { kind: 'milestone', dueGrade: 'ST4', dueLabel: 'essential before ST5' },
      },
      { kind: 'milestone', dueGrade: 'ST4', dueLabel: 'essential before ST5' },
    ),
    // Strategy p.6 ("Essential" at ST4) and p.10 (Membership before progressing beyond core).
    confidence: 'Confirmed',
    source: strategy('6'),
  },

  // --- Supervisor reports -------------------------------------------------------
  {
    id: 'estr',
    label: 'Educational Supervisor Trainer Report',
    group: 'Supervisor reports',
    check: { kind: 'eventCount', eventType: 'ESTR' },
    perGrade: all(one),
    confidence: 'Confirmed',
    source: strategy('6'),
  },
  {
    id: 'tier2-report',
    label: 'Trainer report: readiness for tier 2',
    group: 'Supervisor reports',
    check: { kind: 'eventEver', eventType: 'TIER2_REPORT' },
    perGrade: grades(
      { ST1: beforeTier2, ST2: beforeTier2, ST3: beforeTier2, ST4: beforeTier2 },
      { kind: 'notApplicable' },
    ),
    confidence: 'Confirmed',
    source: strategy('6'),
  },
  {
    id: 'start',
    label: 'START',
    group: 'Assessments',
    check: { kind: 'eventEver', eventType: 'START' },
    perGrade: grades(
      { ST1: { kind: 'notApplicable' }, ST2: { kind: 'notApplicable' }, ST3: { kind: 'notApplicable' }, ST4: { kind: 'notApplicable' } },
      { kind: 'notApplicable' },
    ),
    // ST6 to ST7 only if CCT is on or before 31 March 2028; applied in the gap check.
    confidence: 'Confirmed',
    source: SOURCES.assessmentGuide, // CCT cut-off is from the Assessment guide; Strategy p.7 places START at ST6,
  },
];

export const RULEBOOK_2026_27: Rulebook = {
  id: '2026-27',
  trainingYear: '2026/27',
  // Assumption: the training year runs August to July. ARCPs dated in this range use this rulebook.
  validFrom: '2026-08-01',
  validTo: '2027-07-31',
  status: 'Confirmed',
  summary:
    'RCPCH Progress+ requirements, checked against the Assessment Strategy v2 tables (pages 6 and 7). Rules that are still unclear are marked Uncertain one by one.',
  sources: Object.values(SOURCES),
  requirements,
  domains: CORE_SYLLABUS_2023_V2.map((d) => ({
    ...d,
    illustrations: CORE_ILLUSTRATIONS[d.number] ?? [],
    illustrationKcs: CORE_ILLUSTRATION_KCS[d.number],
  })),
  domainsSource: SOURCES.coreSyllabus,
  specialtyDomains: GENERIC_SPECIALTY_SYLLABUS_V3.map((d) => ({
    ...d,
    illustrations: SPECIALTY_ILLUSTRATIONS[d.number] ?? [],
    illustrationKcs: SPECIALTY_ILLUSTRATION_KCS[d.number],
  })),
  specialtySource: SOURCES.specialtySyllabus,
  subCapabilities: {
    'DO3 CLO3 KC3': {
      // The syllabus lists the four mandatory procedures under one capability. Kaizen prints
      // lumbar puncture as KC3.3; the other numbers assume Kaizen follows the syllabus order.
      items: [
        { sub: 1, label: 'Peripheral venous cannula' },
        { sub: 2, label: 'Neonatal umbilical venous catheterisation (UVC)' },
        { sub: 3, label: 'Lumbar puncture' },
        { sub: 4, label: 'Intraosseous needle insertion' },
      ],
      note: 'KC3.3 is lumbar puncture in Kaizen. KC3.1, 3.2 and 3.4 are assumed to follow the syllabus order (Uncertain).',
    },
  },
};

/** START applies at ST6 to ST7 only when CCT is on or before this date. */
export const START_CCT_CUTOFF = '2028-03-31';
