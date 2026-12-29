import type {
  AssignmentItem,
  DayOfWeek,
  SemesterTerm,
  Subject,
  TimetableSlot,
} from '../types';
import { prefixWithSubjectCode } from '../utils/academicMath';
import { fetchWorkspaceApi, WorkspaceApiError } from './googleAuth';

const GCAL_EVENTS_BASE =
  'https://www.googleapis.com/calendar/v3/calendars/primary/events';

export const ASSIGNMENT_REMINDER_OVERRIDES = [
  { method: 'popup' as const, minutes: 10080 }, // 1 week before
  { method: 'popup' as const, minutes: 4320 }, // 3 days before
  { method: 'popup' as const, minutes: 1440 }, // 1 day before
];

const DEFAULT_RECURRENCE_WEEKS = 15;

const DAY_TO_META: Record<DayOfWeek, { byDay: string; jsDay: number; isoIndex: number }> = {
  Sun: { byDay: 'SU', jsDay: 0, isoIndex: 7 },
  Mon: { byDay: 'MO', jsDay: 1, isoIndex: 1 },
  Tue: { byDay: 'TU', jsDay: 2, isoIndex: 2 },
  Wed: { byDay: 'WE', jsDay: 3, isoIndex: 3 },
  Thu: { byDay: 'TH', jsDay: 4, isoIndex: 4 },
  Fri: { byDay: 'FR', jsDay: 5, isoIndex: 5 },
  Sat: { byDay: 'SA', jsDay: 6, isoIndex: 6 },
};

const BYDAY_TO_DAY: Record<string, DayOfWeek> = {
  SU: 'Sun',
  MO: 'Mon',
  TU: 'Tue',
  WE: 'Wed',
  TH: 'Thu',
  FR: 'Fri',
  SA: 'Sat',
};

const SHORT_WEEKDAY_TO_DAY: Record<string, DayOfWeek> = {
  Sun: 'Sun',
  Mon: 'Mon',
  Tue: 'Tue',
  Wed: 'Wed',
  Thu: 'Thu',
  Fri: 'Fri',
  Sat: 'Sat',
};

const VALID_SESSION_TYPES = new Set<TimetableSlot['sessionType']>([
  'Lecture',
  'Tutorial',
  'Lab',
  'Seminar',
]);

export interface GoogleCalendarEvent {
  id: string;
  status?: string;
  summary?: string;
  location?: string;
  description?: string;
  htmlLink?: string;
  updated?: string;
  start?: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end?: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  recurrence?: string[];
  reminders?: {
    useDefault?: boolean;
    overrides?: Array<{ method: string; minutes: number }>;
  };
  extendedProperties?: {
    private?: Record<string, string>;
  };
}

export interface PendingCalendarDeletion {
  eventId: string;
  label: string;
  subtitle?: string;
}

export interface TimetableInboundPull {
  slotId: string;
  slotPatch: Partial<TimetableSlot>;
  subjectId?: string;
  subjectPatch?: Partial<Subject>;
  changedFields: string[];
  remoteEvent: GoogleCalendarEvent;
}

export interface TimetableOutboundItem {
  slot: TimetableSlot;
  subject?: Subject;
  reason: 'create' | 'update';
  summaryPreview: string;
  detailPreview: string;
}

export interface TimetableSyncPlan {
  inboundPulls: TimetableInboundPull[];
  remoteDeletions: Array<{ slotId: string; label: string }>;
  outboundCreates: TimetableOutboundItem[];
  outboundUpdates: TimetableOutboundItem[];
  outboundDeletions: PendingCalendarDeletion[];
}

export interface AssignmentCalendarSyncPatch {
  id: string;
  googleCalendarEventId: string;
  googleCalendarHtmlLink?: string;
  googleCalendarSyncedAt: string;
  googleCalendarSyncHash: string;
}

