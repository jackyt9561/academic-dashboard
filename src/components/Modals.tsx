import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CalendarPlus,
  Check,
  Download,
  FileDown,
  FileUp,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AcademicState,
  ActivityCategory,
  ActivityItem,
  AssignmentItem,
  AssignmentStatus,
  AssignmentWorkType,
  DayOfWeek,
  ExamItem,
  ExamStatus,
  ExamType,
  GpaScale,
  InternshipApplication,
  InternshipStage,
  SemesterTerm,
  Subject,
  TimetableSlot,
  UrgencyLevel,
} from '../types';
import {
  computeSubjectGradeSummary,
  computeTargetGradeRequirement,
  createId,
  detectScheduleConflicts,
  getGpaCutoffs,
  isValidTimeRange,
  percentToLetterAndGpa,
  toISODateOffset,
  validateImportedState,
} from '../utils/academicMath';
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatActivityCategory,
  formatAssignmentStatus,
  formatColorTag,
  formatDayOfWeek,
  formatExamStatus,
  formatExamType,
  formatInternshipStage,
  formatSessionType,
  formatUrgency,
  formatWorkType,
} from '../i18n/translations';

const DAYS: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const COLOR_TAGS: Subject['colorTag'][] = [
  'sage',
  'amber',
  'slate',
  'terracotta',
  'teal',
  'ochre',
];

interface SubjectSessionDraft {
  id: string;
  sessionType: TimetableSlot['sessionType'];
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  room: string;
}

