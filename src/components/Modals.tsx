import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileUp,
  KeyRound,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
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
  UploadedTimetableRef,
  UrgencyLevel,
} from '../types';
import {
  computeSubjectGradeSummary,
  createId,
  toISODateOffset,
  validateImportedState,
} from '../utils/academicMath';
import {
  draftsToTimetableSlots,
  extractTimetableWithGemini,
  type ExtractedSlotDraft,
  fileToDataUrl,
  GEMINI_KEY_STORAGE,
  parseScheduleTextLocally,
} from '../services/geminiTimetable';

const DAYS: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const COLOR_TAGS: Subject['colorTag'][] = [
  'sage',
  'amber',
  'slate',
  'terracotta',
  'teal',
  'ochre',
];

/* 1. Timetable Modal (Manual + Gemini Vision/PDF Auto-Import with Review Step) */
export const TimetableModal: React.FC<{
  initialTab: 'ai' | 'manual';
  editingSlot: TimetableSlot | null;
  subjects: Subject[];
  onClose: () => void;
  onSaveSingleSlot: (slot: TimetableSlot, isEdit: boolean) => void;
  onDeleteSlot?: (id: string) => void;
  onImportBatch: (
    slots: TimetableSlot[],
    replaceExisting: boolean,
    autoCreateSubjects: boolean,
    uploadRef?: UploadedTimetableRef,
  ) => void;
}> = ({
  initialTab,
  editingSlot,
  subjects,
  onClose,
  onSaveSingleSlot,
  onDeleteSlot,
  onImportBatch,
}) => {
  const [tab, setTab] = useState<'ai' | 'manual' | 'paste'>(
    editingSlot ? 'manual' : initialTab,
  );

  // Manual state
  const [subjectId, setSubjectId] = useState(editingSlot?.subjectId || '');
  const [courseCode, setCourseCode] = useState(editingSlot?.courseCode || '');
  const [courseTitle, setCourseTitle] = useState(editingSlot?.courseTitle || '');
  const [sessionType, setSessionType] = useState<TimetableSlot['sessionType']>(
    editingSlot?.sessionType || 'Lecture',
  );
  const [day, setDay] = useState<DayOfWeek>(editingSlot?.day || 'Mon');
  const [startTime, setStartTime] = useState(editingSlot?.startTime || '09:30');
  const [endTime, setEndTime] = useState(editingSlot?.endTime || '11:20');
  const [room, setRoom] = useState(editingSlot?.room || '');

  // AI / Review state
  const [apiKey, setApiKey] = useState(
    () => localStorage.getItem(GEMINI_KEY_STORAGE) || '',
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadRefDraft, setUploadRefDraft] = useState<UploadedTimetableRef | undefined>();
  const [isExtracting, setIsExtracting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [drafts, setDrafts] = useState<ExtractedSlotDraft[]>([]);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [autoCreateSubjects, setAutoCreateSubjects] = useState(true);
  const [rawPasteText, setRawPasteText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubjectPick = (id: string) => {
    setSubjectId(id);
    const sub = subjects.find((s) => s.id === id);
    if (sub) {
      setCourseCode(sub.code);
      setCourseTitle(sub.name);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseCode.trim()) return;
    onSaveSingleSlot(
      {
        id: editingSlot?.id || createId('tt'),
        subjectId: subjectId || undefined,
        courseCode: courseCode.trim(),
        courseTitle: courseTitle.trim() || courseCode.trim(),
        sessionType,
        day,
        startTime,
        endTime,
        room: room.trim() || 'TBA',
      },
      Boolean(editingSlot),
    );
    onClose();
  };

  const handleFileChosen = async (file: File | undefined) => {
    if (!file) return;
    setSelectedFile(file);
    setErrorMsg('');
    try {
      const dataUrl =
        file.type.startsWith('image/') && file.size <= 1_800_000
          ? await fileToDataUrl(file)
          : undefined;
      setUploadRefDraft({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        dataUrl,
        importedAt: new Date().toLocaleString(),
      });
    } catch {
      setUploadRefDraft({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        importedAt: new Date().toLocaleString(),
      });
    }
  };

  const handleRunGeminiExtract = async () => {
    if (!selectedFile) {
      setErrorMsg('Please choose a timetable photo (PNG/JPG/WebP) or PDF first.');
      return;
    }
    setErrorMsg('');
    localStorage.setItem(GEMINI_KEY_STORAGE, apiKey.trim());
    setIsExtracting(true);
    try {
      const extracted = await extractTimetableWithGemini(selectedFile, apiKey);
      if (extracted.length === 0) {
        setErrorMsg(
          'No class rows were detected in that file. Try a clearer image/PDF or add rows below.',
        );
      }
      setDrafts(extracted);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gemini extraction failed.');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleParseText = () => {
    setErrorMsg('');
    const parsed = parseScheduleTextLocally(rawPasteText);
    if (parsed.length === 0) {
      setErrorMsg(
        'Could not detect lines with Day and HH:mm-HH:mm times. Example: COMP 3211 | Software Eng | Mon | 09:30-11:20 | CYM 105',
      );
      return;
    }
    setDrafts(parsed);
  };

  const updateDraft = (id: string, patch: Partial<ExtractedSlotDraft>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const handleConfirmDrafts = () => {
    const slots = draftsToTimetableSlots(drafts);
    if (slots.length === 0) {
      setErrorMsg('Select at least one extracted class session to save.');
      return;
    }
    onImportBatch(slots, replaceExisting, autoCreateSubjects, uploadRefDraft);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className={`modal-panel ${drafts.length > 0 || tab !== 'manual' ? 'modal-wide' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 className="modal-title">
            {editingSlot ? 'Edit Class Session' : 'Add Semester Timetable'}
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          {!editingSlot && (
            <div className="segmented-tabs">
              <button
                type="button"
                className={`segmented-tab ${tab === 'ai' ? 'active' : ''}`}
                onClick={() => setTab('ai')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Sparkles size={13} /> Upload Photo / PDF (Gemini AI)
                </span>
              </button>
              <button
                type="button"
                className={`segmented-tab ${tab === 'manual' ? 'active' : ''}`}
                onClick={() => setTab('manual')}
              >
                Manual Entry
              </button>
              <button
                type="button"
                className={`segmented-tab ${tab === 'paste' ? 'active' : ''}`}
                onClick={() => setTab('paste')}
              >
                Paste Schedule Text
              </button>
            </div>
          )}

          {tab === 'manual' ? (
            <form id="manual-tt-form" onSubmit={handleManualSubmit} className="form-grid">
              <div className="form-field full-span">
                <label className="form-label">Link to Existing Subject (Optional)</label>
                <select
                  className="select-control"
                  value={subjectId}
                  onChange={(e) => handleSubjectPick(e.target.value)}
                >
                  <option value="">— Custom / Unlinked Course —</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label">Course Code *</label>
                <input
                  required
                  className="input-control"
                  placeholder="e.g. COMP 3211"
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Course / Session Title</label>
                <input
                  className="input-control"
                  placeholder="e.g. Software Engineering"
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Session Type</label>
                <select
                  className="select-control"
                  value={sessionType}
                  onChange={(e) =>
                    setSessionType(e.target.value as TimetableSlot['sessionType'])
                  }
                >
                  <option value="Lecture">Lecture</option>
                  <option value="Tutorial">Tutorial</option>
                  <option value="Lab">Lab</option>
                  <option value="Seminar">Seminar</option>
                </select>
              </div>

              <div className="form-field">
                <label className="form-label">Day of Week</label>
                <select
                  className="select-control"
                  value={day}
                  onChange={(e) => setDay(e.target.value as DayOfWeek)}
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label">Start Time</label>
                <input
                  type="time"
                  required
                  className="input-control"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label className="form-label">End Time</label>
                <input
                  type="time"
                  required
                  className="input-control"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>

              <div className="form-field full-span">
                <label className="form-label">Room / Venue</label>
                <input
                  className="input-control"
                  placeholder="e.g. CYM 105 or Zoom"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                />
              </div>
            </form>
          ) : tab === 'ai' ? (
            <>
              <div className="callout">
                Upload a screenshot, photo, or PDF of your university timetable. Gemini AI (
                <code>gemini-helium</code>) extracts courses, days, 24h times, and rooms into an
                editable preview table before saving. Your API key stays strictly in your own
                browser&rsquo;s <code>localStorage</code>.
              </div>

              <div className="form-field">
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <KeyRound size={12} /> Gemini API Key (saved locally in browser)
                </label>
                <input
                  type="password"
                  className="input-control"
                  placeholder="AIzaSy... (from Google AI Studio)"
                  value={apiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    localStorage.setItem(GEMINI_KEY_STORAGE, e.target.value.trim());
                  }}
                />
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf"
                style={{ display: 'none' }}
                onChange={(e) => handleFileChosen(e.target.files?.[0])}
              />

              <div
                className="dropzone"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileChosen(e.dataTransfer.files?.[0]);
                }}
              >
                <Upload size={22} style={{ marginBottom: 6, color: 'var(--accent-primary)' }} />
                <div style={{ fontWeight: 600 }}>
                  {selectedFile
                    ? `Selected: ${selectedFile.name} (${Math.round(selectedFile.size / 1024)} KB)`
                    : 'Click or drag & drop a timetable Photo (PNG, JPG, WebP) or PDF'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                  Supports university portal screenshots, exported PDF schedules, and mobile photos
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={isExtracting}
                  onClick={handleRunGeminiExtract}
                >
                  {isExtracting ? (
                    <>
                      <Loader2 size={14} /> Extracting with Gemini...
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} /> Extract Classes for Review
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="callout">
                Paste schedule rows from your portal (each line containing course code, day, and{' '}
                <code>HH:mm-HH:mm</code> time) to parse locally into the review table without an API
                key.
              </div>
              <textarea
                rows={5}
                className="input-control"
                placeholder={`COMP 3211 | Software Engineering | Mon | 09:30-11:20 | CYM 105 | Lecture\nFINA 2320 | Investments & Portfolio | Wed | 13:30-15:20 | KKL 101 | Lecture`}
                value={rawPasteText}
                onChange={(e) => setRawPasteText(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() =>
                    setRawPasteText(
                      `FINA 2320 | Corporate Finance & Valuation | Mon | 13:30-15:20 | KKL 101 | Lecture\nCOMP 3314 | Machine Learning | Tue | 15:30-17:20 | CYM 105 | Lecture\nCOMP 3314 | Machine Learning Lab | Fri | 10:30-12:20 | HW 310 | Lab`,
                    )
                  }
                >
                  Load Example Lines
                </button>
                <button type="button" className="btn btn-primary" onClick={handleParseText}>
                  Parse into Review Table
                </button>
              </div>
            </>
          )}

          {errorMsg && <div className="callout callout-danger">{errorMsg}</div>}

          {/* Interactive Review Step before saving */}
          {tab !== 'manual' && drafts.length > 0 && (
            <div style={{ marginTop: 6 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 8,
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <CheckCircle2 size={15} color="var(--success-text)" />
                  Review Extracted Classes ({drafts.filter((d) => d.selected).length} selected)
                </strong>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() =>
                    setDrafts((prev) => [
                      ...prev,
                      {
                        id: createId('draft'),
                        courseCode: 'NEW 101',
                        courseTitle: 'New Session',
                        sessionType: 'Lecture',
                        day: 'Mon',
                        startTime: '09:00',
                        endTime: '10:30',
                        room: 'TBA',
                        selected: true,
                      },
                    ])
                  }
                >
                  <Plus size={12} /> Add Row
                </button>
              </div>

              <div className="db-container">
                <div className="table-scroll">
                  <table className="notion-table">
                    <thead>
                      <tr>
                        <th style={{ width: 32 }}>Keep</th>
                        <th>Code</th>
                        <th>Title</th>
                        <th>Type</th>
                        <th>Day</th>
                        <th>Start</th>
                        <th>End</th>
                        <th>Room</th>
                      </tr>
                    </thead>
                    <tbody>
                      {drafts.map((d) => (
                        <tr key={d.id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={d.selected}
                              onChange={(e) =>
                                updateDraft(d.id, { selected: e.target.checked })
                              }
                            />
                          </td>
                          <td>
                            <input
                              className="input-control"
                              style={{ width: 98, padding: '3px 6px' }}
                              value={d.courseCode}
                              onChange={(e) =>
                                updateDraft(d.id, { courseCode: e.target.value })
                              }
                            />
                          </td>
                          <td>
                            <input
                              className="input-control"
                              style={{ minWidth: 145, padding: '3px 6px' }}
                              value={d.courseTitle}
                              onChange={(e) =>
                                updateDraft(d.id, { courseTitle: e.target.value })
                              }
                            />
                          </td>
                          <td>
                            <select
                              className="select-control"
                              style={{ padding: '3px 6px' }}
                              value={d.sessionType}
                              onChange={(e) =>
                                updateDraft(d.id, {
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
                              className="select-control"
                              style={{ padding: '3px 6px' }}
                              value={d.day}
                              onChange={(e) =>
                                updateDraft(d.id, { day: e.target.value as DayOfWeek })
                              }
                            >
                              {DAYS.map((dayOpt) => (
                                <option key={dayOpt} value={dayOpt}>
                                  {dayOpt}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <input
                              type="time"
                              className="input-control"
                              style={{ padding: '3px 6px' }}
                              value={d.startTime}
                              onChange={(e) =>
                                updateDraft(d.id, { startTime: e.target.value })
                              }
                            />
                          </td>
                          <td>
                            <input
                              type="time"
                              className="input-control"
                              style={{ padding: '3px 6px' }}
                              value={d.endTime}
                              onChange={(e) =>
                                updateDraft(d.id, { endTime: e.target.value })
                              }
                            />
                          </td>
                          <td>
                            <input
                              className="input-control"
                              style={{ width: 92, padding: '3px 6px' }}
                              value={d.room}
                              onChange={(e) => updateDraft(d.id, { room: e.target.value })}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: 18,
                  marginTop: 10,
                  fontSize: 12.5,
                  flexWrap: 'wrap',
                }}
              >
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={autoCreateSubjects}
                    onChange={(e) => setAutoCreateSubjects(e.target.checked)}
                  />
                  Automatically create new Subjects in Subjects Gallery
                </label>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={replaceExisting}
                    onChange={(e) => setReplaceExisting(e.target.checked)}
                  />
                  Replace existing timetable slots
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          {editingSlot && onDeleteSlot && (
            <button
              type="button"
              className="btn btn-danger"
              style={{ marginRight: 'auto' }}
              onClick={() => {
                onDeleteSlot(editingSlot.id);
                onClose();
              }}
            >
              <Trash2 size={13} /> Delete Class
            </button>
          )}
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          {tab === 'manual' ? (
            <button type="submit" form="manual-tt-form" className="btn btn-primary">
              {editingSlot ? 'Save Changes' : 'Add Class'}
            </button>
          ) : (
            drafts.length > 0 && (
              <button type="button" className="btn btn-primary" onClick={handleConfirmDrafts}>
                Confirm & Save {drafts.filter((d) => d.selected).length} Classes
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};

/* 2. Subject Modal */
export const SubjectModal: React.FC<{
  editing: Subject | null;
  onClose: () => void;
  onSave: (subject: Subject, isEdit: boolean) => void;
  onDelete?: (id: string) => void;
}> = ({ editing, onClose, onSave, onDelete }) => {
  const [code, setCode] = useState(editing?.code || '');
  const [name, setName] = useState(editing?.name || '');
  const [instructor, setInstructor] = useState(editing?.instructor || '');
  const [credits, setCredits] = useState(editing?.credits ?? 3);
  const [semester, setSemester] = useState(editing?.semester || 'Sem 1');
  const [colorTag, setColorTag] = useState<Subject['colorTag']>(
    editing?.colorTag || 'sage',
  );
  const [notes, setNotes] = useState(editing?.notes || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    onSave(
      {
        id: editing?.id || createId('sub'),
        code: code.trim().toUpperCase(),
        name: name.trim(),
        instructor: instructor.trim(),
        credits: Number(credits) || 3,
        semester: semester.trim() || 'Sem 1',
        colorTag,
        notes: notes.trim(),
      },
      Boolean(editing),
    );
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">{editing ? 'Edit Subject' : 'Add New Subject'}</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form id="subject-form" onSubmit={handleSubmit} className="modal-body">
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label">Subject Code *</label>
              <input
                required
                className="input-control"
                placeholder="e.g. COMP 3314"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Credits</label>
              <input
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
              <label className="form-label">Subject Name *</label>
              <input
                required
                className="input-control"
                placeholder="e.g. Machine Learning & Pattern Recognition"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Instructor</label>
              <input
                className="input-control"
                placeholder="e.g. Prof. K. Wong"
                value={instructor}
                onChange={(e) => setInstructor(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Semester</label>
              <input
                className="input-control"
                placeholder="e.g. Sem 1"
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
              <label className="form-label">Course Notes</label>
              <input
                className="input-control"
                placeholder="e.g. Weekly labs + group capstone"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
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
            {editing ? 'Save Subject' : 'Create Subject'}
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
              <label className="form-label">Subject *</label>
              <select
                required
                className="select-control"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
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
              <label className="form-label">Subject *</label>
              <select
                required
                className="select-control"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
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
  const [location, setLocation] = useState(editing?.location || 'Hong Kong');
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
        location: location.trim() || 'Remote',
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
                placeholder="e.g. Jane Street, Google, HSBC"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Role / Programme *</label>
              <input
                required
                className="input-control"
                placeholder="e.g. Summer SWE Intern"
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
                placeholder="e.g. Hong Kong / Hybrid"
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
                placeholder="https://..."
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
            </div>

            <div className="form-field full-span">
              <label className="form-label">Notes / Interview Progress</label>
              <input
                className="input-control"
                placeholder="e.g. Referral submitted, OA due Friday"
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
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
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

/* 8. Backup (JSON Export / Import) & AI Settings Modal */
export const BackupSettingsModal: React.FC<{
  state: AcademicState;
  onUpdateHeader: (semesterTitle: string, studentName: string) => void;
  onImportState: (newState: AcademicState) => void;
  onResetSample: () => void;
  onClearAll: () => void;
  onClose: () => void;
}> = ({
  state,
  onUpdateHeader,
  onImportState,
  onResetSample,
  onClearAll,
  onClose,
}) => {
  const [semesterTitle, setSemesterTitle] = useState(state.semesterTitle);
  const [studentName, setStudentName] = useState(state.studentName);
  const [apiKey, setApiKey] = useState(
    () => localStorage.getItem(GEMINI_KEY_STORAGE) || '',
  );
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
    localStorage.setItem(GEMINI_KEY_STORAGE, apiKey.trim());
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
          <h3 className="modal-title">Workspace Settings, AI Key & JSON Backup</h3>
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

            <div className="form-field full-span">
              <label className="form-label">
                Gemini API Key (stored only in your browser for Timetable Photo/PDF AI)
              </label>
              <input
                type="password"
                className="input-control"
                placeholder="AIzaSy..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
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
                className="btn"
                onClick={() => {
                  onResetSample();
                  setFeedback('Restored sample semester dataset.');
                }}
              >
                <RotateCcw size={14} /> Reset Sample Data
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  onClearAll();
                  setFeedback('Cleared workspace to start empty.');
                }}
              >
                <Trash2 size={14} /> Start Blank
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
