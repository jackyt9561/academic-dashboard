import type {
  AcademicState,
  InternshipApplication,
  SemesterTerm,
} from '../types';
import { syncActiveSemesterMirrors, toISODateOffset } from '../utils/academicMath';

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

export function buildEmptySemesterTerm(
  id = 'sem-fall-2026',
  title = 'Fall 2026',
): SemesterTerm {
  return {
    id,
    title,
    subjects: [],
    timetable: [],
    assignments: [],
    exams: [],
    activities: [],
    isDemo: false,
  };
}

export function buildInitialAcademicState(): AcademicState {
  const initialTerm = buildEmptySemesterTerm('sem-fall-2026', 'Fall 2026');
  return syncActiveSemesterMirrors({
    studentName: 'My Study Desk',
    gpaScale: '4.0',
    activeSemesterId: initialTerm.id,
    semesters: [initialTerm],
    internships: [],
    semesterTitle: initialTerm.title,
    subjects: [],
    timetable: [],
    assignments: [],
    exams: [],
    activities: [],
  });
}

/**
 * Generates a realistic sample semester for one-click "Load Sample Semester" onboarding / portfolio mode,
 * including custom max points (e.g. 17/20, 45/50) and 4-credit vs 3-credit weighting.
 */
export function buildDemoSemesterTerm(
  id = 'sem-demo-term',
  title = 'Fall 2026 (Sample)',
): SemesterTerm {
  return {
    id,
    title,
    isDemo: true,
    subjects: [
      {
        id: 'demo-sub-comp3211',
        code: 'COMP 3211',
        name: 'Software Engineering & Distributed Systems',
        instructor: 'Prof. H. Lam',
        credits: 4,
        semester: title,
        colorTag: 'sage',
        targetGrade: 90,
        notes: '4-credit core course with custom-point lab sprints + final exam',
      },
      {
        id: 'demo-sub-stat2601',
        code: 'STAT 2601',
        name: 'Probability & Statistical Inference',
        instructor: 'Dr. E. Chan',
        credits: 3,
        semester: title,
        colorTag: 'amber',
        targetGrade: 85,
        notes: 'Problem sets due biweekly + midterm & final',
      },
      {
        id: 'demo-sub-econ2123',
        code: 'ECON 2123',
        name: 'Macroeconomics & Policy Analysis',
        instructor: 'Prof. M. Rivera',
        credits: 3,
        semester: title,
        colorTag: 'slate',
        targetGrade: 85,
        notes: 'Policy brief + quiz + comprehensive final',
      },
      {
        id: 'demo-sub-desn2040',
        code: 'DESN 2040',
        name: 'Human-Centered Interface Studio',
        instructor: 'Prof. S. Yip',
        credits: 2,
        semester: title,
        colorTag: 'terracotta',
        targetGrade: 93,
        notes: 'Studio critiques & interactive prototype showcase',
      },
    ],
    timetable: [
      {
        id: 'demo-tt-1',
        subjectId: 'demo-sub-comp3211',
        courseCode: 'COMP 3211',
        courseTitle: 'Software Engineering & Distributed Systems',
        sessionType: 'Lecture',
        day: 'Mon',
        startTime: '09:30',
        endTime: '11:20',
        room: 'CYM 105',
      },
      {
        id: 'demo-tt-2',
        subjectId: 'demo-sub-stat2601',
        courseCode: 'STAT 2601',
        courseTitle: 'Probability & Statistical Inference',
        sessionType: 'Lecture',
        day: 'Tue',
        startTime: '10:30',
        endTime: '12:20',
        room: 'LSK 101',
      },
      {
        id: 'demo-tt-3',
        subjectId: 'demo-sub-comp3211',
        courseCode: 'COMP 3211',
        courseTitle: 'Software Engineering & Distributed Systems',
        sessionType: 'Lab',
        day: 'Wed',
        startTime: '14:00',
        endTime: '15:50',
        room: 'HW 312',
      },
      {
        id: 'demo-tt-4',
        subjectId: 'demo-sub-econ2123',
        courseCode: 'ECON 2123',
        courseTitle: 'Macroeconomics & Policy Analysis',
        sessionType: 'Lecture',
        day: 'Thu',
        startTime: '11:00',
        endTime: '12:50',
        room: 'KKL 202',
      },
      {
        id: 'demo-tt-5',
        subjectId: 'demo-sub-stat2601',
        courseCode: 'STAT 2601',
        courseTitle: 'Probability & Statistical Inference',
        sessionType: 'Tutorial',
        day: 'Thu',
        startTime: '15:30',
        endTime: '16:20',
        room: 'MB 217',
      },
      {
        id: 'demo-tt-6',
        subjectId: 'demo-sub-desn2040',
        courseCode: 'DESN 2040',
        courseTitle: 'Human-Centered Interface Studio',
        sessionType: 'Seminar',
        day: 'Fri',
        startTime: '13:30',
        endTime: '16:20',
        room: 'InnoWing S2',
      },
    ],
    assignments: [
      {
        id: 'demo-asg-1',
        subjectId: 'demo-sub-comp3211',
        title: 'Sprint 1 Architecture & Service Spec',
        workType: 'Group',
        postDate: toISODateOffset(-18),
        pushDate: toISODateOffset(-4),
        dueTime: '23:59',
        urgency: 'Medium',
        status: 'Submitted',
        scoreWeight: 20,
        earnedScore: 46,
        maxScore: 50, // Custom max points (46/50 = 92%)
      },
      {
        id: 'demo-asg-2',
        subjectId: 'demo-sub-comp3211',
        title: 'Sprint 2 Distributed Raft Prototype',
        workType: 'Group',
        postDate: toISODateOffset(-6),
        pushDate: toISODateOffset(3),
        dueTime: '23:59',
        urgency: 'High',
        status: 'In Progress',
        scoreWeight: 25,
        earnedScore: null,
        maxScore: 50,
      },
      {
        id: 'demo-asg-3',
        subjectId: 'demo-sub-stat2601',
        title: 'Problem Set 1: Bayesian & MLE Estimators',
        workType: 'Individual',
        postDate: toISODateOffset(-15),
        pushDate: toISODateOffset(-2),
        dueTime: '18:00',
        urgency: 'Low',
        status: 'Submitted',
        scoreWeight: 25,
        earnedScore: 85,
        maxScore: 100, // 85/100 @ 25% = exact 85.0%
      },
      {
        id: 'demo-asg-4',
        subjectId: 'demo-sub-stat2601',
        title: 'Problem Set 2: Hypothesis Testing in R',
        workType: 'Individual',
        postDate: toISODateOffset(-3),
        pushDate: toISODateOffset(6),
        dueTime: '18:00',
        urgency: 'Medium',
        status: 'In Progress',
        scoreWeight: 15,
        earnedScore: null,
        maxScore: 30,
      },
      {
        id: 'demo-asg-5',
        subjectId: 'demo-sub-econ2123',
        title: 'Monetary Policy Rate Cycle Memo',
        workType: 'Individual',
        postDate: toISODateOffset(-5),
        pushDate: toISODateOffset(8),
        dueTime: '23:59',
        urgency: 'Medium',
        status: 'Not Started',
        scoreWeight: 30,
        earnedScore: null,
        maxScore: 100,
      },
      {
        id: 'demo-asg-6',
        subjectId: 'demo-sub-desn2040',
        title: 'Interactive Usability Testing Report',
        workType: 'Group',
        postDate: toISODateOffset(-10),
        pushDate: toISODateOffset(2),
        dueTime: '17:00',
        urgency: 'High',
        status: 'Submitted',
        scoreWeight: 40,
        earnedScore: 38,
        maxScore: 40, // 38/40 = 95%
      },
    ],
    exams: [
      {
        id: 'demo-ex-1',
        subjectId: 'demo-sub-comp3211',
        title: 'Midterm Systems Quiz',
        examType: 'Quiz',
        date: toISODateOffset(-8),
        startTime: '10:00',
        durationMins: 60,
        venue: 'CYM 105',
        status: 'Completed',
        scoreWeight: 15,
        earnedScore: 18,
        maxScore: 20, // Custom max points (18/20 = 90%)
      },
      {
        id: 'demo-ex-2',
        subjectId: 'demo-sub-comp3211',
        title: 'Final Comprehensive Examination',
        examType: 'Final Exam',
        date: toISODateOffset(21),
        startTime: '09:30',
        durationMins: 150,
        venue: 'Grand Hall B',
        status: 'Upcoming',
        scoreWeight: 40,
        earnedScore: null,
        maxScore: 100,
      },
      {
        id: 'demo-ex-3',
        subjectId: 'demo-sub-stat2601',
        title: 'Midterm Statistical Theory Test',
        examType: 'Midterm',
        date: toISODateOffset(5),
        startTime: '14:30',
        durationMins: 120,
        venue: 'LSK 101',
        status: 'Studying',
        scoreWeight: 25,
        earnedScore: null,
        maxScore: 50,
      },
      {
        id: 'demo-ex-4',
        subjectId: 'demo-sub-stat2601',
        title: 'Final Examination',
        examType: 'Final Exam',
        date: toISODateOffset(25),
        startTime: '13:30',
        durationMins: 180,
        venue: 'Main Sports Hall',
        status: 'Upcoming',
        scoreWeight: 35,
        earnedScore: null,
        maxScore: 100,
      },
      {
        id: 'demo-ex-5',
        subjectId: 'demo-sub-econ2123',
        title: 'Macroeconomic Data Quiz 1',
        examType: 'Quiz',
        date: toISODateOffset(-7),
        startTime: '11:00',
        durationMins: 45,
        venue: 'KKL 202',
        status: 'Completed',
        scoreWeight: 20,
        earnedScore: 17,
        maxScore: 20, // 17/20 = 85%
      },
      {
        id: 'demo-ex-6',
        subjectId: 'demo-sub-econ2123',
        title: 'Final Policy & Theory Exam',
        examType: 'Final Exam',
        date: toISODateOffset(28),
        startTime: '09:30',
        durationMins: 120,
        venue: 'Grand Hall A',
        status: 'Upcoming',
        scoreWeight: 50,
        earnedScore: null,
        maxScore: 100,
      },
      {
        id: 'demo-ex-7',
        subjectId: 'demo-sub-desn2040',
        title: 'Final Studio Jury Showcase',
        examType: 'Final Exam',
        date: toISODateOffset(18),
        startTime: '14:00',
        durationMins: 180,
        venue: 'InnoWing Exhibition Bay',
        status: 'Upcoming',
        scoreWeight: 60,
        earnedScore: null,
        maxScore: 100,
      },
    ],
    activities: [
      {
        id: 'demo-act-1',
        title: 'Student FinTech Hackathon Kickoff',
        category: 'Club / Society',
        date: toISODateOffset(4),
        time: '18:30',
        location: 'Student Commons 3F',
        completed: false,
      },
      {
        id: 'demo-act-2',
        title: 'Academic Credit Audit & Minor Declaration',
        category: 'Academic Milestone',
        date: toISODateOffset(9),
        time: '17:00',
        location: 'Registry Portal',
        completed: false,
      },
    ],
  };
}