export function resolveLocalTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Hong_Kong';
  } catch {
    return 'Asia/Hong_Kong';
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDate(dt: Date): string {
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
}

function parseIsoDateLocal(isoDate: string): Date | null {
  const parts = (isoDate || '').split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
  return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
}

function normalizeTimeHHMM(raw: string | undefined, fallback: string): string {
  const match = (raw || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return fallback;
  const hh = Math.min(23, Math.max(0, Number(match[1])));
  const mm = Math.min(59, Math.max(0, Number(match[2])));
  return `${pad2(hh)}:${pad2(mm)}`;
}

function addMinutesToDateAndTime(
  isoDate: string,
  hhmm: string,
  deltaMinutes: number,
): { date: string; time: string } {
  const dt = parseIsoDateLocal(isoDate) || new Date();
  const [hh, mm] = normalizeTimeHHMM(hhmm, '23:59').split(':').map(Number);
  dt.setHours(hh, mm, 0, 0);
  dt.setMinutes(dt.getMinutes() + deltaMinutes);
  return {
    date: toIsoDate(dt),
    time: `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`,
  };
}

function computeNextWeekdayIso(day: DayOfWeek, now = new Date()): string {
  const meta = DAY_TO_META[day] || DAY_TO_META.Mon;
  const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  const diff = (meta.jsDay - dt.getDay() + 7) % 7;
  dt.setDate(dt.getDate() + diff);
  return toIsoDate(dt);
}

function resolveAnchorDateForDay(
  existingAnchorDate: string | undefined,
  day: DayOfWeek,
  now = new Date(),
): string {
  const existing = existingAnchorDate ? parseIsoDateLocal(existingAnchorDate) : null;
  if (!existing) {
    return computeNextWeekdayIso(day, now);
  }
  const existingJsDay = existing.getDay();
  const existingIsoIdx = existingJsDay === 0 ? 7 : existingJsDay;
  const targetIsoIdx = (DAY_TO_META[day] || DAY_TO_META.Mon).isoIndex;
  const delta = targetIsoIdx - existingIsoIdx;
  existing.setDate(existing.getDate() + delta);
  return toIsoDate(existing);
}

function extractWallClockParts(
  isoDateTime: string,
  timeZone: string,
): { date: string; time: string; weekday: DayOfWeek } | null {
  if (!isoDateTime) return null;
  // If no timezone offset or Z suffix, treat wall-clock string directly when possible.
  const naiveMatch = isoDateTime.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  const hasOffset = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(isoDateTime);
  if (naiveMatch && !hasOffset) {
    const dt = parseIsoDateLocal(naiveMatch[1]);
    const dayNames: DayOfWeek[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const weekday = dt ? dayNames[dt.getDay()] : 'Mon';
    return {
      date: naiveMatch[1],
      time: naiveMatch[2],
      weekday,
    };
  }

  const instant = new Date(isoDateTime);
  if (Number.isNaN(instant.getTime())) return null;

  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hourCycle: 'h23',
    });
    const parts = fmt.formatToParts(instant);
    const get = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((p) => p.type === type)?.value || '';
    const year = get('year');
    const month = get('month');
    const day = get('day');
    const hourRaw = get('hour');
    const hour = hourRaw === '24' ? '00' : hourRaw;
    const minute = get('minute');
    const wk = get('weekday');
    if (!year || !month || !day || !hour || !minute) return null;
    return {
      date: `${year}-${month}-${day}`,
      time: `${hour}:${minute}`,
      weekday: SHORT_WEEKDAY_TO_DAY[wk] || 'Mon',
    };
  } catch {
    return naiveMatch
      ? { date: naiveMatch[1], time: naiveMatch[2], weekday: 'Mon' }
      : null;
  }
}

/* ============================================================================
 * 1. Assignment & Project Deadline Sync (with 1w / 3d / 1d Popup Reminders)
 * ============================================================================ */

export function computeAssignmentSyncHash(
  asg: AssignmentItem,
  subject?: Subject,
): string {
  return JSON.stringify({
    code: (subject?.code || '').trim(),
    title: (asg.title || '').trim(),
    workType: asg.workType,
    pushDate: asg.pushDate || '',
    dueTime: normalizeTimeHHMM(asg.dueTime, '23:59'),
    urgency: asg.urgency,
    status: asg.status,
    scoreWeight: asg.scoreWeight ?? 0,
    notes: (asg.notes || '').trim(),
  });
}

export function getAssignmentCalendarSyncState(
  asg: AssignmentItem,
  subject?: Subject,
): 'unsynced' | 'synced' | 'needs_update' {
  if (!asg.googleCalendarEventId) return 'unsynced';
  const currentHash = computeAssignmentSyncHash(asg, subject);
  if (asg.googleCalendarSyncHash && asg.googleCalendarSyncHash !== currentHash) {
    return 'needs_update';
  }
  return 'synced';
}

