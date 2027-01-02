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
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatAssignmentStatus,
  formatUrgency,
  formatWorkType,
} from '../i18n/translations';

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
  const { lang, t } = useLanguage();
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
            `${a.title} ${a.workType} ${formatWorkType(a.workType, lang)} ${sub?.code || ''} ${sub?.name || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'Submitted' && b.status !== 'Submitted') return 1;
        if (a.status !== 'Submitted' && b.status === 'Submitted') return -1;
        return a.pushDate.localeCompare(b.pushDate);
      });
  }, [assignments, subjects, search, subjectFilter, statusFilter, urgencyFilter, lang]);

  const syncableOpenAssignments = useMemo(
    () => assignments.filter((a) => a.status !== 'Submitted' && Boolean(a.pushDate)),
    [assignments],
  );

  return (
    <section className="section-block" id="assignments-db-section">
      <div className="section-header">
        <div className="section-title-group">
          <ClipboardList size={18} />
          <h2 className="section-title">{t.assignments.title}</h2>
          <span className="badge badge-mono tag-ochre">
            {t.assignments.activeCount(
              assignments.filter((a) => a.status !== 'Submitted').length,
            )}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {syncableOpenAssignments.length > 0 && (
            <button
              type="button"
              className="btn btn-sm"
              id="btn-sync-assignments-gcal"
              title={t.assignments.syncDeadlinesTitle}
              onClick={() => onSyncAssignmentsToCalendar(syncableOpenAssignments)}
            >
              <CalendarPlus size={13} />{' '}
              {isMobile
                ? t.assignments.syncDeadlinesMobile
                : t.assignments.syncDeadlinesDesktop}
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm btn-primary"
            id="btn-add-assignment-db"
            onClick={onAddAssignment}
          >
            <Plus size={13} /> {t.assignments.addBtn}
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
              placeholder={t.assignments.searchMobile}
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
              {t.assignments.filtersBtn(activeFilterCount)}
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
                <option value="ALL">{t.common.allSubjects}</option>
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
                  <option value="ALL">{t.assignments.allUrgencies}</option>
                  {URGENCY_OPTIONS.map((u) => (
                    <option key={u} value={u}>
                      {t.assignments.urgencyOption(formatUrgency(u, lang))}
                    </option>
                  ))}
                </select>

                <select
                  id="assignments-status-filter"
                  className="select-control"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="ALL">{t.assignments.allStatuses}</option>
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {formatAssignmentStatus(st, lang)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="db-container empty-state">{t.assignments.empty}</div>
          ) : (
            <div className="mobile-cards-list">
              {filtered.map((item) => {
                const sub = subjects.find((s) => s.id === item.subjectId);
                const countdown = computeTimeRemaining(
                  item.pushDate,
                  item.dueTime,
                  item.status === 'Submitted',
                  now,
                  lang,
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
                          <span className="badge status-Not-Started">
                            {t.common.unassigned}
                          </span>
                        )}
                        <span className="badge status-Not-Started">
                          {item.workType === 'Group' ? (
                            <Users size={11} />
                          ) : (
                            <User size={11} />
                          )}
                          {formatWorkType(item.workType, lang)}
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
                              aria-label={t.assignments.syncItemAria(item.title)}
                              title={t.assignments.gcalTitle}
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
                          aria-label={t.assignments.editAria(item.title)}
                          onClick={() => onEditAssignment(item)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm icon-only-btn"
                          aria-label={t.assignments.deleteAria(item.title)}
                          onClick={() => onDeleteAssignment(item.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="mobile-record-title">{item.title}</div>

                    <div className="mobile-record-sub">
                      <span>
                        {t.assignments.dueLabel(formatShortDate(item.pushDate, lang))}
                      </span>
                      <span>·</span>
                      <span>
                        {t.assignments.postedLabel(formatShortDate(item.postDate, lang))}
                      </span>
                    </div>

                    <div className="mobile-record-controls">
                      <label className="mobile-control-field">
                        <span>{t.assignments.colStatus}</span>
                        <select
                          aria-label={t.assignments.statusAria(item.title)}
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
                              {formatAssignmentStatus(st, lang)}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="mobile-control-field">
                        <span>{t.assignments.colUrgency}</span>
                        <select
                          aria-label={t.assignments.urgencyAria(item.title)}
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
                              {formatUrgency(u, lang)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="mobile-grade-strip">
                      <div className="mobile-grade-item">
                        <span>{t.assignments.colWeight}</span>
                        <div className="mobile-grade-inputs">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={0.5}
                            aria-label={t.assignments.weightAria(item.title)}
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
                        <span>{t.assignments.colScore}</span>
                        <div className="mobile-grade-inputs">
                          <input
                            type="number"
                            min={0}
                            step={0.5}
                            placeholder="—"
                            aria-label={t.assignments.earnedAria(item.title)}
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
                            aria-label={t.assignments.maxAria(item.title)}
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
                placeholder={t.assignments.searchDesktop}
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
                <option value="ALL">{t.common.allSubjects}</option>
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
                <option value="ALL">{t.assignments.allUrgencies}</option>
                {URGENCY_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {t.assignments.urgencyOption(formatUrgency(u, lang))}
                  </option>
                ))}
              </select>

              <select
                id="assignments-status-filter"
                className="select-control"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">{t.assignments.allStatuses}</option>
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {formatAssignmentStatus(st, lang)}
                  </option>
                ))}
              </select>
            </div>

            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {t.assignments.inlineHint}
            </span>
          </div>

          <div className="table-scroll">
            <table className="notion-table notion-table-compact">
              <thead>
                <tr>
                  <th className="col-db-title">{t.assignments.colTitle}</th>
                  <th className="col-db-type">{t.assignments.colType}</th>
                  <th className="col-db-subject">{t.assignments.colSubject}</th>
                  <th className="col-db-date">{t.assignments.colPostDate}</th>
                  <th className="col-db-date">{t.assignments.colDueDate}</th>
                  <th className="col-db-countdown">{t.assignments.colTimeRemaining}</th>
                  <th className="col-db-urgency">{t.assignments.colUrgency}</th>
                  <th className="col-db-status">{t.assignments.colStatus}</th>
                  <th className="col-db-weight">{t.assignments.colWeight}</th>
                  <th className="col-db-score">{t.assignments.colScore}</th>
                  <th className="col-db-calendar">{t.assignments.colCalendar}</th>
                  <th className="col-db-actions"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="empty-state">
                      {t.assignments.empty}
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
                      lang,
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
                        <td className="cell-wrap-title col-db-title">{item.title}</td>
                        <td className="col-db-type">
                          <span className="badge status-Not-Started">
                            {item.workType === 'Group' ? (
                              <Users size={11} />
                            ) : (
                              <User size={11} />
                            )}
                            {formatWorkType(item.workType, lang)}
                          </span>
                        </td>
                        <td className="col-db-subject">
                          {sub ? (
                            <span className={`badge badge-mono tag-${sub.colorTag}`}>
                              {sub.code}
                            </span>
                          ) : (
                            <span className="badge status-Not-Started">
                              {t.common.unassigned}
                            </span>
                          )}
                        </td>
                        <td
                          className="col-db-date"
                          style={{
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {formatShortDate(item.postDate, lang)}
                        </td>
                        <td className="col-db-date" style={{ fontWeight: 500 }}>
                          {formatShortDate(item.pushDate, lang)}
                        </td>
                        <td className="col-db-countdown">
                          <span className={`badge badge-mono ${countdownClass}`}>
                            {countdown.label}
                          </span>
                        </td>
                        <td className="col-db-urgency">
                          <select
                            aria-label={t.assignments.urgencyAria(item.title)}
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
                                {formatUrgency(u, lang)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="col-db-status">
                          <select
                            aria-label={t.assignments.statusAria(item.title)}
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
                                {formatAssignmentStatus(st, lang)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="col-db-weight">
                          <div className="inline-weight-group">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={0.5}
                              aria-label={t.assignments.weightAria(item.title)}
                              className="inline-number-input inline-num-compact"
                              value={item.scoreWeight}
                              onChange={(e) =>
                                onUpdateAssignment(item.id, {
                                  scoreWeight: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                            />
                            <span className="inline-num-unit">%</span>
                          </div>
                        </td>
                        <td className="col-db-score">
                          <div className="inline-score-group">
                            <input
                              type="number"
                              min={0}
                              step={0.5}
                              placeholder="—"
                              aria-label={t.assignments.earnedAria(item.title)}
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
                            <span className="inline-score-sep">/</span>
                            <input
                              type="number"
                              min={1}
                              step={1}
                              aria-label={t.assignments.maxAria(item.title)}
                              className="inline-number-input inline-num-max"
                              value={item.maxScore}
                              onChange={(e) =>
                                onUpdateAssignment(item.id, {
                                  maxScore: Math.max(1, Number(e.target.value) || 100),
                                })
                              }
                            />
                          </div>
                        </td>
                        <td className="col-db-calendar">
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
                              title={t.assignments.gcalTitle}
                            >
                              {syncState === 'synced' ? (
                                <>
                                  <CalendarCheck2 size={11} />{' '}
                                  {t.assignments.gcalSynced}
                                </>
                              ) : syncState === 'needs_update' ? (
                                <>
                                  <RefreshCw size={11} />{' '}
                                  {t.assignments.gcalUpdate}
                                </>
                              ) : (
                                <>
                                  <CalendarPlus size={11} />{' '}
                                  {t.assignments.gcalAdd}
                                </>
                              )}
                            </button>
                            {item.googleCalendarHtmlLink && (
                              <a
                                href={item.googleCalendarHtmlLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-ghost btn-sm icon-only-btn"
                                aria-label={t.assignments.openInGcalAria(item.title)}
                                title={t.assignments.openInGcal}
                              >
                                <ExternalLink size={11} />
                              </a>
                            )}
                          </div>
                        </td>
                        <td className="col-db-actions">
                          <div className="row-actions-compact">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm icon-only-btn"
                              aria-label={t.assignments.editAria(item.title)}
                              onClick={() => onEditAssignment(item)}
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm icon-only-btn"
                              aria-label={t.assignments.deleteAria(item.title)}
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