export function buildDemoInternships(): InternshipApplication[] {
  return [
    {
      id: 'demo-int-1',
      company: 'Stripe',
      role: 'Software Engineering Intern',
      location: 'Singapore / Hybrid',
      stage: 'Interview',
      deadline: toISODateOffset(5),
      appliedDate: toISODateOffset(-14),
      link: 'https://stripe.com/jobs/university',
      notes: 'Technical pair-programming round next week',
    },
    {
      id: 'demo-int-2',
      company: 'Cathay Digital',
      role: 'Data & Product Analytics Intern',
      location: 'Hong Kong',
      stage: 'OA',
      deadline: toISODateOffset(4),
      appliedDate: toISODateOffset(-6),
      link: 'https://careers.cathaypacific.com',
      notes: 'Python + SQL online assessment due within 5 days',
    },
    {
      id: 'demo-int-3',
      company: 'Figma',
      role: 'Frontend Systems Intern',
      location: 'Remote',
      stage: 'Applied',
      deadline: toISODateOffset(12),
      appliedDate: toISODateOffset(-3),
      link: 'https://www.figma.com/careers',
      notes: 'Submitted portfolio and GitHub repository',
    },
  ];
}

/**
 * Removes built-in v1 starter placeholder items from previously saved localStorage states
 * while preserving any items added by the user.
 */
