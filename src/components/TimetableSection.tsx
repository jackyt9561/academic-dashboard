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
import { layoutDaySlotsIntoColumns } from '../utils/academicMath';
import { useIsMobile } from '../utils/useIsMobile';
import { GoogleAuthorizeButton } from '../services/googleAuth';
import { getTimetableSlotSyncState } from '../services/googleCalendarSync';
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatDayOfWeek,
  formatSessionType,
  formatWeeklySessionsCount,
} from '../i18n/translations';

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
  const { lang, t } = useLanguage();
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
          <h2 className="section-title">{t.timetable.title}</h2>
          <span className="badge badge-mono tag-ochre">
            {formatWeeklySessionsCount(slots.length, lang)}
          </span>
          {linkedCount > 0 && (
            <span
              className={`badge badge-mono ${
                needsPushCount > 0 ? 'tag-amber' : 'status-Submitted'
              }`}
              title={t.timetable.gcalBadgeTitle}
            >
              {needsPushCount > 0
                ? t.timetable.gcalBadgeChanged(linkedCount, slots.length, needsPushCount)
                : t.timetable.gcalBadgeSynced(linkedCount, slots.length)}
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
                    ? t.common.checking
                    : isMobile
                      ? t.timetable.syncMobile
                      : t.timetable.twoWaySyncDesktop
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
                title={t.timetable.syncBtnTitle}
              >
                {isCheckingCalendarSync ? (
                  <Loader2 size={13} />
                ) : (
                  <RefreshCw size={13} />
                )}{' '}
                {isCheckingCalendarSync
                  ? t.common.checking
                  : isMobile
                    ? t.timetable.twoWaySyncMobile
                    : t.timetable.twoWaySyncDesktop}
              </button>
            ))}

          {isMobile ? (
            <div
              className="segmented-tabs"
              role="tablist"
              aria-label={t.timetable.mobileViewAria}
            >
              <button
                type="button"
                id="tt-mobile-days"
                className={`segmented-tab ${mobileViewMode === 'days' ? 'active' : ''}`}
                onClick={() => setMobileViewMode('days')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <List size={12} /> {t.timetable.dayCards}
                </span>
              </button>
              <button
                type="button"
                id="tt-view-grid"
                className={`segmented-tab ${mobileViewMode === 'grid' ? 'active' : ''}`}
                onClick={() => setMobileViewMode('grid')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <LayoutGrid size={12} /> {t.timetable.fullGrid}
                </span>
              </button>
            </div>
          ) : (
            <div
              className="segmented-tabs"
              role="tablist"
              aria-label={t.timetable.desktopViewAria}
            >
              <button
                type="button"
                id="tt-view-grid"
                className={`segmented-tab ${desktopViewMode === 'grid' ? 'active' : ''}`}
                onClick={() => setDesktopViewMode('grid')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <LayoutGrid size={12} /> {t.timetable.grid}
                </span>
              </button>
              <button
                type="button"
                id="tt-view-list"
                className={`segmented-tab ${desktopViewMode === 'list' ? 'active' : ''}`}
                onClick={() => setDesktopViewMode('list')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <List size={12} /> {t.timetable.list}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {isMobile && mobileViewMode === 'days' ? (
        <div className="mobile-section-body">
          <div
            className="mobile-pill-scroll"
            role="tablist"
            aria-label={t.timetable.filterByDayAria}
          >
            <button
              type="button"
              className={`mobile-filter-chip ${selectedDay === 'ALL' ? 'active' : ''}`}
              onClick={() => setSelectedDay('ALL')}
            >
              {t.timetable.allDays(slots.length)}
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
                  {formatDayOfWeek(day, lang)}
                  {count > 0 ? ` (${count})` : ''}
                </button>
              );
            })}
          </div>

          {sortedMobileSlots.length === 0 ? (
            <div className="db-container empty-state">
              {slots.length === 0
                ? t.timetable.emptyAll
                : t.timetable.emptyDay(
                    selectedDay === 'ALL' ? '' : formatDayOfWeek(selectedDay, lang),
                  )}
            </div>
          ) : (
            <div className="mobile-cards-list">
              {sortedMobileSlots.map((slot) => {
                const venue = (slot.room || t.common.tba).trim();
                const syncState = getTimetableSlotSyncState(slot, findSlotSubject(slot));
                return (
                  <article key={slot.id} className="mobile-record-card">
                    <div className="mobile-record-top">
                      <div className="mobile-record-badges">
                        <span className={`badge badge-mono ${getSlotTagClass(slot)}`}>
                          {formatDayOfWeek(slot.day, lang)} · {slot.courseCode}
                        </span>
                        <span className="badge status-Not-Started">
                          {formatSessionType(slot.sessionType, lang)}
                        </span>
                        {syncState !== 'unsynced' && (
                          <span
                            className={`badge ${
                              syncState === 'synced' ? 'status-Submitted' : 'tag-amber'
                            }`}
                          >
                            {syncState === 'synced'
                              ? t.timetable.badgeSynced
                              : t.timetable.badgeChanged}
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
                          aria-label={t.timetable.syncSlotAria(slot.courseCode)}
                          title={t.timetable.syncSlotTitle}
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
                          aria-label={t.timetable.editSlotAria(slot.courseCode)}
                          onClick={() => onEditSlotSubject(slot)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm icon-only-btn"
                          aria-label={t.timetable.deleteSlotAria(slot.courseCode)}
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
            <div className="tt-header-cell">{t.timetable.timeHeader}</div>
            {ALL_DAYS.map((day) => (
              <div key={day} className="tt-header-cell">
                {formatDayOfWeek(day, lang)}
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
                    const venue = (slot.room || t.common.tba).trim();

                    const colWidthPct = 100 / totalCols;
                    const leftCss = `calc(${colIndex * colWidthPct}% + 3px)`;
                    const widthCss = `calc(${colWidthPct}% - 6px)`;
                    const syncState = getTimetableSlotSyncState(slot, findSlotSubject(slot));
                    const syncNote =
                      syncState === 'synced'
                        ? t.timetable.slotTooltipSynced
                        : syncState === 'needs_push'
                          ? t.timetable.slotTooltipPending
                          : '';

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
                        title={t.timetable.slotTitleTooltip(
                          slot.courseCode,
                          slot.courseTitle,
                          slot.startTime,
                          slot.endTime,
                          venue,
                          syncNote,
                        )}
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
                                    ? t.timetable.pendingGcalAria
                                    : t.timetable.syncedGcalAria
                                }
                              />
                            )}
                            {slot.courseCode}
                          </span>
                          {totalCols === 1 && (
                            <span style={{ fontSize: 9.5, opacity: 0.82 }}>
                              {formatSessionType(slot.sessionType, lang)}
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
                  <th>{t.timetable.colDay}</th>
                  <th>{t.timetable.colTime}</th>
                  <th>{t.timetable.colSubject}</th>
                  <th>{t.timetable.colSession}</th>
                  <th>{t.timetable.colVenue}</th>
                  <th>{t.timetable.colGcal}</th>
                  <th style={{ width: 84 }}></th>
                </tr>
              </thead>
              <tbody>
                {slots.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty-state">
                      {t.timetable.emptyAll}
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
                            <strong>{formatDayOfWeek(slot.day, lang)}</strong>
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
                              {formatSessionType(slot.sessionType, lang)}
                            </span>
                          </td>
                          <td>{(slot.room || t.common.tba).trim()}</td>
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
                              title={t.timetable.syncSlotTitle}
                            >
                              {syncState === 'synced' ? (
                                <>
                                  <CalendarCheck2 size={11} />{' '}
                                  {t.timetable.listSynced}
                                </>
                              ) : syncState === 'needs_push' ? (
                                <>
                                  <RefreshCw size={11} />{' '}
                                  {t.timetable.listNeedsSync}
                                </>
                              ) : (
                                <>
                                  <CalendarPlus size={11} />{' '}
                                  {t.timetable.listAddToGcal}
                                </>
                              )}
                            </button>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 4 }}>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                aria-label={t.timetable.editSlotAria(slot.courseCode)}
                                onClick={() => onEditSlotSubject(slot)}
                              >
                                <Pencil size={12} /> {t.common.edit}
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                aria-label={t.timetable.deleteSlotAria(slot.courseCode)}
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
