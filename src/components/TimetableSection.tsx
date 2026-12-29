import React, { useState } from 'react';
import {
  CalendarCheck2,
  CalendarClock,
  CalendarPlus,
  Clock,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { DayOfWeek, Subject, TimetableSlot } from '../types';
import { layoutDaySlotsIntoColumns, pluralize } from '../utils/academicMath';
import { useIsMobile } from '../utils/useIsMobile';
import { GoogleAuthorizeButton } from '../services/googleAuth';
import { getTimetableSlotSyncState } from '../services/googleCalendarSync';

interface TimetableSectionProps {
  slots: TimetableSlot[];
  subjects: Subject[];
  compact?: boolean;
  calendarConnected: boolean;
  isCheckingCalendarSync: boolean;
  onEditSlotSubject: (slot: TimetableSlot) => void;
  onDeleteSlot: (id: string) => void;
  onSyncAllTimetableWithCalendar: () => void;
  onSyncSingleSlotWithCalendar: (slot: TimetableSlot) => void;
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
  calendarConnected,
  isCheckingCalendarSync,
  onEditSlotSubject,
  onDeleteSlot,
  onSyncAllTimetableWithCalendar,
  onSyncSingleSlotWithCalendar,
}) => {
  const isMobile = useIsMobile();
  const [desktopViewMode, setDesktopViewMode] = useState<'grid' | 'list'>('grid');
  const [mobileViewMode, setMobileViewMode] = useState<'days' | 'grid'>('days');
  const [selectedDay, setSelectedDay] = useState<'ALL' | DayOfWeek>('ALL');

  const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

  const findSlotSubject = (slot: TimetableSlot) =>
    subjects.find((s) => s.id === slot.subjectId) ||
    subjects.find((s) => s.code.toLowerCase() === slot.courseCode.toLowerCase());

  const getSlotTagClass = (slot: TimetableSlot) => {
    const matched = findSlotSubject(slot);
    return `tag-${matched?.colorTag || 'sage'}`;
  };

  const linkedCount = slots.filter((s) => Boolean(s.googleCalendarEventId)).length;
  const needsPushCount = slots.filter(
    (s) => getTimetableSlotSyncState(s, findSlotSubject(s)) === 'needs_push',
  ).length;

  const showGrid = isMobile ? mobileViewMode === 'grid' : desktopViewMode === 'grid';

  const sortedMobileSlots = [...slots]
    .filter((s) => selectedDay === 'ALL' || s.day === selectedDay)
    .sort((a, b) => {
      const dDiff = ALL_DAYS.indexOf(a.day) - ALL_DAYS.indexOf(b.day);
      return dDiff !== 0 ? dDiff : a.startTime.localeCompare(b.startTime);
    });

  return (
    <section className="section-block" id="timetable-section">
      <div className="section-header">
        <div className="section-title-group">
          <CalendarClock size={18} />
          <h2 className="section-title">Semester Class Timetable</h2>
          <span className="badge badge-mono tag-ochre">
            {pluralize(slots.length, 'weekly session')}
          </span>
          {linkedCount > 0 && (
            <span
              className={`badge badge-mono ${
                needsPushCount > 0 ? 'tag-amber' : 'status-Submitted'
              }`}
              title="Two-way synced with Google Calendar (name, venue, time & details)"
            >
              {needsPushCount > 0
                ? `${linkedCount}/${slots.length} GCal · ${needsPushCount} changed`
                : `${linkedCount}/${slots.length} GCal synced`}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {slots.length > 0 &&
            (!calendarConnected && linkedCount === 0 ? (
              <GoogleAuthorizeButton
                id="btn-timetable-gcal-sync"
                size="sm"
                disabled={isCheckingCalendarSync}
                label={
                  isCheckingCalendarSync
                    ? 'Checking...'
                    : isMobile
                      ? 'Sync GCal'
                      : 'Two-Way Sync Google Calendar'
                }
                onClick={onSyncAllTimetableWithCalendar}
              />
            ) : (
              <button
                type="button"
                id="btn-timetable-gcal-sync"
                className="btn btn-sm"
                disabled={isCheckingCalendarSync}
                onClick={onSyncAllTimetableWithCalendar}
                title="Pull edits from Google Calendar and push local changes"
              >
                {isCheckingCalendarSync ? (
                  <Loader2 size={13} />
                ) : (
                  <RefreshCw size={13} />
                )}{' '}
                {isCheckingCalendarSync
                  ? 'Checking...'
                  : isMobile
                    ? 'Two-Way Sync'
                    : 'Two-Way Sync Google Calendar'}
              </button>
            ))}

          {isMobile ? (
            <div className="segmented-tabs" role="tablist" aria-label="Mobile timetable view">
              <button
                type="button"
                id="tt-mobile-days"
                className={`segmented-tab ${mobileViewMode === 'days' ? 'active' : ''}`}
                onClick={() => setMobileViewMode('days')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <List size={12} /> Day Cards
                </span>
              </button>
              <button
                type="button"
                id="tt-view-grid"
                className={`segmented-tab ${mobileViewMode === 'grid' ? 'active' : ''}`}
                onClick={() => setMobileViewMode('grid')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <LayoutGrid size={12} /> Full Grid
                </span>
              </button>
            </div>
          ) : (
            <div className="segmented-tabs" role="tablist" aria-label="Timetable view mode">
              <button
                type="button"
                id="tt-view-grid"
                className={`segmented-tab ${desktopViewMode === 'grid' ? 'active' : ''}`}
                onClick={() => setDesktopViewMode('grid')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <LayoutGrid size={12} /> Grid
                </span>
              </button>
              <button
                type="button"
                id="tt-view-list"
                className={`segmented-tab ${desktopViewMode === 'list' ? 'active' : ''}`}
                onClick={() => setDesktopViewMode('list')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <List size={12} /> List
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {isMobile && mobileViewMode === 'days' ? (
        <div className="mobile-section-body">
          <div className="mobile-pill-scroll" role="tablist" aria-label="Filter by day">
            <button
              type="button"
              className={`mobile-filter-chip ${selectedDay === 'ALL' ? 'active' : ''}`}
              onClick={() => setSelectedDay('ALL')}
            >
              All ({slots.length})
            </button>
            {ALL_DAYS.map((day) => {
              const count = slots.filter((s) => s.day === day).length;
              return (
                <button
                  key={day}
                  type="button"
                  className={`mobile-filter-chip ${selectedDay === day ? 'active' : ''}`}
                  onClick={() => setSelectedDay(day)}
                >
                  {day}
                  {count > 0 ? ` (${count})` : ''}
                </button>
              );
            })}
          </div>

          {sortedMobileSlots.length === 0 ? (
            <div className="db-container empty-state">
              {slots.length === 0
                ? 'No class sessions scheduled yet. Add or edit a subject to set weekly class times and venues.'
                : `No classes scheduled on ${selectedDay}.`}
            </div>
          ) : (
            <div className="mobile-cards-list">
              {sortedMobileSlots.map((slot) => {
                const venue = (slot.room || 'TBA').trim();
                const syncState = getTimetableSlotSyncState(slot, findSlotSubject(slot));
                return (
                  <article key={slot.id} className="mobile-record-card">
                    <div className="mobile-record-top">
                      <div className="mobile-record-badges">
                        <span className={`badge badge-mono ${getSlotTagClass(slot)}`}>
                          {slot.day} · {slot.courseCode}
                        </span>
                        <span className="badge status-Not-Started">
                          {slot.sessionType}
                        </span>
                        {syncState !== 'unsynced' && (
                          <span
                            className={`badge ${
                              syncState === 'synced' ? 'status-Submitted' : 'tag-amber'
                            }`}
                          >
                            {syncState === 'synced' ? 'GCal' : 'Changed'}
                          </span>
                        )}
                      </div>

                      <div className="row-actions-compact">
                        <button
                          type="button"
                          className={`btn btn-ghost btn-sm icon-only-btn ${
                            syncState === 'synced'
                              ? 'gcal-btn-synced'
                              : syncState === 'needs_push'
                                ? 'gcal-btn-update'
                                : ''
                          }`}
                          aria-label={`Sync ${slot.courseCode} with Google Calendar`}
                          title="Sync this class session with Google Calendar"
                          onClick={() => onSyncSingleSlotWithCalendar(slot)}
                        >
                          {syncState === 'synced' ? (
                            <CalendarCheck2 size={14} />
                          ) : syncState === 'needs_push' ? (
                            <RefreshCw size={14} />
                          ) : (
                            <CalendarPlus size={14} />
                          )}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm icon-only-btn"
                          aria-label={`Edit ${slot.courseCode} schedule`}
                          onClick={() => onEditSlotSubject(slot)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm icon-only-btn"
                          aria-label={`Delete ${slot.courseCode} session`}
                          onClick={() => onDeleteSlot(slot.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="mobile-record-title">{slot.courseTitle}</div>

                    <div className="mobile-record-sub">
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 500,
                        }}
                      >
                        <Clock size={12} /> {slot.startTime} – {slot.endTime}
                      </span>
                      <span>·</span>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <MapPin size={12} /> {venue}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : showGrid ? (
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
                    const syncState = getTimetableSlotSyncState(slot, findSlotSubject(slot));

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
                        title={`${slot.courseCode} — ${slot.courseTitle} (${slot.startTime}–${slot.endTime}, Venue: ${venue})${
                          syncState === 'synced'
                            ? ' · Synced with Google Calendar'
                            : syncState === 'needs_push'
                              ? ' · Local changes pending Google Calendar sync'
                              : ''
                        }. Click to edit subject & schedule.`}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 3,
                          }}
                        >
                          <span className="tt-slot-code">
                            {syncState !== 'unsynced' && (
                              <span
                                className={`tt-gcal-dot ${
                                  syncState === 'needs_push' ? 'pending' : 'synced'
                                }`}
                                aria-label={
                                  syncState === 'needs_push'
                                    ? 'Pending Google Calendar sync'
                                    : 'Synced with Google Calendar'
                                }
                              />
                            )}
                            {slot.courseCode}
                          </span>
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
                          <span
                            style={{
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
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
                  <th>Google Calendar</th>
                  <th style={{ width: 84 }}></th>
                </tr>
              </thead>
              <tbody>
                {slots.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty-state">
                      No class sessions scheduled yet. Use &ldquo;Add Subject&rdquo; (or
                      edit any subject) to add weekly class times and venues.
                    </td>
                  </tr>
                ) : (
                  [...slots]
                    .sort((a, b) => {
                      const dDiff =
                        ALL_DAYS.indexOf(a.day) - ALL_DAYS.indexOf(b.day);
                      return dDiff !== 0
                        ? dDiff
                        : a.startTime.localeCompare(b.startTime);
                    })
                    .map((slot) => {
                      const syncState = getTimetableSlotSyncState(
                        slot,
                        findSlotSubject(slot),
                      );
                      return (
                        <tr key={slot.id}>
                          <td>
                            <strong>{slot.day}</strong>
                          </td>
                          <td
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontSize: 12.5,
                            }}
                          >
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
                            <span className="badge status-Not-Started">
                              {slot.sessionType}
                            </span>
                          </td>
                          <td>{(slot.room || 'TBA').trim()}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <button
                              type="button"
                              className={`btn btn-sm gcal-action-btn ${
                                syncState === 'synced'
                                  ? 'gcal-btn-synced'
                                  : syncState === 'needs_push'
                                    ? 'gcal-btn-update'
                                    : ''
                              }`}
                              onClick={() => onSyncSingleSlotWithCalendar(slot)}
                              title="Sync this class session two-way with Google Calendar"
                            >
                              {syncState === 'synced' ? (
                                <>
                                  <CalendarCheck2 size={11} /> Synced
                                </>
                              ) : syncState === 'needs_push' ? (
                                <>
                                  <RefreshCw size={11} /> Needs Sync
                                </>
                              ) : (
                                <>
                                  <CalendarPlus size={11} /> Add to GCal
                                </>
                              )}
                            </button>
                          </td>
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
                      );
                    })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
