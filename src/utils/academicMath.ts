import type {
  AcademicState,
  AssignmentItem,
  ExamItem,
  GpaScale,
  SemesterTerm,
  Subject,
  TimetableSlot,
} from '../types';
import {
  formatDayOfWeek,
  formatSessionType,
  type Language,
} from '../i18n/translations';

export interface GpaCutoffEntry {
  letter: string;
  minPercent: number;
  points: number;
}

export const GPA_CUTOFFS_4_0: readonly GpaCutoffEntry[] = [
  { letter: 'A', minPercent: 93, points: 4.0 },
  { letter: 'A-', minPercent: 90, points: 3.7 },
  { letter: 'B+', minPercent: 87, points: 3.3 },
  { letter: 'B', minPercent: 83, points: 3.0 },
  { letter: 'B-', minPercent: 80, points: 2.7 },
  { letter: 'C+', minPercent: 77, points: 2.3 },
  { letter: 'C', minPercent: 73, points: 2.0 },
  { letter: 'C-', minPercent: 70, points: 1.7 },
  { letter: 'D', minPercent: 60, points: 1.0 },
  { letter: 'F', minPercent: 0, points: 0.0 },
];

export const GPA_CUTOFFS_4_3: readonly GpaCutoffEntry[] = [
  { letter: 'A+', minPercent: 93, points: 4.3 },
  { letter: 'A', minPercent: 85, points: 4.0 },
  { letter: 'A-', minPercent: 80, points: 3.7 },
  { letter: 'B+', minPercent: 77, points: 3.3 },
  { letter: 'B', minPercent: 73, points: 3.0 },
  { letter: 'B-', minPercent: 70, points: 2.7 },
  { letter: 'C+', minPercent: 67, points: 2.3 },
  { letter: 'C', minPercent: 63, points: 2.0 },
  { letter: 'C-', minPercent: 60, points: 1.7 },
  { letter: 'D', minPercent: 50, points: 1.0 },
  { letter: 'F', minPercent: 0, points: 0.0 },
];

export function getGpaCutoffs(scale: GpaScale): readonly GpaCutoffEntry[] {
  return scale === '4.3' ? GPA_CUTOFFS_4_3 : GPA_CUTOFFS_4_0;
}

export function percentToLetterAndGpa(
  percent: number,
  scale: GpaScale,
): GpaCutoffEntry {
  const table = getGpaCutoffs(scale);
  for (const row of table) {
    if (percent + 1e-9 >= row.minPercent) {
      return row;
    }
  }
  return table[table.length - 1];
}

export interface SubjectGradeSummary {
  rawTotalAllocatedWeight: number;
  rawGradedWeight: number;
  rawWeightedEarnedPoints: number;
  rawAveragePercent: number | null;
  totalAllocatedWeight: number; // Rounded for display
  gradedWeight: number; // Rounded for display
  weightedEarnedPoints: number; // Rounded to max 2 decimals for display (e.g. 21.25)
  currentAveragePercent: number | null; // Computed from unrounded intermediates, then rounded to 1 decimal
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

  let rawTotalAllocatedWeight = 0;
  let rawGradedWeight = 0;
  let rawWeightedEarnedPoints = 0;

  for (const item of [...subAssignments, ...subExams]) {
    const w = Number.isFinite(item.scoreWeight) ? Math.max(0, item.scoreWeight) : 0;
    rawTotalAllocatedWeight += w;
    if (item.earnedScore !== null && item.earnedScore !== undefined && item.maxScore > 0) {
      rawGradedWeight += w;
      const ratio = Math.min(1.5, Math.max(0, item.earnedScore / item.maxScore));
      rawWeightedEarnedPoints += ratio * w;
    }
  }

  // Compute percentage from UNROUNDED intermediates first so 85/100 @ 25% = 85.0% (not 85.2%)
  const rawAveragePercent =
    rawGradedWeight > 0 ? (rawWeightedEarnedPoints / rawGradedWeight) * 100 : null;

  const totalAllocatedWeight = Math.round(rawTotalAllocatedWeight * 100) / 100;
  const gradedWeight = Math.round(rawGradedWeight * 100) / 100;
  const weightedEarnedPoints = Math.round(rawWeightedEarnedPoints * 100) / 100;
  const currentAveragePercent =
    rawAveragePercent !== null ? Math.round(rawAveragePercent * 10) / 10 : null;

