import React, { useState } from 'react';
import { CalendarClock, List, LayoutGrid, MapPin, Pencil, Trash2 } from 'lucide-react';
import type { DayOfWeek, Subject, TimetableSlot } from '../types';
import { layoutDaySlotsIntoColumns, pluralize } from '../utils/academicMath';

interface TimetableSectionProps {
  slots: TimetableSlot[];
  subjects: Subject[];
  compact?: boolean;
  onEditSlotSubject: (slot: TimetableSlot) => void;
  onDeleteSlot: (id: string) => void;
}

const ALL_DAYS: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const START_HOUR = 8;
const END_HOUR = 21; // 08:00 to 21:00
const HOUR_HEIGHT = 56;

function timeToHours(t: string): number {
  const [h, m] = (t || '09:00').split(':').map(Number);
  return (h || 8) + (m || 0) / 60;
}

export const TimetableSection: React.FC<TimetableSectionProps> = ({
  slots,
  subjects,
  compact = false,
  onEditSlotSubject,
  onDeleteSlot,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

  const getSlotTagClass = (slot: TimetableSlot) => {
    const matched =
      subjects.find((s) => s.id === slot.subjectId) ||
      subjects.find((s) => s.code.toLowerCase() === slot.courseCode.toLowerCase());
    return `tag-${matched?.colorTag || 'sage'}`;
  };

  return (
    <section className="section-block" id="timetable-section">
      <div className="section-header">
        <div className="section-title-group">
          <CalendarClock size={18} />
          <h2 className="section-title">Semester Class Timetable</h2>
          <span className="badge badge-mono tag-ochre">
            {pluralize(slots.length, 'weekly session')}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div className="segmented-tabs" role="tablist" aria-label="Timetable view mode">
            <button
              type="button"
              id="tt-view-grid"
              className={`segmented-tab ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <LayoutGrid size={12} /> Grid
              </span>
            </button>
            <button
              type="button"
              id="tt-view-list"
              className={`segmented-tab ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <List size={12} /> List
              </span>
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'grid' ? (
        <div className="timetable-wrapper">
          <div
            className="timetable-grid"
            style={{
              gridTemplateColumns: `60px repeat(${ALL_DAYS.length}, minmax(108px, 1fr))`,
            }}
          >
            <div className="tt-header-cell">Time</div>
            {ALL_DAYS.map((day) => (
              <div key={day} className="tt-header-cell">
                {day}
              </div>
            ))}

            <div className="tt-time-col">
              {hours.map((hr) => (
                <div
                  key={hr}
                  className="tt-time-label"
                  style={{ height: compact ? 48 : HOUR_HEIGHT }}
                >
                  {String(hr).padStart(2, '0')}:00
                </div>
              ))}
            </div>

            {ALL_DAYS.map((day) => {
              const rowHeight = compact ? 48 : HOUR_HEIGHT;
              const daySlots = slots.filter((s) => s.day === day);
              const positionedSlots = layoutDaySlotsIntoColumns(daySlots);

              return (
                <div
                  key={day}
                  className="tt-day-col"
                  style={{
                    height: hours.length * rowHeight,
                    backgroundSize: `100% ${rowHeight}px`,
                  }}
                >
                  {positionedSlots.map(({ slot, colIndex, totalCols }) => {
                    const startH = Math.max(START_HOUR, timeToHours(slot.startTime));
                    const endH = Math.min(
                      END_HOUR,
                      Math.max(startH + 0.75, timeToHours(slot.endTime)),
                    );
                    const top = (startH - START_HOUR) * rowHeight + 2;
                    const height = Math.max(40, (endH - startH) * rowHeight - 4);
                    const venue = (slot.room || 'TBA').trim();

                    const colWidthPct = 100 / totalCols;
                    const leftCss = `calc(${colIndex * colWidthPct}% + 3px)`;
                    const widthCss = `calc(${colWidthPct}% - 6px)`;

                    return (
                      <div
                        key={slot.id}
                        className={`tt-slot-card ${getSlotTagClass(slot)}`}
                        style={{
                          top,
                          height,
                          left: leftCss,
                          right: 'auto',
                          width: widthCss,
                        }}
                        onClick={() => onEditSlotSubject(slot)}
                        title={`${slot.courseCode} — ${slot.courseTitle} (${slot.startTime}–${slot.endTime}, Venue: ${venue}). Click to edit subject & schedule.`}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 3 }}>
                          <span className="tt-slot-code">{slot.courseCode}</span>
                          {totalCols === 1 && (
                            <span style={{ fontSize: 9.5, opacity: 0.82 }}>
                              {slot.sessionType}
                            </span>
                          )}
                        </div>
                        {!compact && totalCols === 1 && (
                          <div className="tt-slot-title">{slot.courseTitle}</div>
                        )}
                        <div className="tt-slot-meta">
                          {slot.startTime}–{slot.endTime}
                        </div>
                        <div
                          className="tt-slot-meta"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 2,
                            fontWeight: 500,
                          }}
                        >
                          <MapPin size={9} />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {venue}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="db-container">
          <div className="table-scroll">
            <table className="notion-table">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Time</th>
                  <th>Subject</th>
                  <th>Session</th>
                  <th>Venue</th>
                  <th style={{ width: 84 }}></th>
                </tr>
              </thead>
              <tbody>
                {slots.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="empty-state">
                      No class sessions scheduled yet. Use &ldquo;Add Subject&rdquo; (or edit any subject) to add weekly class times and venues.
                    </td>
                  </tr>
                ) : (
                  [...slots]
                    .sort((a, b) => {
                      const dDiff = ALL_DAYS.indexOf(a.day) - ALL_DAYS.indexOf(b.day);
                      return dDiff !== 0 ? dDiff : a.startTime.localeCompare(b.startTime);
                    })
                    .map((slot) => (
                      <tr key={slot.id}>
                        <td>
                          <strong>{slot.day}</strong>
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>
                          {slot.startTime} – {slot.endTime}
                        </td>
                        <td>
                          <span
                            className={`badge badge-mono ${getSlotTagClass(slot)}`}
                            style={{ marginRight: 8 }}
                          >
                            {slot.courseCode}
                          </span>
                          <span>{slot.courseTitle}</span>
                        </td>
                        <td>
                          <span className="badge status-Not-Started">{slot.sessionType}</span>
                        </td>
                        <td>{(slot.room || 'TBA').trim()}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              aria-label={`Edit ${slot.courseCode} schedule`}
                              onClick={() => onEditSlotSubject(slot)}
                            >
                              <Pencil size={12} /> Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              aria-label={`Delete ${slot.courseCode} session`}
                              onClick={() => onDeleteSlot(slot.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