export function buildAssignmentCalendarEventPayload(
  asg: AssignmentItem,
  subject: Subject | undefined,
  semesterId: string,
  timeZone = resolveLocalTimeZone(),
) {
  const dueTime = normalizeTimeHHMM(asg.dueTime, '23:59');
  const startParts = addMinutesToDateAndTime(asg.pushDate, dueTime, -30);
  const labeledTitle = prefixWithSubjectCode(subject?.code, asg.title);
  const descLines = [
    `Course: ${subject ? `${subject.code} — ${subject.name}` : 'Unassigned'}`,
    `Type: ${asg.workType} Assignment`,
    `Weight: ${asg.scoreWeight}%`,
    `Urgency: ${asg.urgency}`,
    `Status: ${asg.status}`,
    `Reminders: 1 week, 3 days, and 1 day before deadline`,
  ];
  if (asg.notes?.trim()) {
    descLines.push(`Notes: ${asg.notes.trim()}`);
  }

  return {
    summary: `[Due] ${labeledTitle}`,
    description: descLines.join('\n'),
    start: {
      dateTime: `${startParts.date}T${startParts.time}:00`,
      timeZone,
    },
    end: {
      dateTime: `${asg.pushDate}T${dueTime}:00`,
      timeZone,
    },
    reminders: {
      useDefault: false,
      overrides: ASSIGNMENT_REMINDER_OVERRIDES.map((r) => ({ ...r })),
    },
    extendedProperties: {
      private: {
        studydeskType: 'assignment',
        studydeskAssignmentId: asg.id,
        studydeskSubjectId: asg.subjectId || '',
        studydeskSemesterId: semesterId,
      },
    },
  };
}

export async function syncAssignmentsToGoogleCalendar(
  items: AssignmentItem[],
  subjects: Subject[],
  semesterId: string,
  timeZone = resolveLocalTimeZone(),
): Promise<AssignmentCalendarSyncPatch[]> {
  const results: AssignmentCalendarSyncPatch[] = [];
  const syncedAt = new Date().toISOString();

  for (const asg of items) {
    if (!asg.pushDate) continue;
    const sub = subjects.find((s) => s.id === asg.subjectId);
    const payload = buildAssignmentCalendarEventPayload(asg, sub, semesterId, timeZone);
    let event: GoogleCalendarEvent | null = null;

    if (asg.googleCalendarEventId) {
      try {
        event = await fetchWorkspaceApi<GoogleCalendarEvent>(
          `${GCAL_EVENTS_BASE}/${encodeURIComponent(asg.googleCalendarEventId)}`,
          {
            method: 'PATCH',
            body: JSON.stringify(payload),
          },
          { interactive: true },
        );
        if (event?.status === 'cancelled') {
          event = null;
        }
      } catch (err) {
        if (err instanceof WorkspaceApiError && (err.status === 404 || err.status === 410)) {
          event = null;
        } else {
          throw err;
        }
      }
    }

    if (!event) {
      event = await fetchWorkspaceApi<GoogleCalendarEvent>(
        GCAL_EVENTS_BASE,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
        { interactive: true },
      );
    }

    results.push({
      id: asg.id,
      googleCalendarEventId: event.id,
      googleCalendarHtmlLink: event.htmlLink,
      googleCalendarSyncedAt: syncedAt,
      googleCalendarSyncHash: computeAssignmentSyncHash(asg, sub),
    });
  }

  return results;
}

export async function deleteGoogleCalendarEvents(
  eventIds: string[],
): Promise<void> {
  for (const eventId of eventIds) {
    if (!eventId) continue;
    try {
      await fetchWorkspaceApi<void>(
        `${GCAL_EVENTS_BASE}/${encodeURIComponent(eventId)}`,
        { method: 'DELETE' },
        { interactive: true },
      );
    } catch (err) {
      if (err instanceof WorkspaceApiError && (err.status === 404 || err.status === 410)) {
        continue;
      }
      throw err;
    }
  }
}

/* ============================================================================
 * 2. Timetable <-> Google Calendar Two-Way Sync (Name, Venue, Time & Details)
 * ============================================================================ */

function getEffectiveInstructor(slot: TimetableSlot, subject?: Subject): string {
  return (slot.instructor ?? subject?.instructor ?? '').trim();
}

function getEffectiveNotes(slot: TimetableSlot, subject?: Subject): string {
  return (slot.notes ?? subject?.notes ?? '').trim();
}

