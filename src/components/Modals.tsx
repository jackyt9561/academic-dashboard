import React, { useRef, useState } from 'react';
import {
  CalendarClock,
  Download,
  FileUp,
  Plus,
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
  InternshipApplication,
  InternshipStage,
  Subject,
  TimetableSlot,
  UrgencyLevel,
} from '../types';
import {
  computeSubjectGradeSummary,
  createId,
  toISODateOffset,
  validateImportedState,
} from '../utils/academicMath';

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

/* 1. Subject Modal (Merged with Weekly Class Schedule & Venues) */
export const SubjectModal: React.FC<{
  editing: Subject | null;
  initialSlots: TimetableSlot[];
  onClose: () => void;
  onSave: (subject: Subject, slots: TimetableSlot[], isEdit: boolean) => void;
  onDelete?: (id: string) => void;
}> = ({ editing, initialSlots, onClose, onSave, onDelete }) => {
  const [code, setCode] = useState(editing?.code || '');
  const [name, setName] = useState(editing?.name || '');
  const [instructor, setInstructor] = useState(editing?.instructor || '');
  const [credits, setCredits] = useState(editing?.credits ?? 3);
  const [semester, setSemester] = useState(editing?.semester || '');
  const [colorTag, setColorTag] = useState<Subject['colorTag']>(
    editing?.colorTag || 'sage',
  );
  const [notes, setNotes] = useState(editing?.notes || '');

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
    setSessions((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  };

  const handleRemoveSession = (id: string) => {
    setSessions((prev) => prev.filter((row) => row.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;

    const subjectId = editing?.id || createId('sub');
    const normalizedCode = code.trim().toUpperCase();
    const normalizedName = name.trim();
    const normalizedInstructor = instructor.trim();

    const savedSubject: Subject = {
      id: subjectId,
      code: normalizedCode,
      name: normalizedName,
      instructor: normalizedInstructor,
      credits: Number(credits) || 3,
      semester: semester.trim(),
      colorTag,
      notes: notes.trim(),
    };

    const savedSlots: TimetableSlot[] = sessions.map((row) => ({
      id: row.id || createId('tt'),
      subjectId,
      courseCode: normalizedCode,
      courseTitle: normalizedName,
      sessionType: row.sessionType,
      day: row.day,
      startTime: row.startTime || '09:00',
      endTime: row.endTime || '10:30',
      room: row.room.trim() || 'TBA',
      instructor: normalizedInstructor || undefined,
    }));

    onSave(savedSubject, savedSlots, Boolean(editing));
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">
            {editing ? 'Edit Subject & Class Schedule' : 'Add Subject & Class Schedule'}
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form id="subject-form" onSubmit={handleSubmit} className="modal-body">
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label" htmlFor="subject-code-input">
                Subject Code *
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
                Credits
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
                Subject Name *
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
                Instructor
              </label>
              <input
                id="subject-instructor-input"
                className="input-control"
                value={instructor}
                onChange={(e) => setInstructor(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="subject-semester-input">
                Semester
              </label>
              <input
                id="subject-semester-input"
                className="input-control"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
              />
            </div>

            <div className="form-field full-span">
              <label className="form-label">Accent Color Tag</label>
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
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-field full-span">
              <label className="form-label" htmlFor="subject-notes-input">
                Course Notes
              </label>
              <input
                id="subject-notes-input"
                className="input-control"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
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
                  Weekly Class Time Slots & Venues
                </strong>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  Sessions added here appear automatically on your Semester Class Timetable.
                </div>
              </div>

              <button
                type="button"
                id="btn-add-subject-session"
                className="btn btn-sm"
                onClick={handleAddSessionRow}
              >
                <Plus size={12} /> Add Class Session
              </button>
            </div>

            {sessions.length === 0 ? (
              <div className="callout">
                No weekly class sessions set for this subject (e.g. online / self-paced). Click
                &ldquo;Add Class Session&rdquo; to schedule a lecture, tutorial, or lab.
              </div>
            ) : (
              <div className="db-container">
                <div className="table-scroll">
                  <table className="notion-table">
                    <thead>
                      <tr>
                        <th>Session</th>
                        <th>Day</th>
                        <th>Start Time</th>
                        <th>End Time</th>
                        <th>Venue / Room</th>
                        <th style={{ width: 44 }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessions.map((row, idx) => (
                        <tr key={row.id}>
                          <td>
                            <select
                              aria-label={`Session ${idx + 1} type`}
                              className="select-control"
                              style={{ padding: '4px 8px' }}
                              value={row.sessionType}
                              onChange={(e) =>
                                handleUpdateSession(row.id, {
                                  sessionType: e.target.value as TimetableSlot['sessionType'],
                                })
                              }
                            >
                              <option value="Lecture">Lecture</option>
                              <option value="Tutorial">Tutorial</option>
                              <option value="Lab">Lab</option>
                              <option value="Seminar">Seminar</option>
                            </select>
                          </td>
                          <td>
                            <select
                              aria-label={`Session ${idx + 1} day`}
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
                                  {d}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <input
                              type="time"
                              required
                              aria-label={`Session ${idx + 1} start time`}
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
                              aria-label={`Session ${idx + 1} end time`}
                              className="input-control"
                              style={{ padding: '4px 8px' }}
                              value={row.endTime}
                              onChange={(e) =>
                                handleUpdateSession(row.id, { endTime: e.target.value })
                              }
                            />
                          </td>
                          <td>
                            <input
                              aria-label={`Session ${idx + 1} venue`}
                              className="input-control"
                              style={{ minWidth: 135, padding: '4px 8px' }}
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
                              aria-label={`Remove session ${idx + 1}`}
                              onClick={() => handleRemoveSession(row.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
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
              <Trash2 size={13} /> Delete Subject
            </button>
          )}
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="subject-form" className="btn btn-primary">
            {editing ? 'Save Subject & Schedule' : 'Create Subject & Schedule'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* 3. Assignment / Project Modal (Individual or Group) */
export const AssignmentModal: React.FC<{
  editing: AssignmentItem | null;
  subjects: Subject[];
  onClose: () => void;
  onSave: (item: AssignmentItem, isEdit: boolean) => void;
}> = ({ editing, subjects, onClose, onSave }) => {
  const [title, setTitle] = useState(editing?.title || '');
  const [subjectId, setSubjectId] = useState(
    editing?.subjectId || subjects[0]?.id || '',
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave(
      {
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
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">
            {editing ? 'Edit Assignment / Project' : 'Add Assignment / Project'}
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form id="assignment-form" onSubmit={handleSubmit} className="modal-body">
          <div className="form-field">
            <label className="form-label">Collaboration Mode</label>
            <div className="segmented-tabs">
              <button
                type="button"
                className={`segmented-tab ${workType === 'Individual' ? 'active' : ''}`}
                onClick={() => setWorkType('Individual')}
              >
                Individual Assignment
              </button>
              <button
                type="button"
                className={`segmented-tab ${workType === 'Group' ? 'active' : ''}`}
                onClick={() => setWorkType('Group')}
              >
                Group Project
              </button>
            </div>
          </div>

          <div className="form-grid">
            <div className="form-field full-span">
              <label className="form-label">Assignment / Project Title *</label>
              <input
                required
                className="input-control"
                placeholder="e.g. Lab 3 Distributed Consensus Implementation"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Subject</label>
              <select
                className="select-control"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
                <option value="">— Unassigned / General —</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">Urgency</label>
              <select
                className="select-control"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">Post Date (Released)</label>
              <input
                type="date"
                className="input-control"
                value={postDate}
                onChange={(e) => setPostDate(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Push Date (Official Submission Due) *</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="date"
                  required
                  className="input-control"
                  style={{ flex: 1 }}
                  value={pushDate}
                  onChange={(e) => setPushDate(e.target.value)}
                />
                <input
                  type="time"
                  className="input-control"
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                />
              </div>
            </div>

            <div className="form-field">
              <label className="form-label">Status</label>
              <select
                className="select-control"
                value={status}
                onChange={(e) => setStatus(e.target.value as AssignmentStatus)}
              >
                <option value="Not Started">Not Started</option>
                <option value="In Progress">In Progress</option>
                <option value="Review">Review</option>
                <option value="Submitted">Submitted</option>
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">Subject Score Weight (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                className="input-control"
                value={scoreWeight}
                onChange={(e) => setScoreWeight(Number(e.target.value))}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Earned Score (Optional)</label>
              <input
                type="number"
                min={0}
                step={0.5}
                placeholder="Leave blank until graded"
                className="input-control"
                value={earnedScore}
                onChange={(e) => setEarnedScore(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Max Score</label>
              <input
                type="number"
                min={1}
                className="input-control"
                value={maxScore}
                onChange={(e) => setMaxScore(Number(e.target.value))}
              />
            </div>
          </div>
        </form>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="assignment-form" className="btn btn-primary">
            {editing ? 'Save Changes' : 'Add Assignment'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* 4. Test / Exam Modal */
export const ExamModal: React.FC<{
  editing: ExamItem | null;
  subjects: Subject[];
  onClose: () => void;
  onSave: (exam: ExamItem, isEdit: boolean) => void;
}> = ({ editing, subjects, onClose, onSave }) => {
  const [title, setTitle] = useState(editing?.title || '');
  const [subjectId, setSubjectId] = useState(
    editing?.subjectId || subjects[0]?.id || '',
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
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
        maxScore: editing?.maxScore || 100,
      },
      Boolean(editing),
    );
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">{editing ? 'Edit Test / Exam' : 'Add Test or Exam'}</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form id="exam-form" onSubmit={handleSubmit} className="modal-body">
          <div className="form-grid">
            <div className="form-field full-span">
              <label className="form-label">Test / Exam Title *</label>
              <input
                required
                className="input-control"
                placeholder="e.g. Midterm Written Test"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Subject</label>
              <select
                className="select-control"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
                <option value="">— Unassigned / General —</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">Assessment Category</label>
              <select
                className="select-control"
                value={examType}
                onChange={(e) => setExamType(e.target.value as ExamType)}
              >
                <option value="Quiz">Quiz</option>
                <option value="Test">Test</option>
                <option value="Midterm">Midterm</option>
                <option value="Final Exam">Final Exam</option>
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">Date *</label>
              <input
                type="date"
                required
                className="input-control"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Start Time</label>
              <input
                type="time"
                className="input-control"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Venue / Room</label>
              <input
                className="input-control"
                placeholder="e.g. Grand Hall A"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Status</label>
              <select
                className="select-control"
                value={status}
                onChange={(e) => setStatus(e.target.value as ExamStatus)}
              >
                <option value="Upcoming">Upcoming</option>
                <option value="Studying">Studying</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">Score Weight (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                className="input-control"
                value={scoreWeight}
                onChange={(e) => setScoreWeight(Number(e.target.value))}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Earned Score (out of 100)</label>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                placeholder="Optional"
                className="input-control"
                value={earnedScore}
                onChange={(e) => setEarnedScore(e.target.value)}
              />
            </div>
          </div>
        </form>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="exam-form" className="btn btn-primary">
            {editing ? 'Save Changes' : 'Add Test / Exam'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* 5. Activity / Important Date Modal */
export const ActivityModal: React.FC<{
  defaultDate?: string;
  onClose: () => void;
  onSave: (item: ActivityItem) => void;
}> = ({ defaultDate, onClose, onSave }) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ActivityCategory>('Club / Society');
  const [date, setDate] = useState(defaultDate || toISODateOffset(3));
  const [time, setTime] = useState('18:00');
  const [location, setLocation] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({
      id: createId('act'),
      title: title.trim(),
      category,
      date,
      time,
      location: location.trim(),
      completed: false,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Add Activity / Important Date</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form id="activity-form" onSubmit={handleSubmit} className="modal-body">
          <div className="form-grid">
            <div className="form-field full-span">
              <label className="form-label">Activity / Milestone Title *</label>
              <input
                required
                className="input-control"
                placeholder="e.g. Case Competition Pitch Night or Course Add/Drop Deadline"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Category</label>
              <select
                className="select-control"
                value={category}
                onChange={(e) => setCategory(e.target.value as ActivityCategory)}
              >
                <option value="Club / Society">Club / Society</option>
                <option value="Academic Milestone">Academic Milestone</option>
                <option value="Workshop">Workshop</option>
                <option value="Career Event">Career Event</option>
                <option value="Personal">Personal</option>
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">Date *</label>
              <input
                type="date"
                required
                className="input-control"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Time</label>
              <input
                type="time"
                className="input-control"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Location</label>
              <input
                className="input-control"
                placeholder="e.g. Student Commons"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
          </div>
        </form>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="activity-form" className="btn btn-primary">
            Add to Calendar
          </button>
        </div>
      </div>
    </div>
  );
};

/* 6. Internship / Job Application Modal */
export const InternshipModal: React.FC<{
  editing: InternshipApplication | null;
  defaultStage?: InternshipStage;
  onClose: () => void;
  onSave: (item: InternshipApplication, isEdit: boolean) => void;
}> = ({ editing, defaultStage = 'Saved', onClose, onSave }) => {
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
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">
            {editing ? 'Edit Application' : 'Add Internship / Job Application'}
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form id="internship-form" onSubmit={handleSubmit} className="modal-body">
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label">Company *</label>
              <input
                required
                className="input-control"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Role / Programme *</label>
              <input
                required
                className="input-control"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Pipeline Stage</label>
              <select
                className="select-control"
                value={stage}
                onChange={(e) => setStage(e.target.value as InternshipStage)}
              >
                <option value="Saved">Saved</option>
                <option value="Applied">Applied</option>
                <option value="OA">OA (Online Assessment)</option>
                <option value="Interview">Interview</option>
                <option value="Offer">Offer</option>
                <option value="Archived">Archived</option>
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">Location</label>
              <input
                className="input-control"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Application / Next Step Deadline</label>
              <input
                type="date"
                className="input-control"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Date Applied</label>
              <input
                type="date"
                className="input-control"
                value={appliedDate}
                onChange={(e) => setAppliedDate(e.target.value)}
              />
            </div>

            <div className="form-field full-span">
              <label className="form-label">Application Portal URL</label>
              <input
                type="url"
                className="input-control"
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
            </div>

            <div className="form-field full-span">
              <label className="form-label">Notes / Interview Progress</label>
              <input
                className="input-control"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
        </form>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="internship-form" className="btn btn-primary">
            {editing ? 'Save Application' : 'Add Application'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* 7. Unified Score Weights & Grades Editor Modal */
export const WeightsManagerModal: React.FC<{
  initialSubjectId?: string;
  subjects: Subject[];
  assignments: AssignmentItem[];
  exams: ExamItem[];
  onUpdateAssignment: (id: string, patch: Partial<AssignmentItem>) => void;
  onUpdateExam: (id: string, patch: Partial<ExamItem>) => void;
  onClose: () => void;
}> = ({
  initialSubjectId,
  subjects,
  assignments,
  exams,
  onUpdateAssignment,
  onUpdateExam,
  onClose,
}) => {
  const [selectedSubId, setSelectedSubId] = useState(
    initialSubjectId || subjects[0]?.id || '',
  );

  const activeSubject = subjects.find((s) => s.id === selectedSubId);
  const subAssignments = assignments.filter((a) => a.subjectId === selectedSubId);
  const subExams = exams.filter((e) => e.subjectId === selectedSubId);

  const summary = activeSubject
    ? computeSubjectGradeSummary(activeSubject, assignments, exams)
    : null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Edit Subject Score Weights & Earned Grades</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          {subjects.length === 0 ? (
            <div className="callout">
              No subjects added yet. Click &ldquo;Add Subject&rdquo; first to set up your courses and
              manage their score weights.
            </div>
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
                  <label className="form-label">Subject:</label>
                  <select
                    className="select-control"
                    value={selectedSubId}
                    onChange={(e) => setSelectedSubId(e.target.value)}
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                {summary && (
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span
                      className={`badge badge-mono ${
                        summary.weightStatus === 'exact'
                          ? 'status-Submitted'
                          : summary.weightStatus === 'over'
                            ? 'urgency-High'
                            : 'urgency-Medium'
                      }`}
                    >
                      Total Weight: {summary.totalAllocatedWeight}% / 100%
                    </span>
                    <span className="badge badge-mono tag-slate">
                      {summary.currentAveragePercent !== null
                        ? `Current Avg: ${summary.currentAveragePercent}%`
                        : 'No scores entered yet'}
                    </span>
                  </div>
                )}
              </div>

              <div className="db-container">
                <div className="table-scroll">
                  <table className="notion-table">
                    <thead>
                      <tr>
                        <th>Assessment</th>
                        <th>Kind</th>
                        <th style={{ textAlign: 'right' }}>Score Weight (%)</th>
                        <th style={{ textAlign: 'right' }}>Earned Score</th>
                        <th style={{ textAlign: 'right' }}>Weighted Contribution</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subAssignments.length === 0 && subExams.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="empty-state">
                            No assignments, tests, or exams linked to this subject yet.
                          </td>
                        </tr>
                      ) : (
                        <>
                          {subAssignments.map((a) => {
                            const contrib =
                              a.earnedScore !== null && a.maxScore > 0
                                ? ((a.earnedScore / a.maxScore) * a.scoreWeight).toFixed(1)
                                : '—';
                            return (
                              <tr key={a.id}>
                                <td style={{ fontWeight: 500 }}>{a.title}</td>
                                <td>
                                  <span className="badge status-Not-Started">
                                    Assignment ({a.workType})
                                  </span>
                                </td>
                                <td style={{ textAlign: 'right' }}>
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step={0.5}
                                    className="inline-number-input"
                                    value={a.scoreWeight}
                                    onChange={(e) =>
                                      onUpdateAssignment(a.id, {
                                        scoreWeight: Math.max(0, Number(e.target.value) || 0),
                                      })
                                    }
                                  />
                                  %
                                </td>
                                <td style={{ textAlign: 'right' }}>
                                  <input
                                    type="number"
                                    min={0}
                                    max={a.maxScore}
                                    step={0.5}
                                    placeholder="—"
                                    className="inline-number-input"
                                    value={a.earnedScore ?? ''}
                                    onChange={(e) =>
                                      onUpdateAssignment(a.id, {
                                        earnedScore:
                                          e.target.value === ''
                                            ? null
                                            : Math.max(0, Number(e.target.value)),
                                      })
                                    }
                                  />
                                  /{a.maxScore}
                                </td>
                                <td
                                  style={{
                                    textAlign: 'right',
                                    fontFamily: 'var(--font-mono)',
                                    fontSize: 12.5,
                                  }}
                                >
                                  {contrib !== '—' ? `${contrib} / ${a.scoreWeight}%` : '—'}
                                </td>
                              </tr>
                            );
                          })}
                          {subExams.map((ex) => {
                            const contrib =
                              ex.earnedScore !== null && ex.maxScore > 0
                                ? ((ex.earnedScore / ex.maxScore) * ex.scoreWeight).toFixed(1)
                                : '—';
                            return (
                              <tr key={ex.id}>
                                <td style={{ fontWeight: 500 }}>{ex.title}</td>
                                <td>
                                  <span className="badge tag-amber">{ex.examType}</span>
                                </td>
                                <td style={{ textAlign: 'right' }}>
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step={0.5}
                                    className="inline-number-input"
                                    value={ex.scoreWeight}
                                    onChange={(e) =>
                                      onUpdateExam(ex.id, {
                                        scoreWeight: Math.max(0, Number(e.target.value) || 0),
                                      })
                                    }
                                  />
                                  %
                                </td>
                                <td style={{ textAlign: 'right' }}>
                                  <input
                                    type="number"
                                    min={0}
                                    max={ex.maxScore}
                                    step={0.5}
                                    placeholder="—"
                                    className="inline-number-input"
                                    value={ex.earnedScore ?? ''}
                                    onChange={(e) =>
                                      onUpdateExam(ex.id, {
                                        earnedScore:
                                          e.target.value === ''
                                            ? null
                                            : Math.max(0, Number(e.target.value)),
                                      })
                                    }
                                  />
                                  /{ex.maxScore}
                                </td>
                                <td
                                  style={{
                                    textAlign: 'right',
                                    fontFamily: 'var(--font-mono)',
                                    fontSize: 12.5,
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
            </>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

/* 8. Workspace Settings & JSON Backup Modal */
export const BackupSettingsModal: React.FC<{
  state: AcademicState;
  onUpdateHeader: (semesterTitle: string, studentName: string) => void;
  onImportState: (newState: AcademicState) => void;
  onClearAll: () => void;
  onClose: () => void;
}> = ({
  state,
  onUpdateHeader,
  onImportState,
  onClearAll,
  onClose,
}) => {
  const [semesterTitle, setSemesterTitle] = useState(state.semesterTitle);
  const [studentName, setStudentName] = useState(state.studentName);
  const [feedback, setFeedback] = useState('');
  const importInputRef = useRef<HTMLInputElement>(null);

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
    setFeedback('Exported JSON backup file.');
  };

  const handleImportJSON = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!validateImportedState(parsed)) {
        setFeedback('Invalid backup format: missing required academic collections.');
        return;
      }
      onImportState(parsed);
      setSemesterTitle(parsed.semesterTitle || 'Academic Workspace');
      setStudentName(parsed.studentName || 'My Study Desk');
      setFeedback('Workspace restored from JSON backup!');
    } catch {
      setFeedback('Could not parse JSON backup file.');
    }
  };

  const handleSaveSettings = () => {
    onUpdateHeader(
      semesterTitle.trim() || 'Academic Workspace',
      studentName.trim() || 'My Study Desk',
    );
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Workspace Settings & JSON Backup</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label">Workspace Name</label>
              <input
                className="input-control"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Current Semester Label</label>
              <input
                className="input-control"
                value={semesterTitle}
                onChange={(e) => setSemesterTitle(e.target.value)}
              />
            </div>
          </div>

          <div
            style={{
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <strong>Local Browser Storage & Portable JSON Backup</strong>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              All data saves automatically in your browser&rsquo;s <code>localStorage</code>. Export
              a JSON snapshot anytime to back up or move across laptops and tablets.
            </div>

            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={(e) => handleImportJSON(e.target.files?.[0])}
            />

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn" onClick={handleExportJSON}>
                <Download size={14} /> Export JSON Backup
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => importInputRef.current?.click()}
              >
                <FileUp size={14} /> Import JSON Backup
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  onClearAll();
                  setFeedback('Cleared workspace to start empty.');
                }}
              >
                <Trash2 size={14} /> Clear All Data
              </button>
            </div>

            {feedback && <div className="callout callout-success">{feedback}</div>}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSaveSettings}>
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
};
