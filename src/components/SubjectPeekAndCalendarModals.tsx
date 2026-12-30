import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarCheck2,
  CalendarPlus,
  ClipboardList,
  ExternalLink,
  GraduationCap,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  User,
  Users,
  X,
} from 'lucide-react';
import type {
  AssignmentItem,
  AssignmentStatus,
  ExamItem,
  ExamStatus,
  Subject,
  UrgencyLevel,
} from '../types';
import { computeTimeRemaining, formatShortDate } from '../utils/academicMath';
import { GoogleAuthorizeButton } from '../services/googleAuth';
import { getAssignmentCalendarSyncState } from '../services/googleCalendarSync';
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatAssignmentStatus,
  formatCalendarConfirmAction,
  formatCalendarEventsCount,
  formatCreditsCount,
  formatExamStatus,
  formatExamType,
  formatUrgency,
  formatWorkType,
} from '../i18n/translations';

const ASSIGNMENT_STATUS_OPTIONS: AssignmentStatus[] = [
  'Not Started',
  'In Progress',
  'Review',
  'Submitted',
];

const URGENCY_OPTIONS: UrgencyLevel[] = ['Low', 'Medium', 'High'];

const EXAM_STATUS_OPTIONS: ExamStatus[] = ['Upcoming', 'Studying', 'Completed'];