export function computeTimetableSlotSyncHash(
  slot: TimetableSlot,
  subject?: Subject,
): string {
  return JSON.stringify({
    courseCode: (slot.courseCode || subject?.code || '').trim(),
    courseTitle: (slot.courseTitle || subject?.name || '').trim(),
    sessionType: slot.sessionType,
    day: slot.day,
    startTime: normalizeTimeHHMM(slot.startTime, '09:00'),
    endTime: normalizeTimeHHMM(slot.endTime, '10:00'),
    room: (slot.room || 'TBA').trim(),
    instructor: getEffectiveInstructor(slot, subject),
    notes: getEffectiveNotes(slot, subject),
  });
}

export function getTimetableSlotSyncState(
  slot: TimetableSlot,
  subject?: Subject,
): 'unsynced' | 'synced' | 'needs_push' {
  if (!slot.googleCalendarEventId) return 'unsynced';
  const currentHash = computeTimetableSlotSyncHash(slot, subject);
  if (slot.googleCalendarSyncHash && slot.googleCalendarSyncHash !== currentHash) {
    return 'needs_push';
  }
  return 'synced';
}

export function formatTimetableDescription(
  slot: TimetableSlot,
  subject?: Subject,
): string {
  const code = (slot.courseCode || subject?.code || '').trim();
  const title = (slot.courseTitle || subject?.name || '').trim();
  const instructor = getEffectiveInstructor(slot, subject);
  const notes = getEffectiveNotes(slot, subject);

  return [
    `Course Code: ${code}`,
    `Course Name: ${title}`,
    `Session Type: ${slot.sessionType}`,
    `Instructor: ${instructor}`,
    `Notes: ${notes}`,
  ].join('\n');
}

export function buildTimetableCalendarEventPayload(
  slot: TimetableSlot,
  subject: Subject | undefined,
  semesterId: string,
  timeZone = resolveLocalTimeZone(),
  now = new Date(),
) {
  const code = (slot.courseCode || subject?.code || '').trim();
  const title = (slot.courseTitle || subject?.name || code).trim();
  const room = (slot.room || 'TBA').trim();
  const startTime = normalizeTimeHHMM(slot.startTime, '09:00');
  let endTime = normalizeTimeHHMM(slot.endTime, '10:00');
  const anchorDate = resolveAnchorDateForDay(slot.googleCalendarAnchorDate, slot.day, now);
  const weeks = slot.googleCalendarRecurrenceWeeks || DEFAULT_RECURRENCE_WEEKS;
  const byDay = (DAY_TO_META[slot.day] || DAY_TO_META.Mon).byDay;

  let endDate = anchorDate;
  if (endTime <= startTime) {
    const adjusted = addMinutesToDateAndTime(anchorDate, startTime, 60);
    endDate = adjusted.date;
    endTime = adjusted.time;
  }

  return {
    anchorDate,
    recurrenceWeeks: weeks,
    body: {
      summary: `${code} (${slot.sessionType}) — ${title}`,
      location: room,
      description: formatTimetableDescription(slot, subject),
      start: {
        dateTime: `${anchorDate}T${startTime}:00`,
        timeZone,
      },
      end: {
        dateTime: `${endDate}T${endTime}:00`,
        timeZone,
      },
      recurrence: [`RRULE:FREQ=WEEKLY;COUNT=${weeks};BYDAY=${byDay}`],
      extendedProperties: {
        private: {
          studydeskType: 'timetable',
          studydeskSlotId: slot.id,
          studydeskSubjectId: slot.subjectId || subject?.id || '',
          studydeskSemesterId: semesterId,
        },
      },
    },
  };
}