  let weightStatus: 'exact' | 'under' | 'over' = 'under';
  if (Math.abs(rawTotalAllocatedWeight - 100) < 0.05) {
    weightStatus = 'exact';
  } else if (rawTotalAllocatedWeight > 100.05) {
    weightStatus = 'over';
  }

  return {
    rawTotalAllocatedWeight,
    rawGradedWeight,
    rawWeightedEarnedPoints,
    rawAveragePercent,
    totalAllocatedWeight,
    gradedWeight,
    weightedEarnedPoints,
    currentAveragePercent,
    weightStatus,
    itemCount: subAssignments.length + subExams.length,
  };
}

export interface TargetGradeRequirement {
  targetPercent: number;
  remainingWeight: number;
  requiredAveragePercent: number | null;
  maxPossibleFinalPercent: number;
  minPossibleFinalPercent: number;
  status: 'complete' | 'clinched' | 'achievable' | 'unreachable';
  message: string;
}

export function computeTargetGradeRequirement(
  summary: SubjectGradeSummary,
  targetPercent: number,
  lang: Language = 'en',
): TargetGradeRequirement {
  const courseTotalBasis = Math.max(100, summary.rawTotalAllocatedWeight);
  const rawRemaining = Math.max(0, courseTotalBasis - summary.rawGradedWeight);
  const remainingWeight = Math.round(rawRemaining * 100) / 100;
  const minPossibleFinalPercent =
    Math.round((summary.rawWeightedEarnedPoints / courseTotalBasis) * 1000) / 10;
  const maxPossibleFinalPercent =
    Math.round(
      ((summary.rawWeightedEarnedPoints + rawRemaining) / courseTotalBasis) * 1000,
    ) / 10;

  if (rawRemaining <= 0.01) {
    const finalPct = summary.currentAveragePercent ?? 0;
    return {
      targetPercent,
      remainingWeight: 0,
      requiredAveragePercent: null,
      maxPossibleFinalPercent: finalPct,
      minPossibleFinalPercent: finalPct,
      status: 'complete',
      message:
        lang === 'zh-HK'
          ? `全部 ${summary.gradedWeight}% 比重已評分 — 最終平均：${finalPct.toFixed(1)}%`
          : `All ${summary.gradedWeight}% graded — Final average: ${finalPct.toFixed(1)}%`,
    };
  }

  const targetPointsNeeded = (targetPercent / 100) * courseTotalBasis;
  const additionalPointsNeeded = targetPointsNeeded - summary.rawWeightedEarnedPoints;
  const rawRequiredAvg = (additionalPointsNeeded / rawRemaining) * 100;
  const requiredAveragePercent = Math.round(rawRequiredAvg * 10) / 10;

  if (rawRequiredAvg <= 0) {
    return {
      targetPercent,
      remainingWeight,
      requiredAveragePercent: 0,
      maxPossibleFinalPercent,
      minPossibleFinalPercent,
      status: 'clinched',
      message:
        lang === 'zh-HK'
          ? `已穩奪 ${targetPercent}% 目標（最低最終成績：${minPossibleFinalPercent.toFixed(1)}%）`
          : `Target ${targetPercent}% already secured (minimum final: ${minPossibleFinalPercent.toFixed(1)}%)`,
    };
  }

  if (rawRequiredAvg > 100) {
    return {
      targetPercent,
      remainingWeight,
      requiredAveragePercent,
      maxPossibleFinalPercent,
      minPossibleFinalPercent,
      status: 'unreachable',
      message:
        lang === 'zh-HK'
          ? `剩餘 ${remainingWeight}% 比重需達 ${requiredAveragePercent.toFixed(1)}%（不計加分最高可達 ${maxPossibleFinalPercent.toFixed(1)}%）`
          : `Needs ${requiredAveragePercent.toFixed(1)}% on remaining ${remainingWeight}% (max without extra credit: ${maxPossibleFinalPercent.toFixed(1)}%)`,
    };
  }

  return {
    targetPercent,
    remainingWeight,
    requiredAveragePercent,
    maxPossibleFinalPercent,
    minPossibleFinalPercent,
    status: 'achievable',
    message:
      lang === 'zh-HK'
        ? `剩餘 ${remainingWeight}% 比重需平均取得 ${requiredAveragePercent.toFixed(1)}%，方可達到 ${targetPercent}%`
        : `Need ${requiredAveragePercent.toFixed(1)}% avg across remaining ${remainingWeight}% weight to finish at ${targetPercent}%`,
  };
}

