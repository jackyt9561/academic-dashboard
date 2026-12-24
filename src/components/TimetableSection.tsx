import React, { useState } from 'react';
import { CalendarClock, Image as ImageIcon, List, LayoutGrid, Plus, Trash2, Upload } from 'lucide-react';
import type { DayOfWeek, Subject, TimetableSlot, UploadedTimetableRef } from '../types';

interface TimetableSectionProps {
  slots: TimetableSlot[];
  subjects: Subject[];
  uploadedRef?: UploadedTimetableRef | null;
  compact?: boolean;
  onOpenAddModal: (initialTab?: 'ai' | 'manual') => void;
  onEditSlot: (slot: TimetableSlot) => void;
  onDeleteSlot: (id: string) => void;
}

const DAYS: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const START_HOUR = 8;
const END_HOUR = 20; // 08:00 to 20:00
const HOUR_HEIGHT = 56;

function timeToHours(t: string): number {
  const [h, m] = (t || '09:00').split(':').map(Number);
  return (h || 8) + (m || 0) / 60;
}

export const TimetableSection: React.FC<TimetableSectionProps> = ({
  slots,
  subjects,
  uploadedRef,
  compact = false,
  onOpenAddModal,
  onEditSlot,
  onDeleteSlot,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showRefPreview, setShowRefPreview] = useState(false);

  const hasSunday = slots.some((s) => s.day === 'Sun');
  const visibleDays: DayOfWeek[] = hasSunday ? [...DAYS, 'Sun'] : DAYS;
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
          <span className="badge badge-mono tag-ochre">{slots.length} weekly sessions</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {uploadedRef && (
            <button
              type="button"
              className="btn btn-sm"
              id="btn-toggle-timetable-ref"
              onClick={() => setShowRefPreview((v) => !v)}
            >
              <ImageIcon size={13} />
              {showRefPreview ? 'Hide Source File' : `Source: ${uploadedRef.fileName}`}
            </button>
          )}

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

          <button
            type="button"
            className="btn btn-sm"
            id="btn-upload-timetable-inline"
            onClick={() => onOpenAddModal('ai')}
          >
            <Upload size={13} /> Upload Photo / PDF
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            id="btn-add-timetable-inline"
            onClick={() => onOpenAddModal('manual')}
          >
            <Plus size={13} /> Add Class
          </button>
        </div>
      </div>

      {showRefPreview && uploadedRef && (
        <div className="callout" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>Imported Timetable Source: {uploadedRef.fileName}</strong>
            <span style={{ fontSize: 11.5 }}>Imported {uploadedRef.importedAt}</span>
          </div>
          {uploadedRef.dataUrl && uploadedRef.mimeType.startsWith('image/') && (
            <img
              src={uploadedRef.dataUrl}
              alt="Uploaded timetable reference"
              style={{
                marginTop: 10,
                maxHeight: 280,
                maxWidth: '100%',
                borderRadius: 6,
                border: '1px solid var(--border-subtle)',
              }}
            />
          )}
        </div>
      )}

      {viewMode === 'grid' ? (
        <div className="timetable-wrapper">
          <div
            className="timetable-grid"
            style={{
              gridTemplateColumns: `68px repeat(${visibleDays.length}, minmax(132px, 1fr))`,
            }}
          >
            <div className="tt-header-cell">Time</div>
            {visibleDays.map((day) => (
              <div key={day} className="tt-header-cell">
                {day}
              </div>
            ))}

            <div className="tt-time-col">
              {hours.map((hr) => (
                <div
                  key={hr}
                  className="tt-time-label"
                  style={{ height: compact ? 46 : HOUR_HEIGHT }}
                >
                  {String(hr).padStart(2, '0')}:00
                </div>
              ))}
            </div>

            {visibleDays.map((day) => {
              const rowHeight = compact ? 46 : HOUR_HEIGHT;
              const daySlots = slots.filter((s) => s.day === day);
              return (
                <div
                  key={day}
                  className="tt-day-col"
                  style={{
                    height: hours.length * rowHeight,
                    backgroundSize: `100% ${rowHeight}px`,
                  }}
                >
                  {daySlots.map((slot) => {
                    const startH = Math.max(START_HOUR, timeToHours(slot.startTime));
                    const endH = Math.min(END_HOUR, Math.max(startH + 0.75, timeToHours(slot.endTime)));
                    const top = (startH - START_HOUR) * rowHeight + 2;
                    const height = Math.max(36, (endH - startH) * rowHeight - 4);

                    return (
                      <div
                        key={slot.id}
                        className={`tt-slot-card ${getSlotTagClass(slot)}`}
                        style={{ top, height }}
                        onClick={() => onEditSlot(slot)}
                        title={`${slot.courseCode} — ${slot.courseTitle} (${slot.startTime}–${slot.endTime}, ${slot.room})`}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}>
                          <span className="tt-slot-code">{slot.courseCode}</span>
                          <span style={{ fontSize: 10, opacity: 0.8 }}>{slot.sessionType}</span>
                        </div>
                        {!compact && <div className="tt-slot-title">{slot.courseTitle}</div>}
                        <div className="tt-slot-meta">
                          {slot.startTime}–{slot.endTime} · {slot.room}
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
                  <th>Course</th>
                  <th>Session</th>
                  <th>Room / Venue</th>
                  <th style={{ width: 72 }}></th>
                </tr>
              </thead>
              <tbody>
                {slots.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="empty-state">
                      No classes added yet. Click &ldquo;Upload Photo / PDF&rdquo; or &ldquo;Add Class&rdquo; to build your semester schedule.
                    </td>
                  </tr>
                ) : (
                  [...slots]
                    .sort((a, b) => {
                      const dDiff = visibleDays.indexOf(a.day) - visibleDays.indexOf(b.day);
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
                          <span className={`badge badge-mono ${getSlotTagClass(slot)}`} style={{ marginRight: 8 }}>
                            {slot.courseCode}
                          </span>
                          <span>{slot.courseTitle}</span>
                        </td>
                        <td>
                          <span className="badge status-Not-Started">{slot.sessionType}</span>
                        </td>
                        <td>{slot.room}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => onEditSlot(slot)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              aria-label={`Delete ${slot.courseCode}`}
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