function parseSummaryFields(summary: string): {
  courseCode?: string;
  sessionType?: TimetableSlot['sessionType'];
  courseTitle?: string;
} {
  const trimmed = (summary || '').trim();
  if (!trimmed) return {};

  // Expected: "COMP 3211 (Lecture) — Software Engineering" (also tolerates "-" / "–" / ":")
  const fullMatch = trimmed.match(
    /^([^(—–\-:]+?)\s*\((Lecture|Tutorial|Lab|Seminar)\)\s*(?:[—–\-:]\s*(.+))?$/i,
  );
  if (fullMatch) {
    const rawType = fullMatch[2].trim();
    const matchedType = [...VALID_SESSION_TYPES].find(
      (t) => t.toLowerCase() === rawType.toLowerCase(),
    );
    return {
      courseCode: fullMatch[1].trim(),
      sessionType: matchedType,
      courseTitle: fullMatch[3]?.trim() || undefined,
    };
  }

  // Fallback: "CODE — Title"
  const splitMatch = trimmed.match(/^(.+?)\s+[—–-]\s+(.+)$/);
  if (splitMatch) {
    return {
      courseCode: splitMatch[1].trim(),
      courseTitle: splitMatch[2].trim(),
    };
  }

  return { courseTitle: trimmed };
}

function parseDescriptionFields(description: string): {
  hasStructuredHeaders: boolean;
  courseCode?: string;
  courseTitle?: string;
  sessionType?: TimetableSlot['sessionType'];
  instructor?: string;
  notes?: string;
} {
  const normalized = (description || '').replace(/\r\n/g, '\n');
  if (!normalized.trim()) {
    return { hasStructuredHeaders: false };
  }

  const lines = normalized.split('\n');
  let hasStructuredHeaders = false;
  let courseCode: string | undefined;
  let courseTitle: string | undefined;
  let sessionType: TimetableSlot['sessionType'] | undefined;
  let instructor: string | undefined;
  let notes: string | undefined;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(
      /^(Course Code|Course Name|Session Type|Instructor|Notes)\s*:\s*(.*)$/i,
    );
    if (!m) continue;
    hasStructuredHeaders = true;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === 'course code') {
      courseCode = value;
    } else if (key === 'course name') {
      courseTitle = value;
    } else if (key === 'session type') {
      const matched = [...VALID_SESSION_TYPES].find(
        (t) => t.toLowerCase() === value.toLowerCase(),
      );
      if (matched) sessionType = matched;
    } else if (key === 'instructor') {
      instructor = value;
    } else if (key === 'notes') {
      const tail = lines.slice(i + 1);
      notes = [m[2], ...tail].join('\n').trim();
      break;
    }
  }

  if (!hasStructuredHeaders) {
    return {
      hasStructuredHeaders: false,
      notes: normalized.trim(),
    };
  }

  return {
    hasStructuredHeaders: true,
    courseCode,
    courseTitle,
    sessionType,
    instructor,
    notes,
  };
}

function parseRruleWeekdayAndCount(recurrence?: string[]): {
  day?: DayOfWeek;
  count?: number;
} {
  if (!Array.isArray(recurrence)) return {};
  const rrule = recurrence.find((r) => /^RRULE:/i.test(r));
  if (!rrule) return {};

  const byDayMatch = rrule.match(/BYDAY=([A-Z]{2})/i);
  const countMatch = rrule.match(/COUNT=(\d+)/i);
  return {
    day: byDayMatch ? BYDAY_TO_DAY[byDayMatch[1].toUpperCase()] : undefined,
    count: countMatch ? Number(countMatch[1]) : undefined,
  };
}