/* 1. Subject Modal (Merged with Weekly Class Schedule & Venues + Time & Overlap Validation) */
export const SubjectModal: React.FC<{
  editing: Subject | null;
  initialSlots: TimetableSlot[];
  allTimetableSlots: TimetableSlot[];
  activeSemesterTitle: string;
  onClose: () => void;
  onSave: (subject: Subject, slots: TimetableSlot[], isEdit: boolean) => void;
  onDelete?: (id: string) => void;
}> = ({
  editing,
  initialSlots,
  allTimetableSlots,
  activeSemesterTitle,
  onClose,
  onSave,
  onDelete,
}) => {
  const { lang, t } = useLanguage();
  const [code, setCode] = useState(editing?.code || '');
  const [name, setName] = useState(editing?.name || '');
  const [instructor, setInstructor] = useState(editing?.instructor || '');
  const [credits, setCredits] = useState(editing?.credits ?? 3);
  const [semester, setSemester] = useState(editing?.semester || activeSemesterTitle || '');
  const [targetGrade, setTargetGrade] = useState(editing?.targetGrade ?? 85);
  const [colorTag, setColorTag] = useState<Subject['colorTag']>(
    editing?.colorTag || 'sage',
  );
  const [notes, setNotes] = useState(editing?.notes || '');
  const [allowOverlap, setAllowOverlap] = useState(false);
  const [formAttempted, setFormAttempted] = useState(false);

  const [sessions, setSessions] = useState<SubjectSessionDraft[]>(() => {
    if (editing) {
      return initialSlots.map((slot) => ({
        id: slot.id,
        sessionType: slot.sessionType,
        day: slot.day,
        startTime: slot.startTime,
        endTime: slot.endTime,
        room: (slot.room || '').trim(),
      }));
    }
    return [
      {
        id: createId('tt'),
        sessionType: 'Lecture',
        day: 'Mon',
        startTime: '09:30',
        endTime: '11:20',
        room: '',
      },
    ];
  });

  const timeRangeErrors = useMemo(() => {
    const errs: Array<{ index: number; message: string }> = [];
    sessions.forEach((row, idx) => {
      if (!isValidTimeRange(row.startTime, row.endTime)) {
        errs.push({
          index: idx,
          message: t.modals.subject.invalidTimeMsg(
            idx + 1,
            formatDayOfWeek(row.day, lang),
            row.endTime,
            row.startTime,
          ),
        });
      }
    });
    return errs;
  }, [sessions, lang, t]);

  const scheduleConflicts = useMemo(() => {
    return detectScheduleConflicts(
      sessions,
      allTimetableSlots,
      editing?.id,
      editing?.code || code,
      lang,
    );
  }, [sessions, allTimetableSlots, editing?.id, editing?.code, code, lang]);

  const handleAddSessionRow = () => {
    setSessions((prev) => [
      ...prev,
      {
        id: createId('tt'),
        sessionType: prev.length === 0 ? 'Lecture' : 'Tutorial',
        day: 'Wed',
        startTime: '14:00',
        endTime: '15:50',
        room: '',
      },
    ]);
  };

  const handleUpdateSession = (
    id: string,
    patch: Partial<SubjectSessionDraft>,
  ) => {
    setAllowOverlap(false);
    setSessions((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  };

  const handleRemoveSession = (id: string) => {
    setSessions((prev) => prev.filter((row) => row.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormAttempted(true);
    if (!code.trim() || !name.trim()) return;
    if (timeRangeErrors.length > 0) return;
    if (scheduleConflicts.length > 0 && !allowOverlap) return;

    const subjectId = editing?.id || createId('sub');
    const normalizedCode = code.trim().toUpperCase();
    const normalizedName = name.trim();
    const normalizedInstructor = instructor.trim();

    const savedSubject: Subject = {
      id: subjectId,
      code: normalizedCode,
      name: normalizedName,
      instructor: normalizedInstructor,
      credits: Number.isFinite(Number(credits)) ? Math.max(0, Number(credits)) : 3,
      semester: semester.trim() || activeSemesterTitle,
      colorTag,
      targetGrade: Math.min(100, Math.max(0, Number(targetGrade) || 85)),
      notes: notes.trim(),
    };

    const existingSlotById = new Map(initialSlots.map((s) => [s.id, s]));
    const nowIso = new Date().toISOString();

    const savedSlots: TimetableSlot[] = sessions.map((row) => {
      const existingSlot = existingSlotById.get(row.id);
      return {
        ...(existingSlot || {}),
        id: row.id || createId('tt'),
        subjectId,
        courseCode: normalizedCode,
        courseTitle: normalizedName,
        sessionType: row.sessionType,
        day: row.day,
        startTime: row.startTime,
        endTime: row.endTime,
        room: row.room.trim() || 'TBA',
        instructor: normalizedInstructor || undefined,
        notes: existingSlot?.notes ?? (notes.trim() || undefined),
        localUpdatedAt: nowIso,
      };
    });

    onSave(savedSubject, savedSlots, Boolean(editing));
    onClose();
  };

  const invalidRowSet = new Set(timeRangeErrors.map((e) => e.index));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="subject-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 id="subject-modal-title" className="modal-title">
            {editing ? t.modals.subject.editTitle : t.modals.subject.addTitle}
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form id="subject-form" onSubmit={handleSubmit} className="modal-body">
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label" htmlFor="subject-code-input">
                {t.modals.subject.code}
              </label>
              <input
                id="subject-code-input"
                required
                className="input-control"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="subject-credits-input">
                {t.modals.subject.credits}
              </label>
              <input
                id="subject-credits-input"
                type="number"
                min={0}
                max={12}
                step={0.5}
                className="input-control"
                value={credits}
                onChange={(e) => setCredits(Number(e.target.value))}
              />
            </div>

            <div className="form-field full-span">
              <label className="form-label" htmlFor="subject-name-input">
                {t.modals.subject.name}
              </label>
              <input
                id="subject-name-input"
                required
                className="input-control"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="subject-instructor-input">
                {t.modals.subject.instructor}
              </label>
              <input
                id="subject-instructor-input"
                className="input-control"
                value={instructor}
                onChange={(e) => setInstructor(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="subject-target-input">
                {t.modals.subject.targetGrade}
              </label>
              <input
                id="subject-target-input"
                type="number"
                min={0}
                max={100}
                step={1}
                className="input-control"
                value={targetGrade}
                onChange={(e) => setTargetGrade(Number(e.target.value))}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="subject-semester-input">
                {t.modals.subject.semester}
              </label>
              <input
                id="subject-semester-input"
                className="input-control"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="subject-notes-input">
                {t.modals.subject.notes}
              </label>
              <input
                id="subject-notes-input"
                className="input-control"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="form-field full-span">
              <label className="form-label">{t.modals.subject.colorTag}</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {COLOR_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className={`badge tag-${tag}`}
                    style={{
                      padding: '5px 12px',
                      cursor: 'pointer',
                      border:
                        colorTag === tag
                          ? '2px solid var(--text-primary)'
                          : '1px solid transparent',
                    }}
                    onClick={() => setColorTag(tag)}
                  >
                    {formatColorTag(tag, lang)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Embedded Weekly Class Timetable & Venue Section */}
          <div
            style={{
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <CalendarClock size={15} />
                  {t.modals.subject.slotsHeading}
                </strong>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {t.modals.subject.slotsHelp}
                </div>
              </div>

              <button
                type="button"
                id="btn-add-subject-session"
                className="btn btn-sm"
                onClick={handleAddSessionRow}
              >
                <Plus size={12} /> {t.modals.subject.addSession}
              </button>
            </div>

            {sessions.length === 0 ? (
              <div className="callout">{t.modals.subject.noSessions}</div>
            ) : (
              <div className="db-container">
                <div className="table-scroll">
                  <table className="notion-table">
                    <thead>
                      <tr>
                        <th>{t.modals.subject.colSession}</th>
                        <th>{t.modals.subject.colDay}</th>
                        <th>{t.modals.subject.colStart}</th>
                        <th>{t.modals.subject.colEnd}</th>
                        <th>{t.modals.subject.colVenue}</th>
                        <th style={{ width: 44 }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessions.map((row, idx) => {
                        const isInvalidTime = invalidRowSet.has(idx);
                        return (
                          <tr
                            key={row.id}
                            style={
                              isInvalidTime
                                ? { background: 'var(--danger-bg)' }
                                : undefined
                            }
                          >
                            <td>
                              <select
                                aria-label={t.modals.subject.sessionTypeAria(idx + 1)}
                                className="select-control"
                                style={{ padding: '4px 8px' }}
                                value={row.sessionType}
                                onChange={(e) =>
                                  handleUpdateSession(row.id, {
                                    sessionType: e.target.value as TimetableSlot['sessionType'],
                                  })
                                }
                              >
                                {(['Lecture', 'Tutorial', 'Lab', 'Seminar'] as const).map(
                                  (st) => (
                                    <option key={st} value={st}>
                                      {formatSessionType(st, lang)}
                                    </option>
                                  ),
                                )}
                              </select>
                            </td>
                            <td>
                              <select
                                aria-label={t.modals.subject.sessionDayAria(idx + 1)}
                                className="select-control"
                                style={{ padding: '4px 8px' }}
                                value={row.day}
                                onChange={(e) =>
                                  handleUpdateSession(row.id, {
                                    day: e.target.value as DayOfWeek,
                                  })
                                }
                              >
                                {DAYS.map((d) => (
                                  <option key={d} value={d}>
                                    {formatDayOfWeek(d, lang)}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td>
                              <input
                                type="time"
                                required
                                aria-label={t.modals.subject.sessionStartAria(idx + 1)}
                                className="input-control"
                                style={{ padding: '4px 8px' }}
                                value={row.startTime}
                                onChange={(e) =>
                                  handleUpdateSession(row.id, { startTime: e.target.value })
                                }
                              />
                            </td>
                            <td>
                              <input
                                type="time"
                                required
                                aria-label={t.modals.subject.sessionEndAria(idx + 1)}
                                className="input-control"
                                style={{
                                  padding: '4px 8px',
                                  borderColor: isInvalidTime ? 'var(--danger-text)' : undefined,
                                }}
                                value={row.endTime}
                                onChange={(e) =>
                                  handleUpdateSession(row.id, { endTime: e.target.value })
                                }
                              />
                            </td>
                            <td>
                              <input
                                aria-label={t.modals.subject.sessionVenueAria(idx + 1)}
                                className="input-control"
                                style={{ minWidth: 130, padding: '4px 8px' }}
                                value={row.room}
                                onChange={(e) =>
                                  handleUpdateSession(row.id, { room: e.target.value })
                                }
                              />
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                aria-label={t.modals.subject.removeSessionAria(idx + 1)}
                                onClick={() => handleRemoveSession(row.id)}
                              >
                                <Trash2 size={13} />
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

            {/* Inline Time Validation Error */}
            {timeRangeErrors.length > 0 && (
              <div
                id="subject-time-error"
                role="alert"
                className="callout callout-danger"
                style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
              >
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <AlertTriangle size={14} /> {t.modals.subject.invalidTimeHeading}
                </strong>
                {timeRangeErrors.map((err) => (
                  <div key={err.index}>{err.message}</div>
                ))}
              </div>
            )}

            {/* Schedule Overlap Detection & Confirmation */}
            {timeRangeErrors.length === 0 && scheduleConflicts.length > 0 && (
              <div
                id="subject-overlap-warning"
                role="alert"
                className="callout callout-warning"
                style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
              >
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <AlertTriangle size={14} /> {t.modals.subject.conflictHeading}
                </strong>
                {scheduleConflicts.map((c, i) => (
                  <div key={`${c.sessionIndex}-${i}`}>{c.message}</div>
                ))}
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    marginTop: 4,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    id="confirm-schedule-overlap"
                    type="checkbox"
                    checked={allowOverlap}
                    onChange={(e) => setAllowOverlap(e.target.checked)}
                  />
                  {t.modals.subject.allowOverlapLabel}
                </label>
                {formAttempted && !allowOverlap && (
                  <div style={{ fontWeight: 600 }}>
                    {t.modals.subject.overlapRequiredHint}
                  </div>
                )}
              </div>
            )}
          </div>
        </form>

        <div className="modal-footer">
          {editing && onDelete && (
            <button
              type="button"
              className="btn btn-danger"
              style={{ marginRight: 'auto' }}
              onClick={() => {
                onDelete(editing.id);
                onClose();
              }}
            >
              <Trash2 size={13} /> {t.modals.subject.deleteSubject}
            </button>
          )}
          <button type="button" className="btn" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button
            type="submit"
            form="subject-form"
            id="btn-save-subject-modal"
            className="btn btn-primary"
            disabled={
              timeRangeErrors.length > 0 ||
              (scheduleConflicts.length > 0 && !allowOverlap)
            }
          >
            {editing ? t.modals.subject.saveEdit : t.modals.subject.saveCreate}
          </button>
        </div>
      </div>
    </div>
  );
};

/* 2. Assignment / Project Modal (with Due Date label, Custom Max Score, & >100% Weight Guard) */
export const AssignmentModal: React.FC<{
  editing: AssignmentItem | null;
  defaultSubjectId?: string;
  subjects: Subject[];
  existingAssignments: AssignmentItem[];
  existingExams: ExamItem[];
  onClose: () => void;
  onSave: (item: AssignmentItem, isEdit: boolean) => void;
}> = ({
  editing,
  defaultSubjectId,
  subjects,
  existingAssignments,
  existingExams,
  onClose,
  onSave,
}) => {
  const { lang, t } = useLanguage();
  const [title, setTitle] = useState(editing?.title || '');
  const [subjectId, setSubjectId] = useState(
    editing ? editing.subjectId : defaultSubjectId || '',
  );
  const [workType, setWorkType] = useState<AssignmentWorkType>(
    editing?.workType || 'Individual',
  );
  const [postDate, setPostDate] = useState(editing?.postDate || toISODateOffset(0));
  const [pushDate, setPushDate] = useState(editing?.pushDate || toISODateOffset(7));
  const [dueTime, setDueTime] = useState(editing?.dueTime || '23:59');
  const [urgency, setUrgency] = useState<UrgencyLevel>(editing?.urgency || 'Medium');
  const [status, setStatus] = useState<AssignmentStatus>(
    editing?.status || 'Not Started',
  );
  const [scoreWeight, setScoreWeight] = useState(editing?.scoreWeight ?? 15);
  const [earnedScore, setEarnedScore] = useState<string>(
    editing?.earnedScore !== null && editing?.earnedScore !== undefined
      ? String(editing.earnedScore)
      : '',
  );
  const [maxScore, setMaxScore] = useState(editing?.maxScore ?? 100);
  const [confirmOver100, setConfirmOver100] = useState(false);

  const projectedSubjectWeight = useMemo(() => {
    if (!subjectId) return 0;
    const otherAsgWeight = existingAssignments
      .filter((a) => a.subjectId === subjectId && a.id !== editing?.id)
      .reduce((sum, a) => sum + (a.scoreWeight || 0), 0);
    const examWeight = existingExams
      .filter((ex) => ex.subjectId === subjectId)
      .reduce((sum, ex) => sum + (ex.scoreWeight || 0), 0);
    return Math.round((otherAsgWeight + examWeight + (Number(scoreWeight) || 0)) * 100) / 100;
  }, [subjectId, existingAssignments, existingExams, editing?.id, scoreWeight]);

  const isOver100 = Boolean(subjectId) && projectedSubjectWeight > 100.05;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (isOver100 && !confirmOver100) return;

    onSave(
      {
        ...(editing || {}),
        id: editing?.id || createId('asg'),
        subjectId,
        title: title.trim(),
        workType,
        postDate,
        pushDate,
        dueTime,
        urgency,
        status,
        scoreWeight: Math.max(0, Number(scoreWeight) || 0),
        earnedScore: earnedScore === '' ? null : Math.max(0, Number(earnedScore)),
        maxScore: Math.max(1, Number(maxScore) || 100),
      },
      Boolean(editing),
    );
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="assignment-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 id="assignment-modal-title" className="modal-title">
            {editing ? t.modals.assignment.editTitle : t.modals.assignment.addTitle}
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form id="assignment-form" onSubmit={handleSubmit} className="modal-body">
          <div className="form-field">
            <label className="form-label">{t.modals.assignment.collabMode}</label>
            <div className="segmented-tabs">
              <button
                type="button"
                className={`segmented-tab ${workType === 'Individual' ? 'active' : ''}`}
                onClick={() => setWorkType('Individual')}
              >
                {t.modals.assignment.individual}
              </button>
              <button
                type="button"
                className={`segmented-tab ${workType === 'Group' ? 'active' : ''}`}
                onClick={() => setWorkType('Group')}
              >
                {t.modals.assignment.group}
              </button>
            </div>
          </div>

          <div className="form-grid">
            <div className="form-field full-span">
              <label className="form-label" htmlFor="asg-title-input">
                {t.modals.assignment.title}
              </label>
              <input
                id="asg-title-input"
                required
                className="input-control"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="asg-subject-select">
                {t.modals.assignment.subject}
              </label>
              <select
                id="asg-subject-select"
                className="select-control"
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setConfirmOver100(false);
                }}
              >
                <option value="">{t.common.unassignedOption}</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="asg-urgency-select">
                {t.modals.assignment.urgency}
              </label>
              <select
                id="asg-urgency-select"
                className="select-control"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
              >
                {(['Low', 'Medium', 'High'] as const).map((u) => (
                  <option key={u} value={u}>
                    {formatUrgency(u, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="asg-post-date">
                {t.modals.assignment.postDate}
              </label>
              <input
                id="asg-post-date"
                type="date"
                className="input-control"
                value={postDate}
                onChange={(e) => setPostDate(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="asg-due-date">
                {t.modals.assignment.dueDate}
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  id="asg-due-date"
                  type="date"
                  required
                  className="input-control"
                  style={{ flex: 1 }}
                  value={pushDate}
                  onChange={(e) => setPushDate(e.target.value)}
                />
                <input
                  type="time"
                  aria-label={t.modals.assignment.dueTimeAria}
                  className="input-control"
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                />
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="asg-status-select">
                {t.modals.assignment.status}
              </label>
              <select
                id="asg-status-select"
                className="select-control"
                value={status}
                onChange={(e) => setStatus(e.target.value as AssignmentStatus)}
              >
                {(['Not Started', 'In Progress', 'Review', 'Submitted'] as const).map(
                  (st) => (
                    <option key={st} value={st}>
                      {formatAssignmentStatus(st, lang)}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="asg-weight-input">
                {t.modals.assignment.scoreWeight}
              </label>
              <input
                id="asg-weight-input"
                type="number"
                min={0}
                max={100}
                step={0.5}
                className="input-control"
                value={scoreWeight}
                onChange={(e) => {
                  setScoreWeight(Number(e.target.value));
                  setConfirmOver100(false);
                }}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="asg-earned-input">
                {t.modals.assignment.earnedScore}
              </label>
              <input
                id="asg-earned-input"
                type="number"
                min={0}
                step={0.5}
                placeholder={t.common.ungradedPlaceholder}
                className="input-control"
                value={earnedScore}
                onChange={(e) => setEarnedScore(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="asg-max-input">
                {t.modals.assignment.maxPoints}
              </label>
              <input
                id="asg-max-input"
                type="number"
                min={1}
                step={1}
                className="input-control"
                value={maxScore}
                onChange={(e) => setMaxScore(Number(e.target.value))}
              />
            </div>
          </div>

          {isOver100 && (
            <div id="assignment-weight-warning" role="alert" className="callout callout-warning">
              <div style={{ fontWeight: 600, marginBottom: 4 }}>
                {t.modals.assignment.over100Msg(projectedSubjectWeight)}
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input
                  id="confirm-asg-over-100"
                  type="checkbox"
                  checked={confirmOver100}
                  onChange={(e) => setConfirmOver100(e.target.checked)}
                />
                {t.modals.assignment.confirmOver100}
              </label>
            </div>
          )}
        </form>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button
            type="submit"
            form="assignment-form"
            className="btn btn-primary"
            disabled={isOver100 && !confirmOver100}
          >
            {editing ? t.modals.assignment.saveEdit : t.modals.assignment.saveCreate}
          </button>
        </div>
      </div>
    </div>
  );
};

/* 3. Test / Exam Modal (with Custom Max Points & >100% Weight Guard) */
export const ExamModal: React.FC<{
  editing: ExamItem | null;
  defaultSubjectId?: string;
  subjects: Subject[];
  existingAssignments: AssignmentItem[];
  existingExams: ExamItem[];
  onClose: () => void;
  onSave: (exam: ExamItem, isEdit: boolean) => void;
}> = ({
  editing,
  defaultSubjectId,
  subjects,
  existingAssignments,
  existingExams,
  onClose,
  onSave,
}) => {
  const { lang, t } = useLanguage();
  const [title, setTitle] = useState(editing?.title || '');
  const [subjectId, setSubjectId] = useState(
    editing ? editing.subjectId : defaultSubjectId || '',
  );
  const [examType, setExamType] = useState<ExamType>(editing?.examType || 'Midterm');
  const [date, setDate] = useState(editing?.date || toISODateOffset(14));
  const [startTime, setStartTime] = useState(editing?.startTime || '09:30');
  const [venue, setVenue] = useState(editing?.venue || '');
  const [status, setStatus] = useState<ExamStatus>(editing?.status || 'Upcoming');
  const [scoreWeight, setScoreWeight] = useState(editing?.scoreWeight ?? 30);
  const [earnedScore, setEarnedScore] = useState<string>(
    editing?.earnedScore !== null && editing?.earnedScore !== undefined
      ? String(editing.earnedScore)
      : '',
  );
  const [maxScore, setMaxScore] = useState(editing?.maxScore ?? 100);
  const [confirmOver100, setConfirmOver100] = useState(false);

  const projectedSubjectWeight = useMemo(() => {
    if (!subjectId) return 0;
    const asgWeight = existingAssignments
      .filter((a) => a.subjectId === subjectId)
      .reduce((sum, a) => sum + (a.scoreWeight || 0), 0);
    const otherExamWeight = existingExams
      .filter((ex) => ex.subjectId === subjectId && ex.id !== editing?.id)
      .reduce((sum, ex) => sum + (ex.scoreWeight || 0), 0);
    return Math.round((asgWeight + otherExamWeight + (Number(scoreWeight) || 0)) * 100) / 100;
  }, [subjectId, existingAssignments, existingExams, editing?.id, scoreWeight]);

  const isOver100 = Boolean(subjectId) && projectedSubjectWeight > 100.05;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (isOver100 && !confirmOver100) return;

    onSave(
      {
        id: editing?.id || createId('ex'),
        subjectId,
        title: title.trim(),
        examType,
        date,
        startTime,
        venue: venue.trim() || 'TBA',
        status,
        scoreWeight: Math.max(0, Number(scoreWeight) || 0),
        earnedScore: earnedScore === '' ? null : Math.max(0, Number(earnedScore)),
        maxScore: Math.max(1, Number(maxScore) || 100),
      },
      Boolean(editing),
    );
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="exam-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 id="exam-modal-title" className="modal-title">
            {editing ? t.modals.exam.editTitle : t.modals.exam.addTitle}
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form id="exam-form" onSubmit={handleSubmit} className="modal-body">
          <div className="form-grid">
            <div className="form-field full-span">
              <label className="form-label" htmlFor="exam-title-input">
                {t.modals.exam.title}
              </label>
              <input
                id="exam-title-input"
                required
                className="input-control"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="exam-subject-select">
                {t.modals.exam.subject}
              </label>
              <select
                id="exam-subject-select"
                className="select-control"
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setConfirmOver100(false);
                }}
              >
                <option value="">{t.common.unassignedOption}</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="exam-type-select">
                {t.modals.exam.category}
              </label>
              <select
                id="exam-type-select"
                className="select-control"
                value={examType}
                onChange={(e) => setExamType(e.target.value as ExamType)}
              >
                {(['Quiz', 'Test', 'Midterm', 'Final Exam'] as const).map((et) => (
                  <option key={et} value={et}>
                    {formatExamType(et, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="exam-date-input">
                {t.modals.exam.date}
              </label>
              <input
                id="exam-date-input"
                type="date"
                required
                className="input-control"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="exam-time-input">
                {t.modals.exam.startTime}
              </label>
              <input
                id="exam-time-input"
                type="time"
                className="input-control"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="exam-venue-input">
                {t.modals.exam.venue}
              </label>
              <input
                id="exam-venue-input"
                className="input-control"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="exam-status-select">
                {t.modals.exam.status}
              </label>
              <select
                id="exam-status-select"
                className="select-control"
                value={status}
                onChange={(e) => setStatus(e.target.value as ExamStatus)}
              >
                {(['Upcoming', 'Studying', 'Completed'] as const).map((st) => (
                  <option key={st} value={st}>
                    {formatExamStatus(st, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="exam-weight-input">
                {t.modals.exam.scoreWeight}
              </label>
              <input
                id="exam-weight-input"
                type="number"
                min={0}
                max={100}
                step={0.5}
                className="input-control"
                value={scoreWeight}
                onChange={(e) => {
                  setScoreWeight(Number(e.target.value));
                  setConfirmOver100(false);
                }}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="exam-earned-input">
                {t.modals.exam.earnedScore}
              </label>
              <input
                id="exam-earned-input"
                type="number"
                min={0}
                step={0.5}
                placeholder={t.common.ungradedPlaceholder}
                className="input-control"
                value={earnedScore}
                onChange={(e) => setEarnedScore(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="exam-max-input">
                {t.modals.exam.maxPoints}
              </label>
              <input
                id="exam-max-input"
                type="number"
                min={1}
                step={1}
                className="input-control"
                value={maxScore}
                onChange={(e) => setMaxScore(Number(e.target.value))}
              />
            </div>
          </div>

          {isOver100 && (
            <div id="exam-weight-warning" role="alert" className="callout callout-warning">
              <div style={{ fontWeight: 600, marginBottom: 4 }}>
                {t.modals.exam.over100Msg(projectedSubjectWeight)}
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input
                  id="confirm-exam-over-100"
                  type="checkbox"
                  checked={confirmOver100}
                  onChange={(e) => setConfirmOver100(e.target.checked)}
                />
                {t.modals.exam.confirmOver100}
              </label>
            </div>
          )}
        </form>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button
            type="submit"
            form="exam-form"
            className="btn btn-primary"
            disabled={isOver100 && !confirmOver100}
          >
            {editing ? t.modals.exam.saveEdit : t.modals.exam.saveCreate}
          </button>
        </div>
      </div>
    </div>
  );
};

/* 4. Activity / Important Date Modal (Supports both Add and Edit) */
export const ActivityModal: React.FC<{
  editing?: ActivityItem | null;
  defaultDate?: string;
  onClose: () => void;
  onSave: (item: ActivityItem, isEdit: boolean) => void;
}> = ({ editing = null, defaultDate, onClose, onSave }) => {
  const { lang, t } = useLanguage();
  const [title, setTitle] = useState(editing?.title || '');
  const [category, setCategory] = useState<ActivityCategory>(
    editing?.category || 'Club / Society',
  );
  const [date, setDate] = useState(editing?.date || defaultDate || toISODateOffset(3));
  const [time, setTime] = useState(editing?.time ?? '18:00');
  const [location, setLocation] = useState(editing?.location || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave(
      {
        id: editing?.id || createId('act'),
        title: title.trim(),
        category,
        date,
        time,
        location: location.trim(),
        completed: editing?.completed ?? false,
      },
      Boolean(editing),
    );
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="activity-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 id="activity-modal-title" className="modal-title">
            {editing ? t.modals.activity.editTitle : t.modals.activity.addTitle}
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form id="activity-form" onSubmit={handleSubmit} className="modal-body">
          <div className="form-grid">
            <div className="form-field full-span">
              <label className="form-label" htmlFor="activity-title-input">
                {t.modals.activity.title}
              </label>
              <input
                id="activity-title-input"
                required
                className="input-control"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="activity-category-select">
                {t.modals.activity.category}
              </label>
              <select
                id="activity-category-select"
                className="select-control"
                value={category}
                onChange={(e) => setCategory(e.target.value as ActivityCategory)}
              >
                {(
                  [
                    'Club / Society',
                    'Academic Milestone',
                    'Workshop',
                    'Career Event',
                    'Personal',
                  ] as const
                ).map((cat) => (
                  <option key={cat} value={cat}>
                    {formatActivityCategory(cat, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="activity-date-input">
                {t.modals.activity.date}
              </label>
              <input
                id="activity-date-input"
                type="date"
                required
                className="input-control"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="activity-time-input">
                {t.modals.activity.time}
              </label>
              <input
                id="activity-time-input"
                type="time"
                className="input-control"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="activity-location-input">
                {t.modals.activity.location}
              </label>
              <input
                id="activity-location-input"
                className="input-control"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
          </div>
        </form>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button type="submit" form="activity-form" className="btn btn-primary">
            {editing ? t.modals.activity.saveEdit : t.modals.activity.saveCreate}
          </button>
        </div>
      </div>
    </div>
  );
};

/* 5. Internship / Job Application Modal */
export const InternshipModal: React.FC<{
  editing: InternshipApplication | null;
  defaultStage?: InternshipStage;
  onClose: () => void;
  onSave: (item: InternshipApplication, isEdit: boolean) => void;
}> = ({ editing, defaultStage = 'Saved', onClose, onSave }) => {
  const { lang, t } = useLanguage();
  const [company, setCompany] = useState(editing?.company || '');
  const [role, setRole] = useState(editing?.role || '');
  const [location, setLocation] = useState(editing?.location || '');
  const [stage, setStage] = useState<InternshipStage>(editing?.stage || defaultStage);
  const [deadline, setDeadline] = useState(editing?.deadline || toISODateOffset(10));
  const [appliedDate, setAppliedDate] = useState(editing?.appliedDate || '');
  const [link, setLink] = useState(editing?.link || '');
  const [notes, setNotes] = useState(editing?.notes || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    onSave(
      {
        id: editing?.id || createId('int'),
        company: company.trim(),
        role: role.trim(),
        location: location.trim() || '—',
        stage,
        deadline,
        appliedDate: appliedDate || undefined,
        link: link.trim() || undefined,
        notes: notes.trim() || undefined,
      },
      Boolean(editing),
    );
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="internship-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 id="internship-modal-title" className="modal-title">
            {editing ? t.modals.internship.editTitle : t.modals.internship.addTitle}
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form id="internship-form" onSubmit={handleSubmit} className="modal-body">
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label" htmlFor="intern-company-input">
                {t.modals.internship.company}
              </label>
              <input
                id="intern-company-input"
                required
                className="input-control"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="intern-role-input">
                {t.modals.internship.role}
              </label>
              <input
                id="intern-role-input"
                required
                className="input-control"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="intern-stage-select">
                {t.modals.internship.stage}
              </label>
              <select
                id="intern-stage-select"
                className="select-control"
                value={stage}
                onChange={(e) => setStage(e.target.value as InternshipStage)}
              >
                {(['Saved', 'Applied', 'OA', 'Interview', 'Offer', 'Archived'] as const).map(
                  (st) => (
                    <option key={st} value={st}>
                      {formatInternshipStage(st, lang)}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="intern-location-input">
                {t.modals.internship.location}
              </label>
              <input
                id="intern-location-input"
                className="input-control"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="intern-deadline-input">
                {t.modals.internship.deadline}
              </label>
              <input
                id="intern-deadline-input"
                type="date"
                className="input-control"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="intern-applied-input">
                {t.modals.internship.appliedDate}
              </label>
              <input
                id="intern-applied-input"
                type="date"
                className="input-control"
                value={appliedDate}
                onChange={(e) => setAppliedDate(e.target.value)}
              />
            </div>

            <div className="form-field full-span">
              <label className="form-label" htmlFor="intern-url-input">
                {t.modals.internship.portalUrl}
              </label>
              <input
                id="intern-url-input"
                type="url"
                className="input-control"
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
            </div>

            <div className="form-field full-span">
              <label className="form-label" htmlFor="intern-notes-input">
                {t.modals.internship.notes}
              </label>
              <input
                id="intern-notes-input"
                className="input-control"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
        </form>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button type="submit" form="internship-form" className="btn btn-primary">
            {editing ? t.modals.internship.saveEdit : t.modals.internship.saveCreate}
          </button>
        </div>
      </div>
    </div>
  );
};

/* 6. Unified Score Weights, Custom Max Points & "What-If" Grade Simulator Modal */
interface AssessmentDraft {
  scoreWeight: number;
  earnedScore: number | null;
  maxScore: number;
  whatIfScore: number | null;
}

export const WeightsManagerModal: React.FC<{
  initialSubjectId?: string;
  subjects: Subject[];
  assignments: AssignmentItem[];
  exams: ExamItem[];
  gpaScale: GpaScale;
  onSaveBatch: (
    assignmentPatches: Array<{
      id: string;
      scoreWeight: number;
      earnedScore: number | null;
      maxScore: number;
    }>,
    examPatches: Array<{
      id: string;
      scoreWeight: number;
      earnedScore: number | null;
      maxScore: number;
    }>,
    targetPatch?: { subjectId: string; targetGrade: number },
  ) => void;
  onClose: () => void;
}> = ({
  initialSubjectId,
  subjects,
  assignments,
  exams,
  gpaScale,
  onSaveBatch,
  onClose,
}) => {
  const { lang, t } = useLanguage();
  const [selectedSubId, setSelectedSubId] = useState(
    initialSubjectId || subjects[0]?.id || '',
  );
  const [confirmOver100, setConfirmOver100] = useState(false);

  const [asgDrafts, setAsgDrafts] = useState<Record<string, AssessmentDraft>>(() => {
    const map: Record<string, AssessmentDraft> = {};
    for (const a of assignments) {
      map[a.id] = {
        scoreWeight: a.scoreWeight,
        earnedScore: a.earnedScore,
        maxScore: a.maxScore || 100,
        whatIfScore: null,
      };
    }
    return map;
  });

  const [examDrafts, setExamDrafts] = useState<Record<string, AssessmentDraft>>(() => {
    const map: Record<string, AssessmentDraft> = {};
    for (const ex of exams) {
      map[ex.id] = {
        scoreWeight: ex.scoreWeight,
        earnedScore: ex.earnedScore,
        maxScore: ex.maxScore || 100,
        whatIfScore: null,
      };
    }
    return map;
  });

  const activeSubject = subjects.find((s) => s.id === selectedSubId);
  const [targetPct, setTargetPct] = useState<number>(activeSubject?.targetGrade ?? 85);

  const handleSubjectSwitch = (newId: string) => {
    setSelectedSubId(newId);
    setConfirmOver100(false);
    const nextSub = subjects.find((s) => s.id === newId);
    setTargetPct(nextSub?.targetGrade ?? 85);
  };

  const draftAssignmentsForSubject = useMemo(() => {
    return assignments
      .filter((a) => a.subjectId === selectedSubId)
      .map((a) => {
        const d = asgDrafts[a.id];
        return d
          ? {
              ...a,
              scoreWeight: d.scoreWeight,
              earnedScore: d.earnedScore,
              maxScore: d.maxScore,
            }
          : a;
      });
  }, [assignments, selectedSubId, asgDrafts]);

  const draftExamsForSubject = useMemo(() => {
    return exams
      .filter((e) => e.subjectId === selectedSubId)
      .map((e) => {
        const d = examDrafts[e.id];
        return d
          ? {
              ...e,
              scoreWeight: d.scoreWeight,
              earnedScore: d.earnedScore,
              maxScore: d.maxScore,
            }
          : e;
      });
  }, [exams, selectedSubId, examDrafts]);

  // Simulated ("What-If") assessments combine actual earnedScore or hypothetical whatIfScore
  const simulatedSummary = useMemo(() => {
    if (!activeSubject) return null;
    const simAsgs = draftAssignmentsForSubject.map((a) => {
      const wi = asgDrafts[a.id]?.whatIfScore;
      return wi !== null && wi !== undefined ? { ...a, earnedScore: wi } : a;
    });
    const simExams = draftExamsForSubject.map((e) => {
      const wi = examDrafts[e.id]?.whatIfScore;
      return wi !== null && wi !== undefined ? { ...e, earnedScore: wi } : e;
    });
    return computeSubjectGradeSummary(activeSubject, simAsgs, simExams);
  }, [activeSubject, draftAssignmentsForSubject, draftExamsForSubject, asgDrafts, examDrafts]);

  const actualSummary = useMemo(() => {
    if (!activeSubject) return null;
    return computeSubjectGradeSummary(
      activeSubject,
      draftAssignmentsForSubject,
      draftExamsForSubject,
    );
  }, [activeSubject, draftAssignmentsForSubject, draftExamsForSubject]);

  // Check if ANY subject in the drafts exceeds 100% weight
  const overAllocatedSubjects = useMemo(() => {
    const list: Array<{ code: string; total: number }> = [];
    for (const sub of subjects) {
      const subAsgs = assignments
        .filter((a) => a.subjectId === sub.id)
        .map((a) => ({ ...a, ...(asgDrafts[a.id] || {}) }));
      const subExs = exams
        .filter((e) => e.subjectId === sub.id)
        .map((e) => ({ ...e, ...(examDrafts[e.id] || {}) }));
      const s = computeSubjectGradeSummary(sub, subAsgs, subExs);
      if (s.rawTotalAllocatedWeight > 100.05) {
        list.push({ code: sub.code, total: s.totalAllocatedWeight });
      }
    }
    return list;
  }, [subjects, assignments, exams, asgDrafts, examDrafts]);

  const hasWhatIfActive = useMemo(() => {
    return (
      Object.values(asgDrafts).some((d) => d.whatIfScore !== null) ||
      Object.values(examDrafts).some((d) => d.whatIfScore !== null)
    );
  }, [asgDrafts, examDrafts]);

  const targetRequirement = useMemo(() => {
    if (!simulatedSummary) return null;
    return computeTargetGradeRequirement(simulatedSummary, targetPct, lang);
  }, [simulatedSummary, targetPct, lang]);

  const handleSave = () => {
    if (overAllocatedSubjects.length > 0 && !confirmOver100) return;

    const asgPatches = assignments.map((a) => {
      const d = asgDrafts[a.id];
      return {
        id: a.id,
        scoreWeight: d ? d.scoreWeight : a.scoreWeight,
        earnedScore: d ? d.earnedScore : a.earnedScore,
        maxScore: d ? Math.max(1, d.maxScore || 100) : a.maxScore,
      };
    });

    const exPatches = exams.map((ex) => {
      const d = examDrafts[ex.id];
      return {
        id: ex.id,
        scoreWeight: d ? d.scoreWeight : ex.scoreWeight,
        earnedScore: d ? d.earnedScore : ex.earnedScore,
        maxScore: d ? Math.max(1, d.maxScore || 100) : ex.maxScore,
      };
    });

    onSaveBatch(
      asgPatches,
      exPatches,
      activeSubject ? { subjectId: activeSubject.id, targetGrade: targetPct } : undefined,
    );
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="weights-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 id="weights-modal-title" className="modal-title">
            {t.modals.weights.title}
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          {subjects.length === 0 ? (
            <div className="callout">{t.modals.weights.noSubjects}</div>
          ) : (
            <>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <label className="form-label" htmlFor="weights-subject-select">
                    {t.modals.weights.subjectLabel}
                  </label>
                  <select
                    id="weights-subject-select"
                    className="select-control"
                    value={selectedSubId}
                    onChange={(e) => handleSubjectSwitch(e.target.value)}
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} — {s.name} ({s.credits} {t.common.creditsShort})
                      </option>
                    ))}
                  </select>
                </div>

                {actualSummary && (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span
                      className={`badge badge-mono ${
                        actualSummary.weightStatus === 'exact'
                          ? 'status-Submitted'
                          : actualSummary.weightStatus === 'over'
                            ? 'urgency-High'
                            : 'urgency-Medium'
                      }`}
                    >
                      {t.modals.weights.totalWeight(actualSummary.totalAllocatedWeight)}
                    </span>
                    <span className="badge badge-mono tag-slate">
                      {actualSummary.currentAveragePercent !== null &&
                      actualSummary.rawAveragePercent !== null
                        ? t.modals.weights.actualWithGrade(
                            actualSummary.currentAveragePercent.toFixed(1),
                            percentToLetterAndGpa(actualSummary.rawAveragePercent, gpaScale).letter,
                          )
                        : t.modals.weights.actualNoGrade}
                    </span>
                    {hasWhatIfActive &&
                      simulatedSummary &&
                      simulatedSummary.currentAveragePercent !== null &&
                      simulatedSummary.rawAveragePercent !== null && (
                        <span className="badge badge-mono tag-teal">
                          {t.modals.weights.whatIfWithGrade(
                            simulatedSummary.currentAveragePercent.toFixed(1),
                            percentToLetterAndGpa(
                              simulatedSummary.rawAveragePercent,
                              gpaScale,
                            ).letter,
                          )}
                        </span>
                      )}
                  </div>
                )}
              </div>

              {/* Target Grade / What-If Bar */}
              {targetRequirement && (
                <div
                  className="callout"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Target size={15} />
                    <strong>{t.modals.weights.targetCalcTitle}</strong>
                    <span>{targetRequirement.message}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <label className="form-label" htmlFor="weights-target-pct">
                      {t.modals.weights.goalLabel}
                    </label>
                    <input
                      id="weights-target-pct"
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      className="input-control"
                      style={{ width: 68, padding: '3px 7px' }}
                      value={targetPct}
                      onChange={(e) =>
                        setTargetPct(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                      }
                    />
                    <span className="badge badge-mono tag-ochre">
                      {percentToLetterAndGpa(targetPct, gpaScale).letter}
                    </span>
                  </div>
                </div>
              )}

              <div className="db-container">
                <div className="table-scroll">
                  <table className="notion-table notion-table-compact">
                    <thead>
                      <tr>
                        <th>{t.modals.weights.colAssessment}</th>
                        <th>{t.modals.weights.colKind}</th>
                        <th className="col-db-weight">{t.modals.weights.colWeight}</th>
                        <th className="col-db-score">{t.modals.weights.colActual}</th>
                        <th style={{ textAlign: 'right' }}>{t.modals.weights.colWhatIf}</th>
                        <th style={{ textAlign: 'right' }}>{t.modals.weights.colWeightedPts}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {draftAssignmentsForSubject.length === 0 &&
                      draftExamsForSubject.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="empty-state">
                            {t.modals.weights.emptyAssessments}
                          </td>
                        </tr>
                      ) : (
                        <>
                          {draftAssignmentsForSubject.map((a) => {
                            const draft = asgDrafts[a.id];
                            const effectiveScore =
                              draft?.whatIfScore !== null && draft?.whatIfScore !== undefined
                                ? draft.whatIfScore
                                : a.earnedScore;
                            const contrib =
                              effectiveScore !== null && a.maxScore > 0
                                ? (
                                    Math.round(
                                      (effectiveScore / a.maxScore) * a.scoreWeight * 100,
                                    ) / 100
                                  ).toFixed(2)
                                : '—';

                            return (
                              <tr key={a.id}>
                                <td className="cell-wrap-title">{a.title}</td>
                                <td>
                                  <span className="badge status-Not-Started">
                                    {t.modals.weights.assignmentKind(
                                      formatWorkType(a.workType, lang),
                                    )}
                                  </span>
                                </td>
                                <td className="col-db-weight">
                                  <div className="inline-weight-group">
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      step={0.5}
                                      aria-label={t.modals.weights.weightAria(a.title)}
                                      className="inline-number-input inline-num-compact"
                                      value={a.scoreWeight}
                                      onChange={(e) => {
                                        setConfirmOver100(false);
                                        setAsgDrafts((prev) => ({
                                          ...prev,
                                          [a.id]: {
                                            ...prev[a.id],
                                            scoreWeight: Math.max(0, Number(e.target.value) || 0),
                                          },
                                        }));
                                      }}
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
                                      aria-label={t.modals.weights.actualAria(a.title)}
                                      className="inline-number-input inline-num-compact"
                                      value={a.earnedScore ?? ''}
                                      onChange={(e) =>
                                        setAsgDrafts((prev) => ({
                                          ...prev,
                                          [a.id]: {
                                            ...prev[a.id],
                                            earnedScore:
                                              e.target.value === ''
                                                ? null
                                                : Math.max(0, Number(e.target.value)),
                                          },
                                        }))
                                      }
                                    />
                                    <span className="inline-score-sep">/</span>
                                    <input
                                      type="number"
                                      min={1}
                                      step={1}
                                      aria-label={t.modals.weights.maxAria(a.title)}
                                      className="inline-number-input inline-num-max"
                                      value={a.maxScore}
                                      onChange={(e) =>
                                        setAsgDrafts((prev) => ({
                                          ...prev,
                                          [a.id]: {
                                            ...prev[a.id],
                                            maxScore: Math.max(1, Number(e.target.value) || 100),
                                          },
                                        }))
                                      }
                                    />
                                  </div>
                                </td>
                                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                  <input
                                    type="number"
                                    min={0}
                                    step={0.5}
                                    placeholder={t.common.simulatePlaceholder}
                                    aria-label={t.modals.weights.whatIfAria(a.title)}
                                    className="inline-number-input"
                                    style={{ width: 70 }}
                                    value={draft?.whatIfScore ?? ''}
                                    onChange={(e) =>
                                      setAsgDrafts((prev) => ({
                                        ...prev,
                                        [a.id]: {
                                          ...prev[a.id],
                                          whatIfScore:
                                            e.target.value === ''
                                              ? null
                                              : Math.max(0, Number(e.target.value)),
                                        },
                                      }))
                                    }
                                  />
                                </td>
                                <td
                                  style={{
                                    textAlign: 'right',
                                    fontFamily: 'var(--font-mono)',
                                    fontSize: 12,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {contrib !== '—' ? `${contrib} / ${a.scoreWeight}%` : '—'}
                                </td>
                              </tr>
                            );
                          })}

                          {draftExamsForSubject.map((ex) => {
                            const draft = examDrafts[ex.id];
                            const effectiveScore =
                              draft?.whatIfScore !== null && draft?.whatIfScore !== undefined
                                ? draft.whatIfScore
                                : ex.earnedScore;
                            const contrib =
                              effectiveScore !== null && ex.maxScore > 0
                                ? (
                                    Math.round(
                                      (effectiveScore / ex.maxScore) * ex.scoreWeight * 100,
                                    ) / 100
                                  ).toFixed(2)
                                : '—';

                            return (
                              <tr key={ex.id}>
                                <td className="cell-wrap-title">{ex.title}</td>
                                <td>
                                  <span className="badge tag-amber">
                                    {formatExamType(ex.examType, lang)}
                                  </span>
                                </td>
                                <td className="col-db-weight">
                                  <div className="inline-weight-group">
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      step={0.5}
                                      aria-label={t.modals.weights.weightAria(ex.title)}
                                      className="inline-number-input inline-num-compact"
                                      value={ex.scoreWeight}
                                      onChange={(e) => {
                                        setConfirmOver100(false);
                                        setExamDrafts((prev) => ({
                                          ...prev,
                                          [ex.id]: {
                                            ...prev[ex.id],
                                            scoreWeight: Math.max(0, Number(e.target.value) || 0),
                                          },
                                        }));
                                      }}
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
                                      aria-label={t.modals.weights.actualAria(ex.title)}
                                      className="inline-number-input inline-num-compact"
                                      value={ex.earnedScore ?? ''}
                                      onChange={(e) =>
                                        setExamDrafts((prev) => ({
                                          ...prev,
                                          [ex.id]: {
                                            ...prev[ex.id],
                                            earnedScore:
                                              e.target.value === ''
                                                ? null
                                                : Math.max(0, Number(e.target.value)),
                                          },
                                        }))
                                      }
                                    />
                                    <span className="inline-score-sep">/</span>
                                    <input
                                      type="number"
                                      min={1}
                                      step={1}
                                      aria-label={t.modals.weights.maxAria(ex.title)}
                                      className="inline-number-input inline-num-max"
                                      value={ex.maxScore}
                                      onChange={(e) =>
                                        setExamDrafts((prev) => ({
                                          ...prev,
                                          [ex.id]: {
                                            ...prev[ex.id],
                                            maxScore: Math.max(1, Number(e.target.value) || 100),
                                          },
                                        }))
                                      }
                                    />
                                  </div>
                                </td>
                                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                  <input
                                    type="number"
                                    min={0}
                                    step={0.5}
                                    placeholder={t.common.simulatePlaceholder}
                                    aria-label={t.modals.weights.whatIfAria(ex.title)}
                                    className="inline-number-input"
                                    style={{ width: 70 }}
                                    value={draft?.whatIfScore ?? ''}
                                    onChange={(e) =>
                                      setExamDrafts((prev) => ({
                                        ...prev,
                                        [ex.id]: {
                                          ...prev[ex.id],
                                          whatIfScore:
                                            e.target.value === ''
                                              ? null
                                              : Math.max(0, Number(e.target.value)),
                                        },
                                      }))
                                    }
                                  />
                                </td>
                                <td
                                  style={{
                                    textAlign: 'right',
                                    fontFamily: 'var(--font-mono)',
                                    fontSize: 12,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {contrib !== '—' ? `${contrib} / ${ex.scoreWeight}%` : '—'}
                                </td>
                              </tr>
                            );
                          })}
                        </>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Over-100% Course Weight Guard */}
              {overAllocatedSubjects.length > 0 && (
                <div
                  id="weights-over-100-warning"
                  role="alert"
                  className="callout callout-danger"
                  style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
                >
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <AlertTriangle size={14} /> {t.modals.weights.over100Heading}
                  </strong>
                  <div>
                    {overAllocatedSubjects
                      .map((item) => `${item.code}: ${item.total}%`)
                      .join(' · ')}{' '}
                    {t.modals.weights.over100Suffix}
                  </div>
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      id="confirm-over-100-weights"
                      type="checkbox"
                      checked={confirmOver100}
                      onChange={(e) => setConfirmOver100(e.target.checked)}
                    />
                    {t.modals.weights.confirmOver100}
                  </label>
                </div>
              )}
            </>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            {t.common.cancel}
          </button>
          {subjects.length > 0 && (
            <button
              type="button"
              id="btn-save-weights-modal"
              className="btn btn-primary"
              disabled={overAllocatedSubjects.length > 0 && !confirmOver100}
              onClick={handleSave}
            >
              {t.modals.weights.saveBtn}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* 7. Workspace Settings, Language, Multi-Semester Manager, GPA Scale & JSON Backup Modal */
export const BackupSettingsModal: React.FC<{
  state: AcademicState;
  accountEmail?: string | null;
  isSignedIn: boolean;
  syncStatusLabel: string;
  isExportingPdf: boolean;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onToggleGpaScale: (scale: GpaScale) => void;
  onExportIcs: () => void;
  onExportPdf: () => Promise<void> | void;
  onUpdateWorkspaceMeta: (
    studentName: string,
    activeSemesterTitle: string,
    gpaScale: GpaScale,
  ) => void;
  onAddSemester: (title: string) => void;
  onRenameSemester: (semesterId: string, newTitle: string) => void;
  onSwitchSemester: (semesterId: string) => void;
  onDeleteSemester: (semesterId: string) => void;
  onLoadSampleSemester: () => void;
  onLoadNotion2627S1: () => void;
  onImportState: (rawState: unknown) => void;
  onClearAll: () => void;
  onClose: () => void;
}> = ({
  state,
  accountEmail,
  isSignedIn,
  syncStatusLabel,
  isExportingPdf,
  onSignInGoogle,
  onSignOutGoogle,
  onToggleGpaScale,
  onExportIcs,
  onExportPdf,
  onUpdateWorkspaceMeta,
  onAddSemester,
  onRenameSemester,
  onSwitchSemester,
  onDeleteSemester,
  onLoadSampleSemester,
  onLoadNotion2627S1,
  onImportState,
  onClearAll,
  onClose,
}) => {
  const { lang, setLang, t } = useLanguage();
  const [semesterTitle, setSemesterTitle] = useState(state.semesterTitle);
  const [studentName, setStudentName] = useState(state.studentName);
  const [gpaScale, setGpaScale] = useState<GpaScale>(state.gpaScale);
  const [newTermTitle, setNewTermTitle] = useState('');
  const [editingSemId, setEditingSemId] = useState<string | null>(null);
  const [editingSemDraft, setEditingSemDraft] = useState('');
  const [feedback, setFeedback] = useState('');
  const importInputRef = useRef<HTMLInputElement>(null);

  const handleSelectLanguage = (nextLang: 'en' | 'zh-HK') => {
    setLang(nextLang);
    setFeedback(
      nextLang === 'zh-HK'
        ? t.settings.languageFeedbackZh
        : t.settings.languageFeedbackEn,
    );
  };

  const handleSelectGpaScale = (nextScale: GpaScale) => {
    setGpaScale(nextScale);
    if (nextScale !== state.gpaScale) {
      onToggleGpaScale(nextScale);
    }
    setFeedback(
      t.settings.gpaFeedback(
        nextScale,
        nextScale === '4.3' ? 'A+ = 4.3' : 'A = 4.0',
      ),
    );
  };

  const handleCommitRowRename = (sem: SemesterTerm) => {
    const trimmed = editingSemDraft.trim().slice(0, 120);
    if (!trimmed) return;
    onRenameSemester(sem.id, trimmed);
    if (sem.id === state.activeSemesterId) {
      setSemesterTitle(trimmed);
    }
    setEditingSemId(null);
    setEditingSemDraft('');
    setFeedback(t.settings.renamedFeedback(trimmed));
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studydesk-backup-${toISODateOffset(0)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback(t.settings.exportedJsonFeedback);
  };

  const handleImportJSON = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!validateImportedState(parsed)) {
        setFeedback(t.settings.importInvalidFeedback);
        return;
      }
      onImportState(parsed);
      setFeedback(t.settings.importSuccessFeedback);
    } catch {
      setFeedback(t.settings.importParseErrorFeedback);
    }
  };

  const handleCreateTerm = () => {
    const trimmed = newTermTitle.trim();
    if (!trimmed) return;
    onAddSemester(trimmed);
    setSemesterTitle(trimmed);
    setNewTermTitle('');
    setFeedback(t.settings.createdFeedback(trimmed));
  };

  const handleSaveSettings = () => {
    onUpdateWorkspaceMeta(
      studentName.trim() || 'My Termfolio',
      semesterTitle.trim().slice(0, 120) || 'Fall 2026',
      gpaScale,
    );
    onClose();
  };

  const cutoffs = getGpaCutoffs(gpaScale);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 id="settings-modal-title" className="modal-title">
            {t.settings.title}
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          {/* Interface Language (English / 繁體中文) */}
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 8,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <strong>{t.settings.languageHeading}</strong>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                {t.settings.languageDesc}
              </div>
            </div>
            <div
              className="segmented-tabs"
              role="radiogroup"
              aria-label={t.settings.languageAria}
            >
              <button
                type="button"
                id="settings-lang-en"
                role="radio"
                aria-checked={lang === 'en'}
                className={`segmented-tab ${lang === 'en' ? 'active' : ''}`}
                onClick={() => handleSelectLanguage('en')}
              >
                {t.languageNameEn}
              </button>
              <button
                type="button"
                id="settings-lang-zh"
                role="radio"
                aria-checked={lang === 'zh-HK'}
                className={`segmented-tab ${lang === 'zh-HK' ? 'active' : ''}`}
                onClick={() => handleSelectLanguage('zh-HK')}
              >
                {t.languageNameZh}
              </button>
            </div>
          </div>

          {/* Cross-Device Google Account Sync */}
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 8,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <strong>{t.settings.googleSyncHeading}</strong>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                {isSignedIn
                  ? t.settings.googleSyncSignedIn(
                      accountEmail || t.sidebar.googleAccountFallback,
                      syncStatusLabel,
                    )
                  : t.settings.googleSyncSignedOut}
              </div>
            </div>
            <div>
              {isSignedIn ? (
                <button
                  type="button"
                  id="btn-settings-google-signout"
                  className="btn btn-sm"
                  onClick={onSignOutGoogle}
                >
                  {t.sidebar.signOut}
                </button>
              ) : (
                <button
                  type="button"
                  id="btn-settings-google-signin"
                  className="btn btn-sm btn-primary"
                  onClick={onSignInGoogle}
                >
                  {t.sidebar.signInGoogle}
                </button>
              )}
            </div>
          </div>

          {/* GPA Scale Configuration (4.0 / 4.3) */}
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 8,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <strong>{t.settings.gpaHeading}</strong>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {t.settings.gpaDesc}
                </div>
              </div>
              <div
                className="segmented-tabs"
                role="radiogroup"
                aria-label={t.settings.gpaScaleAria}
              >
                <button
                  type="button"
                  id="settings-gpa-4-0"
                  role="radio"
                  aria-checked={gpaScale === '4.0'}
                  className={`segmented-tab ${gpaScale === '4.0' ? 'active' : ''}`}
                  onClick={() => handleSelectGpaScale('4.0')}
                >
                  {t.settings.gpa40}
                </button>
                <button
                  type="button"
                  id="settings-gpa-4-3"
                  role="radio"
                  aria-checked={gpaScale === '4.3'}
                  className={`segmented-tab ${gpaScale === '4.3' ? 'active' : ''}`}
                  onClick={() => handleSelectGpaScale('4.3')}
                >
                  {t.settings.gpa43}
                </button>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 11.5 }}>
              {cutoffs.map((c) => (
                <span key={c.letter} className="badge badge-mono status-Not-Started">
                  {c.letter}: &ge;{c.minPercent}% ({c.points.toFixed(1)})
                </span>
              ))}
            </div>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label className="form-label" htmlFor="settings-workspace-name">
                {t.settings.workspaceName}
              </label>
              <input
                id="settings-workspace-name"
                className="input-control"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="settings-semester-label">
                {t.settings.activeSemesterTitle}
              </label>
              <input
                id="settings-semester-label"
                className="input-control"
                maxLength={120}
                value={semesterTitle}
                onChange={(e) => setSemesterTitle(e.target.value)}
              />
            </div>
          </div>

          {/* Multi-Semester Archive & Switcher (with Per-Row Rename) */}
          <div
            style={{
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <strong>{t.settings.semestersHeading(state.semesters.length)}</strong>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {state.semesters.map((sem: SemesterTerm) => {
                const isActive = sem.id === state.activeSemesterId;
                const isEditingThis = editingSemId === sem.id;
                return (
                  <div
                    key={sem.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                      padding: '7px 10px',
                      borderRadius: 6,
                      border: '1px solid var(--border-subtle)',
                      background: isActive ? 'var(--accent-primary-soft)' : 'var(--bg-subtle)',
                    }}
                  >
                    {isEditingThis ? (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          flex: 1,
                          minWidth: 180,
                        }}
                      >
                        <input
                          id={`input-settings-rename-${sem.id}`}
                          className="input-control"
                          style={{ flex: 1, padding: '4px 8px' }}
                          maxLength={120}
                          autoFocus
                          aria-label={t.settings.renameInputAria(sem.title)}
                          value={editingSemDraft}
                          onChange={(e) => setEditingSemDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleCommitRowRename(sem);
                            } else if (e.key === 'Escape') {
                              setEditingSemId(null);
                              setEditingSemDraft('');
                            }
                          }}
                        />
                        <button
                          type="button"
                          id={`btn-settings-save-rename-${sem.id}`}
                          className="btn btn-sm btn-primary"
                          onClick={() => handleCommitRowRename(sem)}
                        >
                          <Check size={12} /> {t.common.save}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            setEditingSemId(null);
                            setEditingSemDraft('');
                          }}
                        >
                          {t.common.cancel}
                        </button>
                      </div>
                    ) : (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <strong>{sem.title}</strong>
                          <span className="badge badge-mono status-Not-Started">
                            {t.settings.coursesCount(sem.subjects.length)}
                          </span>
                          {isActive && (
                            <span className="badge status-Submitted">
                              {t.common.active}
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <button
                            type="button"
                            id={`btn-settings-rename-${sem.id}`}
                            className="btn btn-sm"
                            aria-label={t.settings.renameAria(sem.title)}
                            onClick={() => {
                              setEditingSemId(sem.id);
                              setEditingSemDraft(sem.title);
                            }}
                          >
                            <Pencil size={12} /> {t.settings.renameBtn}
                          </button>
                          {!isActive && (
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => {
                                onSwitchSemester(sem.id);
                                setSemesterTitle(sem.title);
                              }}
                            >
                              {t.settings.switchBtn}
                            </button>
                          )}
                          {state.semesters.length > 1 && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              aria-label={t.settings.deleteAria(sem.title)}
                              onClick={() => onDeleteSemester(sem.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="new-semester-title-input"
                className="input-control"
                style={{ flex: 1 }}
                placeholder={t.settings.newTermPlaceholder}
                value={newTermTitle}
                onChange={(e) => setNewTermTitle(e.target.value)}
              />
              <button
                type="button"
                id="btn-create-semester"
                className="btn"
                onClick={handleCreateTerm}
              >
                <Plus size={13} /> {t.settings.addSemesterBtn}
              </button>
            </div>
          </div>

          {/* Exports & Portable JSON Backup */}
          <div
            style={{
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <strong>{t.settings.exportsHeading}</strong>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              {t.settings.exportsDesc}
            </div>

            <input
              id="input-import-json"
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={(e) => handleImportJSON(e.target.files?.[0])}
            />

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                id="btn-settings-export-ics"
                className="btn"
                onClick={() => {
                  onExportIcs();
                  setFeedback(t.settings.exportedIcsFeedback);
                }}
              >
                <CalendarPlus size={14} /> {t.settings.exportIcs}
              </button>
              <button
                type="button"
                id="btn-settings-export-pdf"
                className="btn"
                disabled={isExportingPdf}
                onClick={() => {
                  void Promise.resolve(onExportPdf()).then(() => {
                    setFeedback(t.settings.exportedPdfFeedback);
                  });
                }}
              >
                <FileDown size={14} />{' '}
                {isExportingPdf ? t.settings.exportingPdf : t.settings.exportPdf}
              </button>
              <button
                type="button"
                id="btn-settings-export-json"
                className="btn"
                onClick={handleExportJSON}
              >
                <Download size={14} /> {t.settings.exportJson}
              </button>
              <button
                type="button"
                id="btn-settings-import-json"
                className="btn"
                onClick={() => importInputRef.current?.click()}
              >
                <FileUp size={14} /> {t.settings.importJson}
              </button>
            </div>
          </div>

          {/* Demo Onboarding, 2627 S1 Planner Preset & Reset */}
          <div
            style={{
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <strong>{t.settings.presetsHeading}</strong>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              {t.settings.presetsDesc}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                id="btn-settings-load-2627s1"
                className="btn btn-primary"
                onClick={() => {
                  onLoadNotion2627S1();
                  setSemesterTitle('2627 S1');
                  setFeedback(t.settings.load2627S1Feedback);
                }}
              >
                <Sparkles size={14} /> {t.settings.load2627S1}
              </button>
              <button
                type="button"
                id="btn-settings-load-sample"
                className="btn"
                onClick={() => {
                  onLoadSampleSemester();
                  setFeedback(t.settings.loadSampleFeedback);
                }}
              >
                <Sparkles size={14} /> {t.settings.loadSample}
              </button>
              <button
                type="button"
                id="btn-settings-clear-all"
                className="btn btn-danger"
                onClick={() => {
                  onClearAll();
                  setFeedback(t.settings.clearAllFeedback);
                }}
              >
                <Trash2 size={14} /> {t.settings.clearAll}
              </button>
            </div>
          </div>

          {feedback && <div className="callout callout-success">{feedback}</div>}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            {t.common.close}
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSaveSettings}>
            {t.settings.saveSettings}
          </button>
        </div>
      </div>
    </div>
  );
};
