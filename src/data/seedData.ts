import type { AcademicState } from '../types';

const LEGACY_SEED_SUBJECT_IDS = new Set([
  'sub-comp3211',
  'sub-stat2601',
  'sub-econ2123',
  'sub-desn2040',
]);

const LEGACY_SEED_TIMETABLE_IDS = new Set([
  'tt-1',
  'tt-2',
  'tt-3',
  'tt-4',
  'tt-5',
  'tt-6',
]);

const LEGACY_SEED_ASSIGNMENT_IDS = new Set([
  'asg-1',
  'asg-2',
  'asg-3',
  'asg-4',
  'asg-5',
  'asg-6',
]);

const LEGACY_SEED_EXAM_IDS = new Set([
  'ex-1',
  'ex-2',
  'ex-3',
  'ex-4',
  'ex-5',
  'ex-6',
  'ex-7',
]);

const LEGACY_SEED_ACTIVITY_IDS = new Set(['act-1', 'act-2', 'act-3']);

const LEGACY_SEED_INTERNSHIP_IDS = new Set([
  'int-1',
  'int-2',
  'int-3',
  'int-4',
  'int-5',
]);

export function buildInitialAcademicState(): AcademicState {
  return {
    semesterTitle: 'Semester 1 · Academic Workspace',
    studentName: 'My Study Desk',
    subjects: [],
    timetable: [],
    assignments: [],
    exams: [],
    activities: [],
    internships: [],
  };
}

/**
 * Removes built-in starter placeholder items from previously saved localStorage states
 * while preserving any items added by the user.
 */
export function stripLegacySeedPlaceholders(state: AcademicState): AcademicState {
  return {
    ...state,
    subjects: state.subjects.filter((s) => !LEGACY_SEED_SUBJECT_IDS.has(s.id)),
    timetable: state.timetable.filter(
      (t) =>
        !LEGACY_SEED_TIMETABLE_IDS.has(t.id) &&
        !(t.subjectId && LEGACY_SEED_SUBJECT_IDS.has(t.subjectId)),
    ),
    assignments: state.assignments.filter(
      (a) =>
        !LEGACY_SEED_ASSIGNMENT_IDS.has(a.id) &&
        !LEGACY_SEED_SUBJECT_IDS.has(a.subjectId),
    ),
    exams: state.exams.filter(
      (e) =>
        !LEGACY_SEED_EXAM_IDS.has(e.id) &&
        !LEGACY_SEED_SUBJECT_IDS.has(e.subjectId),
    ),
    activities: state.activities.filter((act) => !LEGACY_SEED_ACTIVITY_IDS.has(act.id)),
    internships: state.internships.filter(
      (intr) => !LEGACY_SEED_INTERNSHIP_IDS.has(intr.id),
    ),
  };
}