export function parseGoogleCalendarEventToSlotAndSubject(
  event: GoogleCalendarEvent,
  existingSlot: TimetableSlot,
  existingSubject?: Subject,
  fallbackTimeZone = resolveLocalTimeZone(),
): {
  slotPatch: Partial<TimetableSlot>;
  subjectPatch: Partial<Subject>;
  changedFields: string[];
} {
  const tz = event.start?.timeZone || fallbackTimeZone;
  const startParts = event.start?.dateTime
    ? extractWallClockParts(event.start.dateTime, tz)
    : null;
  const endParts = event.end?.dateTime
    ? extractWallClockParts(event.end.dateTime, event.end?.timeZone || tz)
    : null;

  const rruleMeta = parseRruleWeekdayAndCount(event.recurrence);
  const summaryFields = parseSummaryFields(event.summary || '');
  const descFields = parseDescriptionFields(event.description || '');

  const currentCode = (existingSlot.courseCode || existingSubject?.code || '').trim();
  const currentTitle = (existingSlot.courseTitle || existingSubject?.name || '').trim();
  const currentType = existingSlot.sessionType;
  const currentInstructor = getEffectiveInstructor(existingSlot, existingSubject);
  const currentNotes = getEffectiveNotes(existingSlot, existingSubject);
  const currentRoom = (existingSlot.room || 'TBA').trim();

  const pickChanged = <T extends string>(
    fromSummary: T | undefined,
    fromDesc: T | undefined,
    currentVal: T,
  ): T => {
    if (fromSummary !== undefined && fromSummary !== '' && fromSummary !== currentVal) {
      return fromSummary;
    }
    if (fromDesc !== undefined && fromDesc !== '' && fromDesc !== currentVal) {
      return fromDesc;
    }
    return currentVal;
  };

  const nextCourseCode = pickChanged(
    summaryFields.courseCode,
    descFields.courseCode,
    currentCode,
  );
  const nextCourseTitle = pickChanged(
    summaryFields.courseTitle,
    descFields.courseTitle,
    currentTitle,
  );
  const nextSessionType = pickChanged<TimetableSlot['sessionType']>(
    summaryFields.sessionType,
    descFields.sessionType,
    currentType,
  );

  const nextRoom =
    event.location !== undefined
      ? event.location.trim() || 'TBA'
      : currentRoom;

  const nextInstructor =
    descFields.instructor !== undefined ? descFields.instructor : currentInstructor;
  const nextNotes =
    descFields.notes !== undefined ? descFields.notes : currentNotes;

  let nextDay: DayOfWeek = existingSlot.day;
  if (startParts && startParts.weekday !== existingSlot.day && rruleMeta.day === existingSlot.day) {
    nextDay = startParts.weekday;
  } else if (rruleMeta.day) {
    nextDay = rruleMeta.day;
  } else if (startParts) {
    nextDay = startParts.weekday;
  }

  const nextStartTime = startParts?.time || existingSlot.startTime;
  const nextEndTime = endParts?.time || existingSlot.endTime;
  const nextAnchorDate = startParts?.date || existingSlot.googleCalendarAnchorDate;
  const nextRecurrenceWeeks =
    rruleMeta.count || existingSlot.googleCalendarRecurrenceWeeks || DEFAULT_RECURRENCE_WEEKS;

  const changedFields: string[] = [];
  if (nextCourseCode !== currentCode) changedFields.push('course code');
  if (nextCourseTitle !== currentTitle) changedFields.push('course name');
  if (nextSessionType !== currentType) changedFields.push('session type');
  if (nextDay !== existingSlot.day) changedFields.push('day');
  if (nextStartTime !== normalizeTimeHHMM(existingSlot.startTime, '09:00')) {
    changedFields.push('start time');
  }
  if (nextEndTime !== normalizeTimeHHMM(existingSlot.endTime, '10:00')) {
    changedFields.push('end time');
  }
  if (nextRoom !== currentRoom) changedFields.push('venue');
  if (nextInstructor !== currentInstructor) changedFields.push('instructor');
  if (nextNotes !== currentNotes) changedFields.push('notes');

  const mergedSlot: TimetableSlot = {
    ...existingSlot,
    courseCode: nextCourseCode,
    courseTitle: nextCourseTitle,
    sessionType: nextSessionType,
    day: nextDay,
    startTime: nextStartTime,
    endTime: nextEndTime,
    room: nextRoom,
    instructor: nextInstructor || undefined,
    notes: nextNotes || undefined,
    googleCalendarAnchorDate: nextAnchorDate,
    googleCalendarRecurrenceWeeks: nextRecurrenceWeeks,
  };

  const subjectPatch: Partial<Subject> = {};
  if (nextCourseCode !== currentCode) subjectPatch.code = nextCourseCode;
  if (nextCourseTitle !== currentTitle) subjectPatch.name = nextCourseTitle;
  if (nextInstructor !== currentInstructor) subjectPatch.instructor = nextInstructor;
  if (nextNotes !== currentNotes) subjectPatch.notes = nextNotes;

  const mergedSubject: Subject | undefined = existingSubject
    ? { ...existingSubject, ...subjectPatch }
    : undefined;

  const slotPatch: Partial<TimetableSlot> = {
    courseCode: nextCourseCode,
    courseTitle: nextCourseTitle,
    sessionType: nextSessionType,
    day: nextDay,
    startTime: nextStartTime,
    endTime: nextEndTime,
    room: nextRoom,
    instructor: nextInstructor || undefined,
    notes: nextNotes || undefined,
    googleCalendarAnchorDate: nextAnchorDate,
    googleCalendarRecurrenceWeeks: nextRecurrenceWeeks,
    googleCalendarHtmlLink: event.htmlLink || existingSlot.googleCalendarHtmlLink,
    googleCalendarRemoteUpdated: event.updated || existingSlot.googleCalendarRemoteUpdated,
    googleCalendarLastSyncedAt: new Date().toISOString(),
    googleCalendarSyncHash: computeTimetableSlotSyncHash(mergedSlot, mergedSubject),
  };

  return { slotPatch, subjectPatch, changedFields };
}

