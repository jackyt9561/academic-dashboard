export type NavTab =
  | 'overview'
  | 'timetable'
  | 'subjects'
  | 'assignments'
  | 'exams'
  | 'calendar'
  | 'internships';

export type DayOfWeek = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export type UrgencyLevel = 'Low' | 'Medium' | 'High';

export type AssignmentWorkType = 'Individual' | 'Group';

export type AssignmentStatus = 'Not Started' | 'In Progress' | 'Review' | 'Submitted';

export type ExamType = 'Quiz' | 'Test' | 'Midterm' | 'Final Exam';

export type ExamStatus = 'Upcoming' | 'Studying' | 'Completed';

export type ActivityCategory =
  | 'Club / Society'
  | 'Workshop'
  | 'Academic Milestone'
  | 'Career Event'
  | 'Personal';

export type InternshipStage = 'Saved' | 'Applied' | 'OA' | 'Interview' | 'Offer' | 'Archived';

export type GpaScale = '4.0' | '4.3';

export interface Subject {
  id: string;
  code: string;
  name: string;
  instructor: string;
  credits: number;
  semester: string;
  colorTag: 'sage' | 'amber' | 'slate' | 'terracotta' | 'teal' | 'ochre';
  targetGrade?: number; // target percentage e.g. 85
  notes?: string;
}

export interface TimetableSlot {
  id: string;
  subjectId?: string;
  courseCode: string;
  courseTitle: string;
  sessionType: 'Lecture' | 'Tutorial' | 'Lab' | 'Seminar';
  day: DayOfWeek;
  startTime: string; // "09:30"
  endTime: string;   // "11:20"
  room: string;
  instructor?: string;
  notes?: string;
  localUpdatedAt?: string;
  googleCalendarEventId?: string;
  googleCalendarHtmlLink?: string;
  googleCalendarAnchorDate?: string; // YYYY-MM-DD
  googleCalendarRecurrenceWeeks?: number;
  googleCalendarLastSyncedAt?: string;
  googleCalendarRemoteUpdated?: string;
  googleCalendarSyncHash?: string;
}

export interface AssignmentItem {
  id: string;
  subjectId: string;
  title: string;
  workType: AssignmentWorkType; // Individual | Group
  postDate: string; // YYYY-MM-DD
  pushDate: string; // YYYY-MM-DD (Official Due Date)
  dueTime?: string; // HH:mm optional, default 23:59
  urgency: UrgencyLevel;
  status: AssignmentStatus;
  scoreWeight: number; // % of subject grade (0 - 100)
  earnedScore: number | null; // out of maxScore
  maxScore: number; // supports custom max points e.g. 20, 50, 100
  notes?: string;
  googleCalendarEventId?: string;
  googleCalendarHtmlLink?: string;
  googleCalendarSyncedAt?: string;
  googleCalendarSyncHash?: string;
}

export interface ExamItem {
  id: string;
  subjectId: string;
  title: string;
  examType: ExamType;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMins?: number;
  venue: string;
  status: ExamStatus;
  scoreWeight: number; // % of subject grade (0 - 100)
  earnedScore: number | null;
  maxScore: number; // supports custom max points e.g. 20, 50, 100
  notes?: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  category: ActivityCategory;
  date: string; // YYYY-MM-DD
  time?: string;
  location?: string;
  completed: boolean;
  notes?: string;
}

export interface InternshipApplication {
  id: string;
  company: string;
  role: string;
  location: string;
  stage: InternshipStage;
  deadline: string; // YYYY-MM-DD
  appliedDate?: string; // YYYY-MM-DD
  link?: string;
  compensation?: string;
  notes?: string;
}

export interface SemesterTerm {
  id: string;
  title: string;
  subjects: Subject[];
  timetable: TimetableSlot[];
  assignments: AssignmentItem[];
  exams: ExamItem[];
  activities: ActivityItem[];
  isDemo?: boolean;
}

export interface AcademicState {
  studentName: string;
  gpaScale: GpaScale;
  activeSemesterId: string;
  semesters: SemesterTerm[];
  internships: InternshipApplication[];
  // Active-semester convenience mirrors (kept synced for JSON export compatibility):
  semesterTitle: string;
  subjects: Subject[];
  timetable: TimetableSlot[];
  assignments: AssignmentItem[];
  exams: ExamItem[];
  activities: ActivityItem[];
}
