import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CalendarPlus,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  ActivityItem,
  AssignmentItem,
  DayOfWeek,
  ExamItem,
  InternshipApplication,
  Subject,
} from '../types';
import { formatShortDate, prefixWithSubjectCode } from '../utils/academicMath';
import { useIsMobile } from '../utils/useIsMobile';
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatActivityCategory,
  formatCalendarEntryKind,
  formatDayOfWeek,
  formatExamType,
  formatInternshipStage,
  formatWorkType,
} from '../i18n/translations';

interface DueDateCalendarProps {
  assignments: AssignmentItem[];
  exams: ExamItem[];
  activities: ActivityItem[];
  internships: InternshipApplication[];
  subjects: Subject[];
  now: Date;
  onAddActivityOnDate: (isoDate: string) => void;
  onEditActivity: (activity: ActivityItem) => void;
  onToggleActivityComplete: (id: string) => void;
  onDeleteActivity: (id: string) => void;
  onExportIcs: () => void;
}

interface CalendarEntry {
  id: string;
  rawActivity?: ActivityItem;
  date: string;
  title: string;
  kind: 'assignment' | 'exam' | 'activity' | 'internship';
  badgeClass: string;
  meta: string;
  done: boolean;
}

const WEEKDAYS_SUN_FIRST: DayOfWeek[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatISO(year: number, monthZero: number, day: number): string {
  return `${year}-${String(monthZero + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export const DueDateCalendar: React.FC<DueDateCalendarProps> = ({
  assignments,
  exams,
  activities,
  internships,
  subjects,
  now,
  onAddActivityOnDate,
  onEditActivity,
  onToggleActivityComplete,
  onDeleteActivity,
  onExportIcs,
}) => {
  const { lang, t } = useLanguage();
  const isMobile = useIsMobile();
  const todayISO = formatISO(now.getFullYear(), now.getMonth(), now.getDate());

  const [cursorYear, setCursorYear] = useState(() => now.getFullYear());
  const [cursorMonth, setCursorMonth] = useState(() => now.getMonth());
  const [selectedISO, setSelectedISO] = useState(() => todayISO);

  const entries = useMemo<CalendarEntry[]>(() => {
    const list: CalendarEntry[] = [];

    for (const a of assignments) {
      if (!a.pushDate) continue;
      const sub = subjects.find((s) => s.id === a.subjectId);
      list.push({
        id: `asg-${a.id}`,
        date: a.pushDate,
        title: prefixWithSubjectCode(sub?.code, a.title),
        kind: 'assignment',
        badgeClass: a.status === 'Submitted' ? 'status-Submitted' : 'urgency-High',
        meta: t.calendar.metaAssignment(
          formatWorkType(a.workType, lang),
          a.scoreWeight,
        ),
        done: a.status === 'Submitted',
      });
    }

    for (const ex of exams) {
      if (!ex.date) continue;
      const sub = subjects.find((s) => s.id === ex.subjectId);
      list.push({
        id: `ex-${ex.id}`,
        date: ex.date,
        title: prefixWithSubjectCode(sub?.code, ex.title),
        kind: 'exam',
        badgeClass: 'tag-amber',
        meta: `${formatExamType(ex.examType, lang)} · ${ex.startTime || ''} ${ex.venue ? `@ ${ex.venue}` : ''}`,
        done: ex.status === 'Completed',
      });
    }

    for (const act of activities) {
      if (!act.date) continue;
      list.push({
        id: act.id,
        rawActivity: act,
        date: act.date,
        title: act.title,
        kind: 'activity',
        badgeClass: 'tag-teal',
        meta: `${formatActivityCategory(act.category, lang)}${act.time ? ` · ${act.time}` : ''}${act.location ? ` · ${act.location}` : ''}`,
        done: act.completed,
      });
    }

    for (const intr of internships) {
      if (!intr.deadline || intr.stage === 'Archived') continue;
      list.push({
        id: `int-${intr.id}`,
        date: intr.deadline,
        title: `${intr.company} — ${intr.role}`,
        kind: 'internship',
        badgeClass: 'tag-slate',
        meta: t.calendar.metaInternship(formatInternshipStage(intr.stage, lang)),
        done: intr.stage === 'Offer',
      });
    }

    return list;
  }, [assignments, exams, activities, internships, subjects, lang, t]);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, CalendarEntry[]>();
    for (const e of entries) {
      const arr = map.get(e.date) || [];
      arr.push(e);
      map.set(e.date, arr);
    }
    return map;
  }, [entries]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(cursorYear, cursorMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(cursorYear, cursorMonth + 1, 0).getDate();
    const prevMonthDays = new Date(cursorYear, cursorMonth, 0).getDate();

    const cells: Array<{ iso: string; dayNum: number; inCurrentMonth: boolean }> = [];

    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const dt = new Date(cursorYear, cursorMonth - 1, d);
      cells.push({
        iso: formatISO(dt.getFullYear(), dt.getMonth(), dt.getDate()),
        dayNum: d,
        inCurrentMonth: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        iso: formatISO(cursorYear, cursorMonth, d),
        dayNum: d,
        inCurrentMonth: true,
      });
    }

    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - (startWeekday + daysInMonth) + 1;
      const dt = new Date(cursorYear, cursorMonth + 1, nextDay);
      cells.push({
        iso: formatISO(dt.getFullYear(), dt.getMonth(), dt.getDate()),
        dayNum: dt.getDate(),
        inCurrentMonth: false,
      });
    }

    return cells;
  }, [cursorYear, cursorMonth]);

  const monthLabel =
    lang === 'zh-HK'
      ? `${cursorYear}年${cursorMonth + 1}月`
      : new Date(cursorYear, cursorMonth, 1).toLocaleDateString('en-US', {
          month: 'long',
          year: 'numeric',
        });

  const handlePrevMonth = () => {
    if (cursorMonth === 0) {
      setCursorYear((y) => y - 1);
      setCursorMonth(11);
    } else {
      setCursorMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (cursorMonth === 11) {
      setCursorYear((y) => y + 1);
      setCursorMonth(0);
    } else {
      setCursorMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    setCursorYear(now.getFullYear());
    setCursorMonth(now.getMonth());
    setSelectedISO(todayISO);
  };

  const selectedEntries = entriesByDate.get(selectedISO) || [];

  return (
    <section className="section-block" id="due-date-calendar-section">
      <div className="section-header">
        <div className="section-title-group">
          <CalendarDays size={18} />
          <h2 className="section-title">{t.calendar.title}</h2>
          {!isMobile && (
            <span className="section-subtitle">{t.calendar.subtitle}</span>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-sm"
            id="btn-export-ics-calendar"
            onClick={onExportIcs}
          >
            <CalendarPlus size={13} />{' '}
            {isMobile ? t.calendar.exportIcsMobile : t.calendar.exportIcsDesktop}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            id="btn-add-activity-calendar"
            onClick={() => onAddActivityOnDate(selectedISO)}
          >
            <Plus size={13} /> {t.calendar.addActivity}
          </button>
        </div>
      </div>

      <div className="calendar-shell">
        <div className="calendar-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <strong style={{ fontSize: 15 }}>{monthLabel}</strong>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className="btn btn-sm"
                aria-label={t.calendar.prevMonthAria}
                onClick={handlePrevMonth}
              >
                <ChevronLeft size={14} />
              </button>
              <button type="button" className="btn btn-sm" onClick={handleJumpToday}>
                {t.common.today}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                aria-label={t.calendar.nextMonthAria}
                onClick={handleNextMonth}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 11 }}>
            <span className="badge urgency-High">{t.calendar.legendTask}</span>
            <span className="badge tag-amber">{t.calendar.legendExam}</span>
            <span className="badge tag-teal">{t.calendar.legendActivity}</span>
            <span className="badge tag-slate">{t.calendar.legendCareer}</span>
          </div>
        </div>

        <div className="calendar-weekdays">
          {WEEKDAYS_SUN_FIRST.map((w) => (
            <div key={w} className="calendar-weekday">
              {formatDayOfWeek(w, lang, isMobile)}
            </div>
          ))}
        </div>

        <div className={`calendar-days-grid ${isMobile ? 'calendar-mobile-dots' : ''}`}>
          {calendarCells.map((cell) => {
            const dayItems = entriesByDate.get(cell.iso) || [];
            const isToday = cell.iso === todayISO;
            const isSelected = cell.iso === selectedISO;

            return (
              <div
                key={cell.iso}
                className={`calendar-day-cell ${!cell.inCurrentMonth ? 'outside-month' : ''} ${
                  isSelected ? 'selected-day' : ''
                }`}
                onClick={() => setSelectedISO(cell.iso)}
              >
                {isMobile ? (
                  <>
                    <span className={`calendar-day-num ${isToday ? 'is-today' : ''}`}>
                      {cell.dayNum}
                    </span>
                    <div className="calendar-dots-row" aria-hidden="true">
                      {dayItems.slice(0, 4).map((ev) => (
                        <span
                          key={ev.id}
                          className={`calendar-event-dot dot-${ev.kind}`}
                        />
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span className={`calendar-day-num ${isToday ? 'is-today' : ''}`}>
                        {cell.dayNum}
                      </span>
                      {dayItems.length > 0 && (
                        <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                          {dayItems.length}
                        </span>
                      )}
                    </div>

                    {dayItems.slice(0, 3).map((ev) => (
                      <div
                        key={ev.id}
                        className={`cal-pill ${ev.badgeClass}`}
                        style={{ textDecoration: ev.done ? 'line-through' : 'none' }}
                        title={`${ev.title} — ${ev.meta}`}
                      >
                        {ev.title}
                      </div>
                    ))}
                    {dayItems.length > 3 && (
                      <span
                        style={{
                          fontSize: 10.5,
                          color: 'var(--text-muted)',
                          paddingLeft: 4,
                        }}
                      >
                        {t.calendar.moreCount(dayItems.length - 3)}
                      </span>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>

        {/* Selected Date Agenda Strip */}
        <div className="calendar-agenda-strip">
          <div className="calendar-agenda-header">
            <strong>
              {t.calendar.agendaTitle(formatShortDate(selectedISO, lang))}
            </strong>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onAddActivityOnDate(selectedISO)}
            >
              <Plus size={12} /> {t.calendar.addActivity}
            </button>
          </div>

          {selectedEntries.length === 0 ? (
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              {t.calendar.agendaEmpty}
            </div>
          ) : (
            <div className="calendar-agenda-list">
              {selectedEntries.map((ev) => (
                <div key={ev.id} className="calendar-agenda-item">
                  <div className="calendar-agenda-main">
                    <span className={`badge calendar-agenda-badge ${ev.badgeClass}`}>
                      {formatCalendarEntryKind(ev.kind, lang)}
                    </span>
                    <div className="calendar-agenda-content">
                      <div
                        className={`calendar-agenda-title ${ev.done ? 'is-done' : ''}`}
                      >
                        {ev.title}
                      </div>
                      <div className="calendar-agenda-meta">{ev.meta}</div>
                    </div>
                  </div>

                  {ev.kind === 'activity' && ev.rawActivity && (
                    <div className="calendar-agenda-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-label={t.calendar.editAria(ev.title)}
                        onClick={() => onEditActivity(ev.rawActivity!)}
                      >
                        <Pencil size={12} /> {t.common.edit}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onToggleActivityComplete(ev.id)}
                      >
                        <CheckSquare size={13} />
                        {ev.done ? t.common.done : t.common.markDone}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-label={t.calendar.deleteAria(ev.title)}
                        onClick={() => onDeleteActivity(ev.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
