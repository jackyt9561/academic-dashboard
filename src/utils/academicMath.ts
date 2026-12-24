import type { AcademicState, AssignmentItem, ExamItem, Subject } from '../types';

export interface SubjectGradeSummary {
  totalAllocatedWeight: number; // Sum of assignment + exam weights (%)
  gradedWeight: number; // Sum of weights where earnedScore !== null
  weightedEarnedPoints: number; // Percentage points earned out of 100
  currentAveragePercent: number | null; // Normalized current grade % on graded items
  weightStatus: 'exact' | 'under' | 'over';
  itemCount: number;
}

export function computeSubjectGradeSummary(
  subject: Subject,
  assignments: AssignmentItem[],
  exams: ExamItem[],
): SubjectGradeSummary {
  const subAssignments = assignments.filter((a) => a.subjectId === subject.id);
  const subExams = exams.filter((e) => e.subjectId === subject.id);

  let totalAllocatedWeight = 0;
  let gradedWeight = 0;
  let weightedEarnedPoints = 0;

  for (const item of [...subAssignments, ...subExams]) {
    const w = Number.isFinite(item.scoreWeight) ? Math.max(0, item.scoreWeight) : 0;
    totalAllocatedWeight += w;
    if (item.earnedScore !== null && item.earnedScore !== undefined && item.maxScore > 0) {
      gradedWeight += w;
      const ratio = Math.min(1.5, Math.max(0, item.earnedScore / item.maxScore));
      weightedEarnedPoints += ratio * w;
    }
  }

  totalAllocatedWeight = Math.round(totalAllocatedWeight * 10) / 10;
  gradedWeight = Math.round(gradedWeight * 10) / 10;
  weightedEarnedPoints = Math.round(weightedEarnedPoints * 10) / 10;

  const currentAveragePercent =
    gradedWeight > 0 ? Math.round((weightedEarnedPoints / gradedWeight) * 1000) / 10 : null;

  let weightStatus: 'exact' | 'under' | 'over' = 'under';
  if (Math.abs(totalAllocatedWeight - 100) < 0.05) {
    weightStatus = 'exact';
  } else if (totalAllocatedWeight > 100) {
    weightStatus = 'over';
  }

  return {
    totalAllocatedWeight,
    gradedWeight,
    weightedEarnedPoints,
    currentAveragePercent,
    weightStatus,
    itemCount: subAssignments.length + subExams.length,
  };
}

export interface TimeRemainingInfo {
  label: string;
  tone: 'overdue' | 'urgent' | 'soon' | 'calm' | 'done';
  diffMs: number;
}

export function computeTimeRemaining(
  dueDateStr: string,
  dueTimeStr = '23:59',
  isCompleted = false,
  now = new Date(),
): TimeRemainingInfo {
  if (isCompleted) {
    return { label: 'Submitted', tone: 'done', diffMs: Infinity };
  }
  if (!dueDateStr) {
    return { label: 'No date', tone: 'calm', diffMs: Infinity };
  }

  const [year, month, day] = dueDateStr.split('-').map(Number);
  const [hours, mins] = (dueTimeStr || '23:59').split(':').map(Number);
  const target = new Date(year, (month || 1) - 1, day || 1, hours || 23, mins || 59, 59);
  const diffMs = target.getTime() - now.getTime();

  const absHours = Math.floor(Math.abs(diffMs) / (1000 * 60 * 60));
  const absDays = Math.floor(absHours / 24);
  const remHours = absHours % 24;
  const absMins = Math.max(1, Math.floor(Math.abs(diffMs) / (1000 * 60)));

  if (diffMs < 0) {
    const overdueLabel =
      absDays >= 1 ? `${absDays}d ${remHours}h overdue` : `${absHours || 1}h overdue`;
    return { label: overdueLabel, tone: 'overdue', diffMs };
  }

  if (absHours < 1) {
    return { label: `${absMins}m left`, tone: 'urgent', diffMs };
  }
  if (absHours < 24) {
    return { label: `${absHours}h left`, tone: 'urgent', diffMs };
  }
  if (absDays <= 3) {
    return { label: `${absDays}d ${remHours}h left`, tone: 'urgent', diffMs };
  }
  if (absDays <= 7) {
    return { label: `${absDays}d ${remHours}h left`, tone: 'soon', diffMs };
  }
  return { label: `${absDays}d left`, tone: 'calm', diffMs };
}

export function formatShortDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function toISODateOffset(daysFromToday: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysFromToday);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function validateImportedState(raw: unknown): raw is AcademicState {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    Array.isArray(obj.subjects) &&
    Array.isArray(obj.timetable) &&
    Array.isArray(obj.assignments) &&
    Array.isArray(obj.exams) &&
    Array.isArray(obj.activities) &&
    Array.isArray(obj.internships)
  );
}