export function stripLegacySeedPlaceholders(state: AcademicState): AcademicState {
  const cleanTerm = (term: SemesterTerm): SemesterTerm => ({
    ...term,
    subjects: term.subjects.filter((s) => !LEGACY_SEED_SUBJECT_IDS.has(s.id)),
    timetable: term.timetable.filter(
      (t) =>
        !LEGACY_SEED_TIMETABLE_IDS.has(t.id) &&
        !(t.subjectId && LEGACY_SEED_SUBJECT_IDS.has(t.subjectId)),
    ),
    assignments: term.assignments.filter(
      (a) =>
        !LEGACY_SEED_ASSIGNMENT_IDS.has(a.id) &&
        !LEGACY_SEED_SUBJECT_IDS.has(a.subjectId),
    ),
    exams: term.exams.filter(
      (e) =>
        !LEGACY_SEED_EXAM_IDS.has(e.id) &&
        !LEGACY_SEED_SUBJECT_IDS.has(e.subjectId),
    ),
    activities: term.activities.filter((act) => !LEGACY_SEED_ACTIVITY_IDS.has(act.id)),
  });

  const cleanedSemesters = state.semesters.map(cleanTerm);
  return syncActiveSemesterMirrors({
    ...state,
    semesters: cleanedSemesters,
    internships: state.internships.filter(
      (intr) => !LEGACY_SEED_INTERNSHIP_IDS.has(intr.id),
    ),
  });
}