export interface TermGpaMetrics {
  creditWeightedAvgPercent: number | null;
  termGpa: number | null;
  termLetter: string | null;
  gradedCredits: number;
  totalCredits: number;
  gradedSubjectCount: number;
}

export function computeTermGpaMetrics(
  subjects: Subject[],
  assignments: AssignmentItem[],
  exams: ExamItem[],
  scale: GpaScale,
): TermGpaMetrics {
  let totalCredits = 0;
  let gradedCredits = 0;
  let weightedPctSum = 0;
  let weightedGpaSum = 0;

  let fallbackEqualPctSum = 0;
  let fallbackEqualGpaSum = 0;
  let gradedSubjectCount = 0;

  for (const sub of subjects) {
    const cr = Number.isFinite(sub.credits) ? Math.max(0, sub.credits) : 0;
    totalCredits += cr;
    const summary = computeSubjectGradeSummary(sub, assignments, exams);
    if (summary.rawAveragePercent !== null) {
      gradedSubjectCount += 1;
      const gradeEntry = percentToLetterAndGpa(summary.rawAveragePercent, scale);
      gradedCredits += cr;
      weightedPctSum += summary.rawAveragePercent * cr;
      weightedGpaSum += gradeEntry.points * cr;
      fallbackEqualPctSum += summary.rawAveragePercent;
      fallbackEqualGpaSum += gradeEntry.points;
    }
  }

  if (gradedSubjectCount === 0) {
    return {
      creditWeightedAvgPercent: null,
      termGpa: null,
      termLetter: null,
      gradedCredits: 0,
      totalCredits: Math.round(totalCredits * 10) / 10,
      gradedSubjectCount: 0,
    };
  }

  const rawAvgPct =
    gradedCredits > 0
      ? weightedPctSum / gradedCredits
      : fallbackEqualPctSum / gradedSubjectCount;
  const rawGpa =
    gradedCredits > 0
      ? weightedGpaSum / gradedCredits
      : fallbackEqualGpaSum / gradedSubjectCount;

  const creditWeightedAvgPercent = Math.round(rawAvgPct * 10) / 10;
  const termGpa = Math.round(rawGpa * 100) / 100;
  const termLetter = percentToLetterAndGpa(rawAvgPct, scale).letter;

  return {
    creditWeightedAvgPercent,
    termGpa,
    termLetter,
    gradedCredits: Math.round(gradedCredits * 10) / 10,
    totalCredits: Math.round(totalCredits * 10) / 10,
    gradedSubjectCount,
  };
}

export interface CumulativeGpaMetrics {
  cumulativeGpa: number | null;
  cumulativeAvgPercent: number | null;
  totalGradedCredits: number;
  gradedCourseCount: number;
  semestersWithGrades: number;
}

export function computeCumulativeGpa(
  semesters: SemesterTerm[],
  scale: GpaScale,
): CumulativeGpaMetrics {
  let totalGradedCredits = 0;
  let weightedGpaSum = 0;
  let weightedPctSum = 0;
  let fallbackGpaSum = 0;
  let fallbackPctSum = 0;
  let gradedCourseCount = 0;
  let semestersWithGrades = 0;

  for (const sem of semesters) {
    let semHasGraded = false;
    for (const sub of sem.subjects) {
      const summary = computeSubjectGradeSummary(sub, sem.assignments, sem.exams);
      if (summary.rawAveragePercent !== null) {
        semHasGraded = true;
        gradedCourseCount += 1;
        const cr = Number.isFinite(sub.credits) ? Math.max(0, sub.credits) : 0;
        const entry = percentToLetterAndGpa(summary.rawAveragePercent, scale);
        totalGradedCredits += cr;
        weightedGpaSum += entry.points * cr;
        weightedPctSum += summary.rawAveragePercent * cr;
        fallbackGpaSum += entry.points;
        fallbackPctSum += summary.rawAveragePercent;
      }
    }
    if (semHasGraded) {
      semestersWithGrades += 1;
    }
  }

  if (gradedCourseCount === 0) {
    return {
      cumulativeGpa: null,
      cumulativeAvgPercent: null,
      totalGradedCredits: 0,
      gradedCourseCount: 0,
      semestersWithGrades: 0,
    };
  }

  const rawCgpa =
    totalGradedCredits > 0
      ? weightedGpaSum / totalGradedCredits
      : fallbackGpaSum / gradedCourseCount;
  const rawCpct =
    totalGradedCredits > 0
      ? weightedPctSum / totalGradedCredits
      : fallbackPctSum / gradedCourseCount;

  return {
    cumulativeGpa: Math.round(rawCgpa * 100) / 100,
    cumulativeAvgPercent: Math.round(rawCpct * 10) / 10,
    totalGradedCredits: Math.round(totalGradedCredits * 10) / 10,
    gradedCourseCount,
    semestersWithGrades,
  };
}

