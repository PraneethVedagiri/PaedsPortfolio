// Made-up fixture data for tests. Never put real portfolio content here.
import type { Course, EvidenceEvent, Exam, Settings } from '../domain/types';

let n = 0;
const id = () => `fixture-${++n}`;
const stamp = '2026-01-01T00:00:00.000Z';

export function settings(over: Partial<Settings> = {}): Settings {
  return {
    id: 'settings',
    updatedAt: stamp,
    grade: 'ST2',
    gradeStartDate: '2026-08-05',
    ltftPercent: 100,
    ltftPeriods: [],
    oopPeriods: [],
    lastArcpDate: undefined,
    nextArcpDate: '2027-06-15',
    cctDate: undefined,
    missingWindowWeeks: 8,
    ...over,
  };
}

export function event(over: Partial<EvidenceEvent> & Pick<EvidenceEvent, 'type'>): EvidenceEvent {
  return {
    id: id(),
    updatedAt: stamp,
    kind: 'event',
    date: '2026-10-01',
    status: 'completed',
    capabilityCodes: [],
    significantConcerns: false,
    assessorIsConsultant: 'unknown',
    ...over,
  };
}

export function course(over: Partial<Course> & Pick<Course, 'course'>): Course {
  return { id: id(), updatedAt: stamp, kind: 'course', datePassed: '2026-03-01', ...over };
}

export function exam(over: Partial<Exam> & Pick<Exam, 'exam'>): Exam {
  return { id: id(), updatedAt: stamp, kind: 'exam', passed: true, date: '2026-03-01', ...over };
}