export async function inspectTimetableSyncPlan(params: {
  slots: TimetableSlot[];
  subjects: Subject[];
  semesterId: string;
  targetSlotIds?: string[];
  includeUnlinked?: boolean;
  pendingDeletions?: PendingCalendarDeletion[];
  interactive?: boolean;
}): Promise<TimetableSyncPlan> {
  const {
    slots,
    subjects,
    targetSlotIds,
    includeUnlinked = true,
    pendingDeletions = [],
    interactive = true,
  } = params;

  const scopedSlots = targetSlotIds
    ? slots.filter((s) => targetSlotIds.includes(s.id))
    : slots;

  const inboundPulls: TimetableInboundPull[] = [];
  const remoteDeletions: Array<{ slotId: string; label: string }> = [];
  const outboundCreates: TimetableOutboundItem[] = [];
  const outboundUpdates: TimetableOutboundItem[] = [];

  for (const slot of scopedSlots) {
    const subject =
      subjects.find((s) => s.id === slot.subjectId) ||
      subjects.find((s) => s.code.toLowerCase() === slot.courseCode.toLowerCase());
    const currentHash = computeTimetableSlotSyncHash(slot, subject);

    if (!slot.googleCalendarEventId) {
      if (includeUnlinked) {
        outboundCreates.push({
          slot,
          subject,
          reason: 'create',
          summaryPreview: `${slot.courseCode} (${slot.sessionType}) — ${slot.courseTitle}`,
          detailPreview: `${slot.day} ${slot.startTime}–${slot.endTime} · Venue: ${(slot.room || 'TBA').trim()}`,
        });
      }
      continue;
    }

    const localChanged = Boolean(
      slot.googleCalendarSyncHash && slot.googleCalendarSyncHash !== currentHash,
    );

    let remoteEvent: GoogleCalendarEvent | null = null;
    try {
      remoteEvent = await fetchWorkspaceApi<GoogleCalendarEvent>(
        `${GCAL_EVENTS_BASE}/${encodeURIComponent(slot.googleCalendarEventId)}`,
        { method: 'GET' },
        { interactive },
      );
    } catch (err) {
      if (err instanceof WorkspaceApiError && (err.status === 404 || err.status === 410)) {
        remoteDeletions.push({
          slotId: slot.id,
          label: `${slot.courseCode} (${slot.day} ${slot.startTime}–${slot.endTime})`,
        });
        continue;
      }
      throw err;
    }

    if (remoteEvent.status === 'cancelled') {
      remoteDeletions.push({
        slotId: slot.id,
        label: `${slot.courseCode} (${slot.day} ${slot.startTime}–${slot.endTime})`,
      });
      continue;
    }

    const parsed = parseGoogleCalendarEventToSlotAndSubject(remoteEvent, slot, subject);
    const remoteTimestampChanged = Boolean(
      remoteEvent.updated &&
        slot.googleCalendarRemoteUpdated &&
        remoteEvent.updated !== slot.googleCalendarRemoteUpdated,
    );
    const remoteChanged = parsed.changedFields.length > 0 || remoteTimestampChanged;

    if (remoteChanged && !localChanged && parsed.changedFields.length > 0) {
      inboundPulls.push({
        slotId: slot.id,
        slotPatch: parsed.slotPatch,
        subjectId: subject?.id,
        subjectPatch:
          Object.keys(parsed.subjectPatch).length > 0 ? parsed.subjectPatch : undefined,
        changedFields: parsed.changedFields,
        remoteEvent,
      });
    } else if (localChanged && !remoteChanged) {
      outboundUpdates.push({
        slot,
        subject,
        reason: 'update',
        summaryPreview: `${slot.courseCode} (${slot.sessionType}) — ${slot.courseTitle}`,
        detailPreview: `${slot.day} ${slot.startTime}–${slot.endTime} · Venue: ${(slot.room || 'TBA').trim()}`,
      });
    } else if (localChanged && remoteChanged) {
      const localTs = slot.localUpdatedAt ? Date.parse(slot.localUpdatedAt) : 0;
      const remoteTs = remoteEvent.updated ? Date.parse(remoteEvent.updated) : 0;
      if (remoteTs > localTs && parsed.changedFields.length > 0) {
        inboundPulls.push({
          slotId: slot.id,
          slotPatch: parsed.slotPatch,
          subjectId: subject?.id,
          subjectPatch:
            Object.keys(parsed.subjectPatch).length > 0 ? parsed.subjectPatch : undefined,
          changedFields: parsed.changedFields,
          remoteEvent,
        });
      } else {
        outboundUpdates.push({
          slot,
          subject,
          reason: 'update',
          summaryPreview: `${slot.courseCode} (${slot.sessionType}) — ${slot.courseTitle}`,
          detailPreview: `${slot.day} ${slot.startTime}–${slot.endTime} · Venue: ${(slot.room || 'TBA').trim()}`,
        });
      }
    }
  }

  return {
    inboundPulls,
    remoteDeletions,
    outboundCreates,
    outboundUpdates,
    outboundDeletions: pendingDeletions,
  };
}

