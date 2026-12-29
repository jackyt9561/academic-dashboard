import type {
  ActivityItem,
  AssignmentItem,
  DayOfWeek,
  ExamItem,
  Subject,
  TimetableSlot,
} from '../types';
import { prefixWithSubjectCode } from './academicMath';

const DAY_TO_ICS_BYDAY: Record<DayOfWeek, { byDay: string; jsDay: number }> = {
  Sun: { byDay: 'SU', jsDay: 0 },
  Mon: { byDay: 'MO', jsDay: 1 },
  Tue: { byDay: 'TU', jsDay: 2 },
  Wed: { byDay: 'WE', jsDay: 3 },
  Thu: { byDay: 'TH', jsDay: 4 },
  Fri: { byDay: 'FR', jsDay: 5 },
  Sat: { byDay: 'SA', jsDay: 6 },
};

function escapeIcsText(raw: string): string {
  return (raw || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatLocalDateTime(dt: Date): string {
  return (
    `${dt.getFullYear()}${pad2(dt.getMonth() + 1)}${pad2(dt.getDate())}` +
    `T${pad2(dt.getHours())}${pad2(dt.getMinutes())}${pad2(dt.getSeconds())}`
  );
}

function formatUtcStamp(dt: Date): string {
  return (
    `${dt.getUTCFullYear()}${pad2(dt.getUTCMonth() + 1)}${pad2(dt.getUTCDate())}` +
    `T${pad2(dt.getUTCHours())}${pad2(dt.getUTCMinutes())}${pad2(dt.getUTCSeconds())}Z`
  );
}

function parseIsoDateAndTime(isoDate: string, hhmm = '09:00'): Date | null {
  if (!isoDate) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return null;
  const [hh, mm] = (hhmm || '09:00').split(':').map(Number);
  return new Date(y, m - 1, d, Number.isFinite(hh) ? hh : 9, Number.isFinite(mm) ? mm : 0, 0);
}

function nextOccurrenceOfWeekday(targetJsDay: number, hhmm: string, base = new Date()): Date {
  const [hh, mm] = (hhmm || '09:00').split(':').map(Number);
  const result = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate(),
    Number.isFinite(hh) ? hh : 9,
    Number.isFinite(mm) ? mm : 0,
    0,
  );
  const diff = (targetJsDay - result.getDay() + 7) % 7;
  result.setDate(result.getDate() + diff);
  return result;
}

function foldIcsLine(line: string): string {
  if (line.length <= 74) return line;
  const chunks: string[] = [];
  let remaining = line;
  while (remaining.length > 74) {
    chunks.push(remaining.slice(0, 74));
    remaining = ` ${remaining.slice(74)}`;
  }
  chunks.push(remaining);
  return chunks.join('\r\n');
}

export interface IcsExportPayload {
  semesterTitle: string;
  subjects: Subject[];
  timetable: TimetableSlot[];
  assignments: AssignmentItem[];
  exams: ExamItem[];
  activities: ActivityItem[];
}

export function generateSemesterIcsContent(
  payload: IcsExportPayload,
  now = new Date(),
): string {
  const dtStamp = formatUtcStamp(now);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StudyDesk//Academic & Career Workspace//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`StudyDesk — ${payload.semesterTitle}`)}`,
  ];

  // 1. Weekly Class Sessions (15-week semester recurrence)
  for (const slot of payload.timetable) {
    const dayMeta = DAY_TO_ICS_BYDAY[slot.day] || DAY_TO_ICS_BYDAY.Mon;
    const startDt = nextOccurrenceOfWeekday(dayMeta.jsDay, slot.startTime, now);
    const endDt = nextOccurrenceOfWeekday(dayMeta.jsDay, slot.endTime, now);
    if (endDt.getTime() <= startDt.getTime()) {
      endDt.setMinutes(startDt.getMinutes() + 60);
    }

    lines.push(
      'BEGIN:VEVENT',
      `UID:tt-${slot.id}@studydesk.local`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${formatLocalDateTime(startDt)}`,
      `DTEND:${formatLocalDateTime(endDt)}`,
      `RRULE:FREQ=WEEKLY;COUNT=15;BYDAY=${dayMeta.byDay}`,
      `SUMMARY:${escapeIcsText(`${slot.courseCode} (${slot.sessionType}) — ${slot.courseTitle}`)}`,
      `LOCATION:${escapeIcsText((slot.room || 'TBA').trim())}`,
      `DESCRIPTION:${escapeIcsText(`Weekly ${slot.sessionType} for ${slot.courseCode}`)}`,
      'END:VEVENT',
    );
  }

  // 2. Assignment Due Dates
  for (const asg of payload.assignments) {
    const dueDt = parseIsoDateAndTime(asg.pushDate, asg.dueTime || '23:59');
    if (!dueDt) continue;
    const startDt = new Date(dueDt.getTime() - 30 * 60 * 1000);
    const sub = payload.subjects.find((s) => s.id === asg.subjectId);
    const labeledTitle = prefixWithSubjectCode(sub?.code, asg.title);

    lines.push(
      'BEGIN:VEVENT',
      `UID:asg-${asg.id}@studydesk.local`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${formatLocalDateTime(startDt)}`,
      `DTEND:${formatLocalDateTime(dueDt)}`,
      `SUMMARY:${escapeIcsText(`[Due] ${labeledTitle}`)}`,
      `DESCRIPTION:${escapeIcsText(
        `${asg.workType} Assignment · Weight: ${asg.scoreWeight}% · Urgency: ${asg.urgency} · Status: ${asg.status}`,
      )}`,
      'BEGIN:VALARM',
      'TRIGGER:-P7D',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`Reminder (1 week): ${labeledTitle} due`)}`,
      'END:VALARM',
      'BEGIN:VALARM',
      'TRIGGER:-P3D',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`Reminder (3 days): ${labeledTitle} due`)}`,
      'END:VALARM',
      'BEGIN:VALARM',
      'TRIGGER:-P1D',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`Reminder (1 day): ${labeledTitle} due`)}`,
      'END:VALARM',
      'END:VEVENT',
    );
  }

  // 3. Test & Exam Dates
  for (const ex of payload.exams) {
    const startDt = parseIsoDateAndTime(ex.date, ex.startTime || '09:30');
    if (!startDt) continue;
    const durationMins = ex.durationMins && ex.durationMins > 0 ? ex.durationMins : 120;
    const endDt = new Date(startDt.getTime() + durationMins * 60 * 1000);
    const sub = payload.subjects.find((s) => s.id === ex.subjectId);
    const labeledTitle = prefixWithSubjectCode(sub?.code, ex.title);

    lines.push(
      'BEGIN:VEVENT',
      `UID:exam-${ex.id}@studydesk.local`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${formatLocalDateTime(startDt)}`,
      `DTEND:${formatLocalDateTime(endDt)}`,
      `SUMMARY:${escapeIcsText(`[${ex.examType}] ${labeledTitle}`)}`,
      `LOCATION:${escapeIcsText(ex.venue || 'TBA')}`,
      `DESCRIPTION:${escapeIcsText(`${ex.examType} · Weight: ${ex.scoreWeight}% · Status: ${ex.status}`)}`,
      'END:VEVENT',
    );
  }

  // 4. Activities & Milestones
  for (const act of payload.activities) {
    if (!act.date) continue;
    if (act.time) {
      const startDt = parseIsoDateAndTime(act.date, act.time);
      if (!startDt) continue;
      const endDt = new Date(startDt.getTime() + 60 * 60 * 1000);
      lines.push(
        'BEGIN:VEVENT',
        `UID:act-${act.id}@studydesk.local`,
        `DTSTAMP:${dtStamp}`,
        `DTSTART:${formatLocalDateTime(startDt)}`,
        `DTEND:${formatLocalDateTime(endDt)}`,
        `SUMMARY:${escapeIcsText(act.title)}`,
        ...(act.location ? [`LOCATION:${escapeIcsText(act.location)}`] : []),
        `DESCRIPTION:${escapeIcsText(act.category)}`,
        'END:VEVENT',
      );
    } else {
      const compactDate = act.date.replace(/-/g, '');
      lines.push(
        'BEGIN:VEVENT',
        `UID:act-${act.id}@studydesk.local`,
        `DTSTAMP:${dtStamp}`,
        `DTSTART;VALUE=DATE:${compactDate}`,
        `SUMMARY:${escapeIcsText(act.title)}`,
        ...(act.location ? [`LOCATION:${escapeIcsText(act.location)}`] : []),
        `DESCRIPTION:${escapeIcsText(act.category)}`,
        'END:VEVENT',
      );
    }
  }

  lines.push('END:VCALENDAR');
  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

export function downloadSemesterIcs(payload: IcsExportPayload): void {
  const icsContent = generateSemesterIcsContent(payload);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const slug = (payload.semesterTitle || 'semester')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const a = document.createElement('a');
  a.href = url;
  a.download = `StudyDesk-${slug || 'schedule'}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