/* Schedule time validation, conflict detection, and side-by-side column packing */
export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = (hhmm || '00:00').split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

export function isValidTimeRange(startTime: string, endTime: string): boolean {
  if (!startTime || !endTime) return false;
  return parseTimeToMinutes(endTime) > parseTimeToMinutes(startTime);
}

export interface ScheduleConflict {
  sessionIndex: number;
  message: string;
}

export function detectScheduleConflicts(
  candidateSessions: Array<{
    id: string;
    day: TimetableSlot['day'];
    startTime: string;
    endTime: string;
    sessionType: TimetableSlot['sessionType'];
  }>,
  existingTimetable: TimetableSlot[],
  ignoreSubjectId?: string,
  ignoreCourseCode?: string,
  lang: Language = 'en',
): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];
  const ignoreCodeLower = ignoreCourseCode?.trim().toLowerCase();

  const otherSlots = existingTimetable.filter((slot) => {
    if (ignoreSubjectId && slot.subjectId === ignoreSubjectId) return false;
    if (
      !slot.subjectId &&
      ignoreCodeLower &&
      slot.courseCode.trim().toLowerCase() === ignoreCodeLower
    ) {
      return false;
    }
    return true;
  });

  for (let i = 0; i < candidateSessions.length; i += 1) {
    const a = candidateSessions[i];
    const startA = parseTimeToMinutes(a.startTime);
    const endA = parseTimeToMinutes(a.endTime);
    if (endA <= startA) continue;
    const dayLabel = formatDayOfWeek(a.day, lang);

    // Check internal overlap against earlier candidate sessions
    for (let j = 0; j < i; j += 1) {
      const b = candidateSessions[j];
      if (a.day !== b.day) continue;
      const startB = parseTimeToMinutes(b.startTime);
      const endB = parseTimeToMinutes(b.endTime);
      if (endB <= startB) continue;
      if (startA < endB && startB < endA) {
        const bType = formatSessionType(b.sessionType, lang);
        conflicts.push({
          sessionIndex: i,
          message:
            lang === 'zh-HK'
              ? `第 ${i + 1} 堂（${dayLabel} ${a.startTime}–${a.endTime}）與第 ${j + 1} 堂（${bType} ${b.startTime}–${b.endTime}）時間重疊。`
              : `Session ${i + 1} (${dayLabel} ${a.startTime}–${a.endTime}) overlaps with Session ${j + 1} (${bType} ${b.startTime}–${b.endTime}).`,
        });
      }
    }

    // Check overlap against other subjects' sessions
    for (const other of otherSlots) {
      if (other.day !== a.day) continue;
      const startB = parseTimeToMinutes(other.startTime);
      const endB = parseTimeToMinutes(other.endTime);
      if (startA < endB && startB < endA) {
        const otherType = formatSessionType(other.sessionType, lang);
        conflicts.push({
          sessionIndex: i,
          message:
            lang === 'zh-HK'
              ? `第 ${i + 1} 堂（${dayLabel} ${a.startTime}–${a.endTime}）與 ${other.courseCode} ${otherType}（${other.startTime}–${other.endTime}）時間重疊。`
              : `Session ${i + 1} (${dayLabel} ${a.startTime}–${a.endTime}) overlaps with ${other.courseCode} ${otherType} (${other.startTime}–${other.endTime}).`,
        });
      }
    }
  }

  return conflicts;
}

export interface PositionedTimetableSlot {
  slot: TimetableSlot;
  colIndex: number;
  totalCols: number;
}