export function applyInboundTimetableChanges(
  term: SemesterTerm,
  inboundPulls: TimetableInboundPull[],
  remoteDeletions: Array<{ slotId: string; label: string }>,
): { nextTerm: SemesterTerm; summaryMessages: string[] } {
  const pullMap = new Map(inboundPulls.map((p) => [p.slotId, p]));
  const deleteIds = new Set(remoteDeletions.map((d) => d.slotId));
  const subjectPatches = new Map<string, Partial<Subject>>();
  const summaryMessages: string[] = [];

  for (const pull of inboundPulls) {
    if (pull.subjectId && pull.subjectPatch) {
      const prev = subjectPatches.get(pull.subjectId) || {};
      subjectPatches.set(pull.subjectId, { ...prev, ...pull.subjectPatch });
    }
    const label =
      pull.slotPatch.courseCode || pull.remoteEvent.summary || 'Class session';
    summaryMessages.push(
      `Updated ${label} from Google Calendar (${pull.changedFields.join(', ')})`,
    );
  }

  for (const del of remoteDeletions) {
    summaryMessages.push(`Removed ${del.label} (deleted in Google Calendar)`);
  }

  const nextSubjects = term.subjects.map((sub) => {
    const patch = subjectPatches.get(sub.id);
    return patch ? { ...sub, ...patch } : sub;
  });

  const nextTimetable = term.timetable
    .filter((slot) => !deleteIds.has(slot.id))
    .map((slot) => {
      const pull = pullMap.get(slot.id);
      return pull ? { ...slot, ...pull.slotPatch } : slot;
    });

  return {
    nextTerm: {
      ...term,
      subjects: nextSubjects,
      timetable: nextTimetable,
    },
    summaryMessages,
  };
}

export interface TimetableSlotSyncMetadataPatch {
  slotId: string;
  patch: Partial<TimetableSlot>;
}

export async function executeOutboundTimetableMutations(
  plan: TimetableSyncPlan,
  semesterId: string,
  timeZone = resolveLocalTimeZone(),
): Promise<TimetableSlotSyncMetadataPatch[]> {
  const patches: TimetableSlotSyncMetadataPatch[] = [];
  const nowIso = new Date().toISOString();

  for (const item of [...plan.outboundCreates, ...plan.outboundUpdates]) {
    const built = buildTimetableCalendarEventPayload(
      item.slot,
      item.subject,
      semesterId,
      timeZone,
    );
    let event: GoogleCalendarEvent | null = null;

    if (item.reason === 'update' && item.slot.googleCalendarEventId) {
      try {
        event = await fetchWorkspaceApi<GoogleCalendarEvent>(
          `${GCAL_EVENTS_BASE}/${encodeURIComponent(item.slot.googleCalendarEventId)}`,
          {
            method: 'PATCH',
            body: JSON.stringify(built.body),
          },
          { interactive: true },
        );
        if (event.status === 'cancelled') {
          event = null;
        }
      } catch (err) {
        if (err instanceof WorkspaceApiError && (err.status === 404 || err.status === 410)) {
          event = null;
        } else {
          throw err;
        }
      }
    }

    if (!event) {
      event = await fetchWorkspaceApi<GoogleCalendarEvent>(
        GCAL_EVENTS_BASE,
        {
          method: 'POST',
          body: JSON.stringify(built.body),
        },
        { interactive: true },
      );
    }

    patches.push({
      slotId: item.slot.id,
      patch: {
        googleCalendarEventId: event.id,
        googleCalendarHtmlLink: event.htmlLink,
        googleCalendarAnchorDate: built.anchorDate,
        googleCalendarRecurrenceWeeks: built.recurrenceWeeks,
        googleCalendarLastSyncedAt: nowIso,
        googleCalendarRemoteUpdated: event.updated,
        googleCalendarSyncHash: computeTimetableSlotSyncHash(item.slot, item.subject),
      },
    });
  }

  if (plan.outboundDeletions.length > 0) {
    await deleteGoogleCalendarEvents(plan.outboundDeletions.map((d) => d.eventId));
  }

  return patches;
}
