import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CalendarPlus,
  ClipboardList,
  ExternalLink,
  Filter,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import type {
  AssignmentItem,
  AssignmentStatus,
  Subject,
  UrgencyLevel,
} from '../types';
import { computeTimeRemaining, formatShortDate } from '../utils/academicMath';
import { useIsMobile } from '../utils/useIsMobile';
import { getAssignmentCalendarSyncState } from '../services/googleCalendarSync';

interface AssignmentsDatabaseProps {
  assignments: AssignmentItem[];
  subjects: Subject[];
  now: Date;
  onAddAssignment: () => void;
  onEditAssignment: (item: AssignmentItem) => void;
  onUpdateAssignment: (id: string, patch: Partial<AssignmentItem>) => void;
  onDeleteAssignment: (id: string) => void;
  onSyncAssignmentsToCalendar: (items: AssignmentItem[]) => void;
}

const STATUS_OPTIONS: AssignmentStatus[] = [
  'Not Started',
  'In Progress',
  'Review',
  'Submitted',
];

const URGENCY_OPTIONS: UrgencyLevel[] = ['Low', 'Medium', 'High'];

export const AssignmentsDatabase: React.FC<AssignmentsDatabaseProps> = ({
  assignments,
  subjects,
  now,
  onAddAssignment,
  onEditAssignment,
  onUpdateAssignment,
  onDeleteAssignment,
  onSyncAssignmentsToCalendar,
}) => {
  const isMobile = useIsMobile();
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [urgencyFilter, setUrgencyFilter] = useState('ALL');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeFilterCount =
    (subjectFilter !== 'ALL' ? 1 : 0) +
    (statusFilter !== 'ALL' ? 1 : 0) +
    (urgencyFilter !== 'ALL' ? 1 : 0);

  const filtered = useMemo(() => {
    return [...assignments]
      .filter((a) => {
        if (subjectFilter !== 'ALL' && a.subjectId !== subjectFilter) return false;
        if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
        if (urgencyFilter !== 'ALL' && a.urgency !== urgencyFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          const sub = subjects.find((s) => s.id === a.subjectId);
          const hay =
            `${a.title} ${a.workType} ${sub?.code || ''} ${sub?.name || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'Submitted' && b.status !== 'Submitted') return 1;
        if (a.status !== 'Submitted' && b.status === 'Submitted') return -1;
        return a.pushDate.localeCompare(b.pushDate);
      });
  }, [assignments, subjects, search, subjectFilter, statusFilter, urgencyFilter]);

  const syncableOpenAssignments = useMemo(
    () => assignments.filter((a) => a.status !== 'Submitted' && Boolean(a.pushDate)),
    [assignments],
  );

  return (
    <section className="section-block" id="assignments-db-section">
      <div className="section-header">
        <div className="section-title-group">
          <ClipboardList size={18} />
          <h2 className="section-title">Assignments & Projects</h2>
          <span className="badge badge-mono tag-ochre">
            {assignments.filter((a) => a.status !== 'Submitted').length} active
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {syncableOpenAssignments.length > 0 && (
            <button
              type="button"
              className="btn btn-sm"
              id="btn-sync-assignments-gcal"
              title="Adds 1-week, 3-day & 1-day Google Calendar reminders"
              onClick={() => onSyncAssignmentsToCalendar(syncableOpenAssignments)}
            >
              <CalendarPlus size={13} />{' '}
              {isMobile ? 'Sync Deadlines' : 'Sync Deadlines to Google Calendar'}
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm btn-primary"
            id="btn-add-assignment-db"
            onClick={onAddAssignment}
          >
            <Plus size={13} /> Add Assignment
          </button>
        </div>
      </div>

      {isMobile ? (
        <div className="mobile-section-body">
          <div className="mobile-filter-bar">
            <input
              type="search"
              id="assignments-search-input"
              className="input-control"
              style={{ flex: 1 }}
              placeholder="Search tasks or course..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button
              type="button"
              id="btn-toggle-assignment-filters"
              className={`btn btn-sm ${activeFilterCount > 0 ? 'btn-primary' : ''}`}
              onClick={() => setMobileFiltersOpen((v) => !v)}
            >
              <Filter size={13} />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>
          </div>

          {mobileFiltersOpen && (
            <div className="mobile-filter-drawer">
              <select
                id="assignments-subject-filter"
                className="select-control"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
              >
                <option value="ALL">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <select
                  id="assignments-urgency-filter"
                  className="select-control"
                  value={urgencyFilter}
                  onChange={(e) => setUrgencyFilter(e.target.value)}
                >
                  <option value="ALL">All Urgencies</option>
                  {URGENCY_OPTIONS.map((u) => (
                    <option key={u} value={u}>
                      Urgency: {u}
                    </option>
                  ))}
                </select>

                <select
                  id="assignments-status-filter"
                  className="select-control"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="ALL">All Statuses</option>
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="db-container empty-state">
              No matching assignments or projects found.
            </div>
          ) : (
            <div className="mobile-cards-list">
              {filtered.map((item) => {
                const sub = subjects.find((s) => s.id === item.subjectId);
                const countdown = computeTimeRemaining(
                  item.pushDate,
                  item.dueTime,
                  item.status === 'Submitted',
                  now,
                );
                const countdownClass =
                  countdown.tone === 'overdue' || countdown.tone === 'urgent'
                    ? 'urgency-High'
                    : countdown.tone === 'soon'
                      ? 'urgency-Medium'
                      : countdown.tone === 'done'
                        ? 'status-Submitted'
                        : 'status-Not-Started';

                return (
                  <article key={item.id} className="mobile-record-card">
                    <div className="mobile-record-top">
                      <div className="mobile-record-badges">
                        {sub ? (
                          <span className={`badge badge-mono tag-${sub.colorTag}`}>
                            {sub.code}
                          </span>
                        ) : (
                          <span className="badge status-Not-Started">Unassigned</span>
                        )}
                        <span className="badge status-Not-Started">
                          {item.workType === 'Group' ? (
                            <Users size={11} />
                          ) : (
                            <User size={11} />
                          )}
                          {item.workType}
                        </span>
                        <span className={`badge badge-mono ${countdownClass}`}>
                          {countdown.label}
                        </span>
                      </div>

                      <div className="row-actions-compact">
                        {item.pushDate && (() => {
                          const syncState = getAssignmentCalendarSyncState(item, sub);
                          return (
                            <button
                              type="button"
                              className={`btn btn-ghost btn-sm icon-only-btn ${
                                syncState === 'synced'
                                  ? 'gcal-btn-synced'
                                  : syncState === 'needs_update'
                                    ? 'gcal-btn-update'
                                    : ''
                              }`}
                              aria-label={`Sync ${item.title} to Google Calendar`}
                              title="Add or update deadline in Google Calendar (1w, 3d, 1d reminders)"
                              onClick={() => onSyncAssignmentsToCalendar([item])}
                            >
                              {syncState === 'synced' ? (
                                <CalendarCheck2 size={14} />
                              ) : syncState === 'needs_update' ? (
                                <RefreshCw size={14} />
                              ) : (
                                <CalendarPlus size={14} />
                              )}
                            </button>
                          );
                        })()}
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm icon-only-btn"
                          aria-label={`Edit ${item.title}`}
                          onClick={() => onEditAssignment(item)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm icon-only-btn"
                          aria-label={`Delete ${item.title}`}
                          onClick={() => onDeleteAssignment(item.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="mobile-record-title">{item.title}</div>

                    <div className="mobile-record-sub">
                      <span>Due {formatShortDate(item.pushDate)}</span>
                      <span>·</span>
                      <span>Posted {formatShortDate(item.postDate)}</span>
                    </div>

                    <div className="mobile-record-controls">
                      <label className="mobile-control-field">
                        <span>Status</span>
                        <select
                          aria-label={`Status for ${item.title}`}
                          className={`select-control status-${item.status.replace(/\s+/g, '-')}`}
                          value={item.status}
                          onChange={(e) =>
                            onUpdateAssignment(item.id, {
                              status: e.target.value as AssignmentStatus,
                            })
                          }
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="mobile-control-field">
                        <span>Urgency</span>
                        <select
                          aria-label={`Urgency for ${item.title}`}
                          className={`select-control urgency-${item.urgency}`}
                          value={item.urgency}
                          onChange={(e) =>
                            onUpdateAssignment(item.id, {
                              urgency: e.target.value as UrgencyLevel,
                            })
                          }
                        >
                          {URGENCY_OPTIONS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="mobile-grade-strip">
                      <div className="mobile-grade-item">
                        <span>Weight</span>
                        <div className="mobile-grade-inputs">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={0.5}
                            aria-label={`Score weight for ${item.title}`}
                            className="inline-number-input"
                            style={{ width: 54 }}
                            value={item.scoreWeight}
                            onChange={(e) =>
                              onUpdateAssignment(item.id, {
                                scoreWeight: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                          />
                          <span>%</span>
                        </div>
                      </div>

                      <div className="mobile-grade-item">
                        <span>Score</span>
                        <div className="mobile-grade-inputs">
                          <input
                            type="number"
                            min={0}
                            step={0.5}
                            placeholder="—"
                            aria-label={`Earned score for ${item.title}`}
                            className="inline-number-input"
                            style={{ width: 54 }}
                            value={item.earnedScore ?? ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              onUpdateAssignment(item.id, {
                                earnedScore:
                                  val === '' ? null : Math.max(0, Number(val)),
                              });
                            }}
                          />
                          <span>/</span>
                          <input
                            type="number"
                            min={1}
                            step={1}
                            aria-label={`Max score for ${item.title}`}
                            className="inline-number-input"
                            style={{ width: 52 }}
                            value={item.maxScore}
                            onChange={(e) =>
                              onUpdateAssignment(item.id, {
                                maxScore: Math.max(1, Number(e.target.value) || 100),
                              })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="db-container">
          <div className="db-toolbar">
            <div className="db-filters">
              <input
                type="search"
                id="assignments-search-input"
                className="input-control"
                placeholder="Filter assignments or course..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ minWidth: 185 }}
              />

              <select
                id="assignments-subject-filter"
                className="select-control"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
              >
                <option value="ALL">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code}
                  </option>
                ))}
              </select>

              <select
                id="assignments-urgency-filter"
                className="select-control"
                value={urgencyFilter}
                onChange={(e) => setUrgencyFilter(e.target.value)}
              >
                <option value="ALL">All Urgencies</option>
                {URGENCY_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    Urgency: {u}
                  </option>
                ))}
              </select>

              <select
                id="assignments-status-filter"
                className="select-control"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Click Weight or Score / Max directly in the table to edit inline.
            </span>
          </div>

          <div className="table-scroll">
            <table className="notion-table notion-table-compact">
              <thead>
                <tr>
                  <th>Assignment / Project</th>
                  <th>Type</th>
                  <th>Subject</th>
                  <th>Post Date</th>
                  <th>Due Date</th>
                  <th>Time Remaining</th>
                  <th>Urgency</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Weight</th>
                  <th style={{ textAlign: 'right' }}>Score</th>
                  <th>Calendar</th>
                  <th style={{ width: 58 }}></th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="empty-state">
                      No matching assignments or projects found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => {
                    const sub = subjects.find((s) => s.id === item.subjectId);
                    const countdown = computeTimeRemaining(
                      item.pushDate,
                      item.dueTime,
                      item.status === 'Submitted',
                      now,
                    );
                    const syncState = getAssignmentCalendarSyncState(item, sub);

                    const countdownClass =
                      countdown.tone === 'overdue' || countdown.tone === 'urgent'
                        ? 'urgency-High'
                        : countdown.tone === 'soon'
                          ? 'urgency-Medium'
                          : countdown.tone === 'done'
                            ? 'status-Submitted'
                            : 'status-Not-Started';

                    return (
                      <tr key={item.id}>
                        <td className="cell-wrap-title">{item.title}</td>
                        <td>
                          <span className="badge status-Not-Started">
                            {item.workType === 'Group' ? (
                              <Users size={11} />
                            ) : (
                              <User size={11} />
                            )}
                            {item.workType}
                          </span>
                        </td>
                        <td>
                          {sub ? (
                            <span className={`badge badge-mono tag-${sub.colorTag}`}>
                              {sub.code}
                            </span>
                          ) : (
                            <span className="badge status-Not-Started">Unassigned</span>
                          )}
                        </td>
                        <td
                          style={{
                            whiteSpace: 'nowrap',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {formatShortDate(item.postDate)}
                        </td>
                        <td style={{ whiteSpace: 'nowrap', fontWeight: 500 }}>
                          {formatShortDate(item.pushDate)}
                        </td>
                        <td>
                          <span className={`badge badge-mono ${countdownClass}`}>
                            {countdown.label}
                          </span>
                        </td>
                        <td>
                          <select
                            aria-label={`Urgency for ${item.title}`}
                            className={`inline-select urgency-${item.urgency}`}
                            value={item.urgency}
                            onChange={(e) =>
                              onUpdateAssignment(item.id, {
                                urgency: e.target.value as UrgencyLevel,
                              })
                            }
                          >
                            {URGENCY_OPTIONS.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <select
                            aria-label={`Status for ${item.title}`}
                            className={`inline-select status-${item.status.replace(/\s+/g, '-')}`}
                            value={item.status}
                            onChange={(e) =>
                              onUpdateAssignment(item.id, {
                                status: e.target.value as AssignmentStatus,
                              })
                            }
                          >
                            {STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={0.5}
                            aria-label={`Score weight for ${item.title}`}
                            className="inline-number-input inline-num-compact"
                            value={item.scoreWeight}
                            onChange={(e) =>
                              onUpdateAssignment(item.id, {
                                scoreWeight: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                          />
                          <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                            %
                          </span>
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <input
                            type="number"
                            min={0}
                            step={0.5}
                            placeholder="—"
                            aria-label={`Earned score for ${item.title}`}
                            className="inline-number-input inline-num-compact"
                            value={item.earnedScore ?? ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              onUpdateAssignment(item.id, {
                                earnedScore:
                                  val === '' ? null : Math.max(0, Number(val)),
                              });
                            }}
                          />
                          <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                            /
                          </span>
                          <input
                            type="number"
                            min={1}
                            step={1}
                            aria-label={`Max score for ${item.title}`}
                            className="inline-number-input inline-num-max"
                            value={item.maxScore}
                            onChange={(e) =>
                              onUpdateAssignment(item.id, {
                                maxScore: Math.max(1, Number(e.target.value) || 100),
                              })
                            }
                          />
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <div className="gcal-cell-group">
                            <button
                              type="button"
                              className={`btn btn-sm gcal-action-btn ${
                                syncState === 'synced'
                                  ? 'gcal-btn-synced'
                                  : syncState === 'needs_update'
                                    ? 'gcal-btn-update'
                                    : ''
                              }`}
                              disabled={!item.pushDate}
                              onClick={() => onSyncAssignmentsToCalendar([item])}
                              title="Add or update deadline in Google Calendar (1w, 3d, 1d reminders)"
                            >
                              {syncState === 'synced' ? (
                                <>
                                  <CalendarCheck2 size={11} /> Synced
                                </>
                              ) : syncState === 'needs_update' ? (
                                <>
                                  <RefreshCw size={11} /> Update
                                </>
                              ) : (
                                <>
                                  <CalendarPlus size={11} /> GCal
                                </>
                              )}
                            </button>
                            {item.googleCalendarHtmlLink && (
                              <a
                                href={item.googleCalendarHtmlLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-ghost btn-sm icon-only-btn"
                                aria-label={`Open ${item.title} in Google Calendar`}
                                title="Open in Google Calendar"
                              >
                                <ExternalLink size={11} />
                              </a>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="row-actions-compact">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm icon-only-btn"
                              aria-label={`Edit ${item.title}`}
                              onClick={() => onEditAssignment(item)}
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm icon-only-btn"
                              aria-label={`Delete ${item.title}`}
                              onClick={() => onDeleteAssignment(item.id)}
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