export function layoutDaySlotsIntoColumns(
  daySlots: TimetableSlot[],
): PositionedTimetableSlot[] {
  if (daySlots.length === 0) return [];

  const sorted = [...daySlots].sort((a, b) => {
    const diff = parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime);
    if (diff !== 0) return diff;
    return parseTimeToMinutes(b.endTime) - parseTimeToMinutes(a.endTime);
  });

  // Partition into connected overlap clusters
  const clusters: TimetableSlot[][] = [];
  let currentCluster: TimetableSlot[] = [];
  let clusterMaxEnd = -1;

  for (const slot of sorted) {
    const start = parseTimeToMinutes(slot.startTime);
    const end = Math.max(start + 30, parseTimeToMinutes(slot.endTime));
    if (currentCluster.length === 0 || start < clusterMaxEnd) {
      currentCluster.push(slot);
      clusterMaxEnd = Math.max(clusterMaxEnd, end);
    } else {
      clusters.push(currentCluster);
      currentCluster = [slot];
      clusterMaxEnd = end;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const positioned: PositionedTimetableSlot[] = [];

  for (const cluster of clusters) {
    const colEndTimes: number[] = [];
    const assignments: Array<{ slot: TimetableSlot; colIndex: number }> = [];

    for (const slot of cluster) {
      const start = parseTimeToMinutes(slot.startTime);
      const end = Math.max(start + 30, parseTimeToMinutes(slot.endTime));

      let placedCol = -1;
      for (let c = 0; c < colEndTimes.length; c += 1) {
        if (colEndTimes[c] <= start) {
          placedCol = c;
          colEndTimes[c] = end;
          break;
        }
      }
      if (placedCol === -1) {
        placedCol = colEndTimes.length;
        colEndTimes.push(end);
      }
      assignments.push({ slot, colIndex: placedCol });
    }

    const totalCols = Math.max(1, colEndTimes.length);
    for (const item of assignments) {
      positioned.push({
        slot: item.slot,
        colIndex: item.colIndex,
        totalCols,
      });
    }
  }

  return positioned;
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
  lang: Language = 'en',
): TimeRemainingInfo {
  if (isCompleted) {
    return {
      label: lang === 'zh-HK' ? '已提交' : 'Submitted',
      tone: 'done',
      diffMs: Infinity,
    };
  }
  if (!dueDateStr) {
    return {
      label: lang === 'zh-HK' ? '未設日期' : 'No date',
      tone: 'calm',
      diffMs: Infinity,
    };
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
      lang === 'zh-HK'
        ? absDays >= 1
          ? `逾期 ${absDays}天 ${remHours}小時`
          : `逾期 ${absHours || 1}小時`
        : absDays >= 1
          ? `${absDays}d ${remHours}h overdue`
          : `${absHours || 1}h overdue`;
    return { label: overdueLabel, tone: 'overdue', diffMs };
  }

  if (absHours < 1) {
    return {
      label: lang === 'zh-HK' ? `剩餘 ${absMins}分鐘` : `${absMins}m left`,
      tone: 'urgent',
      diffMs,
    };
  }
  if (absHours < 24) {
    return {
      label: lang === 'zh-HK' ? `剩餘 ${absHours}小時` : `${absHours}h left`,
      tone: 'urgent',
      diffMs,
    };
  }
  if (absDays <= 3) {
    return {
      label:
        lang === 'zh-HK'
          ? `剩餘 ${absDays}天 ${remHours}小時`
          : `${absDays}d ${remHours}h left`,
      tone: 'urgent',
      diffMs,
    };
  }
  if (absDays <= 7) {
    return {
      label:
        lang === 'zh-HK'
          ? `剩餘 ${absDays}天 ${remHours}小時`
          : `${absDays}d ${remHours}h left`,
      tone: 'soon',
      diffMs,
    };
  }
  return {
    label: lang === 'zh-HK' ? `剩餘 ${absDays}天` : `${absDays}d left`,
    tone: 'calm',
    diffMs,
  };
}

export function formatShortDate(dateStr?: string, lang: Language = 'en'): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  if (lang === 'zh-HK') {
    return `${y}年${m}月${d}日`;
  }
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

export function pluralize(count: number, singular: string, plural?: string): string {
  return `${count} ${count === 1 ? singular : plural || `${singular}s`}`;
}

export function prefixWithSubjectCode(code: string | undefined, title: string): string {
  const trimmedTitle = title.trim();
  if (!code || !code.trim()) return trimmedTitle;
  const trimmedCode = code.trim();
  const compactCode = trimmedCode.replace(/\s+/g, '').toLowerCase();
  const compactTitle = trimmedTitle.replace(/\s+/g, '').toLowerCase();
  if (compactTitle.startsWith(compactCode)) {
    return trimmedTitle;
  }
  return `${trimmedCode}: ${trimmedTitle}`;
}

export function syncActiveSemesterMirrors(state: AcademicState): AcademicState {
  const active =
    state.semesters.find((s) => s.id === state.activeSemesterId) || state.semesters[0];
  if (!active) return state;
  return {
    ...state,
    activeSemesterId: active.id,
    semesterTitle: active.title,
    subjects: active.subjects,
    timetable: active.timetable,
    assignments: active.assignments,
    exams: active.exams,
    activities: active.activities,
  };
}

export function renameSemesterInState(
  state: AcademicState,
  semesterId: string,
  rawNewTitle: string,
): AcademicState {
  const nextTitle = rawNewTitle.trim().slice(0, 120);
  if (!nextTitle) return state;

  const updatedSemesters = state.semesters.map((sem) => {
    if (sem.id !== semesterId) return sem;
    const oldTitleTrimmed = (sem.title || '').trim();
    const updatedSubjects = sem.subjects.map((sub) => {
      if (!sub.semester || sub.semester.trim() === oldTitleTrimmed) {
        return { ...sub, semester: nextTitle };
      }
      return sub;
    });
    return {
      ...sem,
      title: nextTitle,
      subjects: updatedSubjects,
    };
  });

  return syncActiveSemesterMirrors({
    ...state,
    semesters: updatedSemesters,
  });
}

export function validateImportedState(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (Array.isArray(obj.semesters) && obj.semesters.length > 0 && Array.isArray(obj.internships)) {
    return true;
  }
  return (
    Array.isArray(obj.subjects) &&
    Array.isArray(obj.timetable) &&
    Array.isArray(obj.assignments) &&
    Array.isArray(obj.exams) &&
    Array.isArray(obj.activities) &&
    Array.isArray(obj.internships)
  );
}

export function normalizeAcademicState(raw: unknown, fallback: AcademicState): AcademicState {
  if (!validateImportedState(raw)) return fallback;
  const obj = raw as Partial<AcademicState>;
  const gpaScale: GpaScale = obj.gpaScale === '4.3' ? '4.3' : '4.0';
  const rawStudentName =
    typeof obj.studentName === 'string' ? obj.studentName.trim() : '';
  const studentName =
    !rawStudentName ||
    rawStudentName === 'My Study Desk' ||
    rawStudentName === 'My StudyDesk'
      ? 'My Termfolio'
      : rawStudentName;
  const internships = Array.isArray(obj.internships) ? obj.internships : [];

  if (Array.isArray(obj.semesters) && obj.semesters.length > 0) {
    const validSemesters: SemesterTerm[] = obj.semesters.map((sem, idx) => ({
      id: sem.id || `sem-${idx + 1}`,
      title: sem.title || `Semester ${idx + 1}`,
      subjects: Array.isArray(sem.subjects) ? sem.subjects : [],
      timetable: Array.isArray(sem.timetable) ? sem.timetable : [],
      assignments: Array.isArray(sem.assignments) ? sem.assignments : [],
      exams: Array.isArray(sem.exams) ? sem.exams : [],
      activities: Array.isArray(sem.activities) ? sem.activities : [],
      isDemo: Boolean(sem.isDemo),
    }));
    const activeId = validSemesters.some((s) => s.id === obj.activeSemesterId)
      ? (obj.activeSemesterId as string)
      : validSemesters[0].id;

    return syncActiveSemesterMirrors({
      studentName,
      gpaScale,
      activeSemesterId: activeId,
      semesters: validSemesters,
      internships,
      semesterTitle: '',
      subjects: [],
      timetable: [],
      assignments: [],
      exams: [],
      activities: [],
    });
  }

  // Upgrade legacy v1 single-semester object
  const termId = 'sem-initial';
  const termTitle =
    typeof obj.semesterTitle === 'string' && obj.semesterTitle.trim()
      ? obj.semesterTitle.trim()
      : 'Fall 2026';
  const migratedTerm: SemesterTerm = {
    id: termId,
    title: termTitle,
    subjects: Array.isArray(obj.subjects) ? obj.subjects : [],
    timetable: Array.isArray(obj.timetable) ? obj.timetable : [],
    assignments: Array.isArray(obj.assignments) ? obj.assignments : [],
    exams: Array.isArray(obj.exams) ? obj.exams : [],
    activities: Array.isArray(obj.activities) ? obj.activities : [],
  };

  return syncActiveSemesterMirrors({
    studentName,
    gpaScale,
    activeSemesterId: termId,
    semesters: [migratedTerm],
    internships,
    semesterTitle: termTitle,
    subjects: migratedTerm.subjects,
    timetable: migratedTerm.timetable,
    assignments: migratedTerm.assignments,
    exams: migratedTerm.exams,
    activities: migratedTerm.activities,
  });
}