/* 1. Notion-Style Center-Peek Pop-Out Modal for Subject Open Assignments / Upcoming Exams */
export const SubjectItemsPeekModal: React.FC<{
  subject: Subject;
  initialKind: 'assignments' | 'exams';
  assignments: AssignmentItem[];
  exams: ExamItem[];
  now: Date;
  onClose: () => void;
  onAddAssignmentForSubject: (subjectId: string) => void;
  onAddExamForSubject: (subjectId: string) => void;
  onEditAssignment: (item: AssignmentItem) => void;
  onUpdateAssignment: (id: string, patch: Partial<AssignmentItem>) => void;
  onEditExam: (exam: ExamItem) => void;
  onUpdateExam: (id: string, patch: Partial<ExamItem>) => void;
  onRequestSyncAssignmentsToCalendar: (items: AssignmentItem[]) => void;
}> = ({
  subject,
  initialKind,
  assignments,
  exams,
  now,
  onClose,
  onAddAssignmentForSubject,
  onAddExamForSubject,
  onEditAssignment,
  onUpdateAssignment,
  onEditExam,
  onUpdateExam,
  onRequestSyncAssignmentsToCalendar,
}) => {
  const { lang, t } = useLanguage();
  const [activeKind, setActiveKind] = useState<'assignments' | 'exams'>(initialKind);

  const openAssignments = useMemo(() => {
    return assignments
      .filter((a) => a.subjectId === subject.id && a.status !== 'Submitted')
      .sort((a, b) => {
        const keyA = a.pushDate ? `${a.pushDate}T${a.dueTime || '23:59'}` : '9999-99-99T23:59';
        const keyB = b.pushDate ? `${b.pushDate}T${b.dueTime || '23:59'}` : '9999-99-99T23:59';
        return keyA.localeCompare(keyB);
      });
  }, [assignments, subject.id]);

  const upcomingExams = useMemo(() => {
    return exams
      .filter((e) => e.subjectId === subject.id && e.status !== 'Completed')
      .sort((a, b) => {
        const keyA = a.date ? `${a.date}T${a.startTime || '09:00'}` : '9999-99-99T23:59';
        const keyB = b.date ? `${b.date}T${b.startTime || '09:00'}` : '9999-99-99T23:59';
        return keyA.localeCompare(keyB);
      });
  }, [exams, subject.id]);

  const datedOpenAssignments = useMemo(
    () => openAssignments.filter((a) => Boolean(a.pushDate)),
    [openAssignments],
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel modal-peek"
        id="subject-items-peek-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="subject-peek-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`subject-peek-cover tag-${subject.colorTag}`}>
          <div className="subject-peek-cover-left">
            <span className="badge badge-mono subject-peek-code-pill">
              {subject.code}
            </span>
            <span style={{ fontSize: 12, fontWeight: 500, opacity: 0.9 }}>
              {formatCreditsCount(subject.credits, lang)} · {subject.semester}
            </span>
          </div>
          <button
            type="button"
            id="btn-close-subject-peek"
            className="btn btn-ghost btn-sm"
            aria-label={t.peek.closeAria}
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="subject-peek-header">
          <div>
            <h3 id="subject-peek-title" className="subject-peek-title">
              {subject.name}
            </h3>
            <p className="subject-peek-subtitle">
              {activeKind === 'assignments'
                ? t.peek.subtitleAssignments
                : t.peek.subtitleExams}
            </p>
          </div>

          <div className="subject-peek-header-actions">
            <div className="segmented-tabs" role="tablist" aria-label={t.peek.tabsAria}>
              <button
                type="button"
                id="peek-tab-assignments"
                role="tab"
                aria-selected={activeKind === 'assignments'}
                className={`segmented-tab ${activeKind === 'assignments' ? 'active' : ''}`}
                onClick={() => setActiveKind('assignments')}
              >
                <span className="inline-icon-label">
                  <ClipboardList size={13} />
                  {t.peek.openAssignmentsTab(openAssignments.length)}
                </span>
              </button>
              <button
                type="button"
                id="peek-tab-exams"
                role="tab"
                aria-selected={activeKind === 'exams'}
                className={`segmented-tab ${activeKind === 'exams' ? 'active' : ''}`}
                onClick={() => setActiveKind('exams')}
              >
                <span className="inline-icon-label">
                  <GraduationCap size={13} />
                  {t.peek.upcomingExamsTab(upcomingExams.length)}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="modal-body subject-peek-body">
          {activeKind === 'assignments' ? (
            <>
              <div className="subject-peek-toolbar">
                <div className="inline-icon-label" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  <Bell size={13} />
                  <span>
                    {t.peek.reminderNotePrefix}
                    <strong>{t.peek.reminderNoteBold}</strong>
                    {t.peek.reminderNoteSuffix}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {datedOpenAssignments.length > 0 && (
                    <button
                      type="button"
                      id="btn-peek-sync-all-assignments"
                      className="btn btn-sm"
                      onClick={() =>
                        onRequestSyncAssignmentsToCalendar(datedOpenAssignments)
                      }
                    >
                      <CalendarPlus size={13} /> {t.peek.syncAllOpenBtn}
                    </button>
                  )}
                  <button
                    type="button"
                    id="btn-peek-add-assignment"
                    className="btn btn-sm btn-primary"
                    onClick={() => onAddAssignmentForSubject(subject.id)}
                  >
                    <Plus size={13} /> {t.peek.addAssignmentBtn}
                  </button>
                </div>
              </div>

              {openAssignments.length === 0 ? (
                <div className="db-container empty-state">
                  {t.peek.emptyAssignments(subject.code)}
                </div>
              ) : (
                <div className="db-container">
                  <div className="table-scroll">
                    <table
                      className="notion-table notion-table-compact"
                      id="peek-assignments-table"
                    >
                      <thead>
                        <tr>
                          <th>{t.peek.colAsgTitle}</th>
                          <th>{t.peek.colType}</th>
                          <th>{t.peek.colDueDate}</th>
                          <th>{t.peek.colCountdown}</th>
                          <th>{t.peek.colUrgency}</th>
                          <th>{t.peek.colStatus}</th>
                          <th style={{ textAlign: 'right' }}>{t.peek.colWeight}</th>
                          <th>{t.peek.colGcal}</th>
                          <th style={{ width: 44 }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {openAssignments.map((item) => {
                          const countdown = computeTimeRemaining(
                            item.pushDate,
                            item.dueTime,
                            false,
                            now,
                            lang,
                          );
                          const countdownClass =
                            countdown.tone === 'overdue' || countdown.tone === 'urgent'
                              ? 'urgency-High'
                              : countdown.tone === 'soon'
                                ? 'urgency-Medium'
                                : 'status-Not-Started';
                          const syncState = getAssignmentCalendarSyncState(item, subject);

                          return (
                            <tr key={item.id} data-peek-asg-row={item.id}>
                              <td className="cell-wrap-title">{item.title}</td>
                              <td>
                                <span className="badge status-Not-Started">
                                  {item.workType === 'Group' ? (
                                    <Users size={11} />
                                  ) : (
                                    <User size={11} />
                                  )}
                                  {formatWorkType(item.workType, lang)}
                                </span>
                              </td>
                              <td style={{ whiteSpace: 'nowrap' }}>
                                <strong>{formatShortDate(item.pushDate, lang)}</strong>
                                <div className="mono-sub-time">
                                  {item.dueTime || '23:59'}
                                </div>
                              </td>
                              <td>
                                <span className={`badge badge-mono ${countdownClass}`}>
                                  {countdown.label}
                                </span>
                              </td>
                              <td>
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
                              <td>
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
                                  {ASSIGNMENT_STATUS_OPTIONS.map((st) => (
                                    <option key={st} value={st}>
                                      {formatAssignmentStatus(st, lang)}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td
                                style={{
                                  textAlign: 'right',
                                  fontFamily: 'var(--font-mono)',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {item.scoreWeight}%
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
                                    onClick={() =>
                                      onRequestSyncAssignmentsToCalendar([item])
                                    }
                                    title={t.peek.syncBtnTitle}
                                  >
                                    {syncState === 'synced' ? (
                                      <>
                                        <CalendarCheck2 size={12} /> {t.peek.syncedBtn}
                                      </>
                                    ) : syncState === 'needs_update' ? (
                                      <>
                                        <RefreshCw size={12} /> {t.peek.updateBtn}
                                      </>
                                    ) : (
                                      <>
                                        <CalendarPlus size={12} /> {t.peek.addReminderBtn}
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
                                      <ExternalLink size={12} />
                                    </a>
                                  )}
                                </div>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm icon-only-btn"
                                  aria-label={t.assignments.editAria(item.title)}
                                  onClick={() => onEditAssignment(item)}
                                >
                                  <Pencil size={13} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="subject-peek-toolbar">
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {t.peek.examsNotePrefix}
                  <strong>{subject.code}</strong>
                  {t.peek.examsNoteSuffix}
                </span>
                <button
                  type="button"
                  id="btn-peek-add-exam"
                  className="btn btn-sm btn-primary"
                  onClick={() => onAddExamForSubject(subject.id)}
                >
                  <Plus size={13} /> {t.peek.addExamBtn}
                </button>
              </div>

              {upcomingExams.length === 0 ? (
                <div className="db-container empty-state">
                  {t.peek.emptyExams(subject.code)}
                </div>
              ) : (
                <div className="db-container">
                  <div className="table-scroll">
                    <table
                      className="notion-table notion-table-compact"
                      id="peek-exams-table"
                    >
                      <thead>
                        <tr>
                          <th>{t.peek.colExamTitle}</th>
                          <th>{t.peek.colCategory}</th>
                          <th>{t.peek.colDateTime}</th>
                          <th>{t.peek.colVenue}</th>
                          <th>{t.peek.colCountdown}</th>
                          <th>{t.peek.colStatus}</th>
                          <th style={{ textAlign: 'right' }}>{t.peek.colWeight}</th>
                          <th style={{ width: 44 }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {upcomingExams.map((ex) => {
                          const countdown = computeTimeRemaining(
                            ex.date,
                            ex.startTime || '09:00',
                            false,
                            now,
                            lang,
                          );
                          const countdownClass =
                            countdown.tone === 'overdue' || countdown.tone === 'urgent'
                              ? 'urgency-High'
                              : countdown.tone === 'soon'
                                ? 'urgency-Medium'
                                : 'status-Upcoming';

                          return (
                            <tr key={ex.id} data-peek-exam-row={ex.id}>
                              <td className="cell-wrap-title">{ex.title}</td>
                              <td>
                                <span className="badge tag-slate">
                                  {formatExamType(ex.examType, lang)}
                                </span>
                              </td>
                              <td style={{ whiteSpace: 'nowrap' }}>
                                <strong>{formatShortDate(ex.date, lang)}</strong>
                                {ex.startTime && (
                                  <div className="mono-sub-time">{ex.startTime}</div>
                                )}
                              </td>
                              <td>
                                <span className="inline-icon-label">
                                  <MapPin size={12} /> {ex.venue || t.common.tba}
                                </span>
                              </td>
                              <td>
                                <span className={`badge badge-mono ${countdownClass}`}>
                                  {countdown.label}
                                </span>
                              </td>
                              <td>
                                <select
                                  aria-label={t.exams.statusAria(ex.title)}
                                  className={`inline-select status-${ex.status}`}
                                  value={ex.status}
                                  onChange={(e) =>
                                    onUpdateExam(ex.id, {
                                      status: e.target.value as ExamStatus,
                                    })
                                  }
                                >
                                  {EXAM_STATUS_OPTIONS.map((st) => (
                                    <option key={st} value={st}>
                                      {formatExamStatus(st, lang)}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td
                                style={{
                                  textAlign: 'right',
                                  fontFamily: 'var(--font-mono)',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {ex.scoreWeight}%
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm icon-only-btn"
                                  aria-label={t.exams.editAria(ex.title)}
                                  onClick={() => onEditExam(ex)}
                                >
                                  <Pencil size={13} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
};

/* 2. Mandatory Confirmation Modal Before Any Mutating Google Calendar Call */
export interface CalendarConfirmItem {
  id: string;
  action: 'Create' | 'Update' | 'Delete' | 'Pull';
  title: string;
  detail: string;
}

export interface CalendarConfirmState {
  open: boolean;
  title: string;
  description: string;
  actionLabel: string;
  showReminderNote?: boolean;
  items: CalendarConfirmItem[];
  isBusy: boolean;
  error: string | null;
  showExternalBrowserLink?: boolean;
  standaloneUrl?: string;
}

export const CalendarSyncConfirmModal: React.FC<{
  state: CalendarConfirmState;
  calendarConnected: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ state, calendarConnected, onConfirm, onCancel }) => {
  const { lang, t } = useLanguage();
  if (!state.open) return null;

  const affectedCount = state.items.length;
  const cleanedAction =
    state.actionLabel.replace(/^(Confirm\s*(?:&\s*)?|確認並|確認)/i, '').trim() ||
    state.actionLabel;

  return (
    <div className="modal-backdrop" onClick={state.isBusy ? undefined : onCancel}>
      <div
        className="modal-panel"
        id="calendar-sync-confirm-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="calendar-confirm-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="inline-icon-label">
            <CalendarPlus size={17} />
            <h3 id="calendar-confirm-title" className="modal-title">
              {state.title}
            </h3>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label={t.gcal.cancelAria}
            disabled={state.isBusy}
            onClick={onCancel}
          >
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <p className="calendar-confirm-desc">{state.description}</p>

          <div className="calendar-confirm-meta-row">
            <span className="badge badge-mono tag-sage">
              {formatCalendarEventsCount(affectedCount, lang)}
            </span>
            <span className="badge status-Not-Started">
              {t.gcal.targetPrimary}
            </span>
          </div>

          {state.showReminderNote && (
            <div className="callout callout-success" id="calendar-confirm-reminders-note">
              <div className="inline-icon-label">
                <Bell size={14} />
                <strong>{t.gcal.reminderBanner}</strong>
              </div>
            </div>
          )}

          <div className="calendar-confirm-list" role="list">
            {state.items.map((item) => (
              <div key={item.id} className="calendar-confirm-row" role="listitem">
                <span
                  className={`badge ${
                    item.action === 'Delete'
                      ? 'urgency-High'
                      : item.action === 'Update'
                        ? 'tag-amber'
                        : item.action === 'Pull'
                          ? 'tag-teal'
                          : 'status-Submitted'
                  }`}
                >
                  {formatCalendarConfirmAction(item.action, lang)}
                </span>
                <div className="calendar-confirm-row-main">
                  <div className="calendar-confirm-row-title">{item.title}</div>
                  <div className="calendar-confirm-row-detail">{item.detail}</div>
                </div>
              </div>
            ))}
          </div>

          {state.error && (
            <div role="alert" className="callout callout-danger" id="calendar-confirm-error">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <strong className="inline-icon-label">
                  <AlertTriangle size={14} /> {t.gcal.errorTitle}
                </strong>
                <span>{state.error}</span>
                {state.showExternalBrowserLink && state.standaloneUrl && (
                  <a
                    href={state.standaloneUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm"
                    style={{ alignSelf: 'flex-start' }}
                  >
                    <ExternalLink size={12} /> {t.gcal.openTabToAuthorize}
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button
            type="button"
            id="btn-cancel-calendar-confirm"
            className="btn"
            disabled={state.isBusy}
            onClick={onCancel}
          >
            {t.common.cancel}
          </button>

          {state.isBusy ? (
            <button type="button" className="btn btn-primary" disabled>
              <Loader2 size={14} /> {t.common.syncing}
            </button>
          ) : !calendarConnected ? (
            <GoogleAuthorizeButton
              id="btn-confirm-calendar-sync"
              onClick={onConfirm}
              label={t.gcal.authorizeAndAction(cleanedAction)}
            />
          ) : (
            <button
              type="button"
              id="btn-confirm-calendar-sync"
              className="btn btn-primary"
              onClick={onConfirm}
            >
              {state.actionLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
