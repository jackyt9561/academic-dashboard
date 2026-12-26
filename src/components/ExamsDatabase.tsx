import React, { useMemo, useState } from 'react';
import { GraduationCap, Pencil, Plus, Trash2 } from 'lucide-react';
import type { ExamItem, ExamStatus, Subject } from '../types';
import { computeTimeRemaining, formatShortDate } from '../utils/academicMath';

interface ExamsDatabaseProps {
  exams: ExamItem[];
  subjects: Subject[];
  now: Date;
  onAddExam: () => void;
  onEditExam: (exam: ExamItem) => void;
  onUpdateExam: (id: string, patch: Partial<ExamItem>) => void;
  onDeleteExam: (id: string) => void;
}

const EXAM_STATUSES: ExamStatus[] = ['Upcoming', 'Studying', 'Completed'];

export const ExamsDatabase: React.FC<ExamsDatabaseProps> = ({
  exams,
  subjects,
  now,
  onAddExam,
  onEditExam,
  onUpdateExam,
  onDeleteExam,
}) => {
  const [subjectFilter, setSubjectFilter] = useState('ALL');

  const sortedExams = useMemo(() => {
    return [...exams]
      .filter((e) => subjectFilter === 'ALL' || e.subjectId === subjectFilter)
      .sort((a, b) => {
        if (a.status === 'Completed' && b.status !== 'Completed') return 1;
        if (a.status !== 'Completed' && b.status === 'Completed') return -1;
        return a.date.localeCompare(b.date);
      });
  }, [exams, subjectFilter]);

  return (
    <section className="section-block" id="exams-db-section">
      <div className="section-header">
        <div className="section-title-group">
          <GraduationCap size={18} />
          <h2 className="section-title">Tests & Exams</h2>
          <span className="badge badge-mono tag-ochre">
            {exams.filter((e) => e.status !== 'Completed').length} upcoming
          </span>
        </div>

        <button
          type="button"
          className="btn btn-sm btn-primary"
          id="btn-add-exam-db"
          onClick={onAddExam}
        >
          <Plus size={13} /> Add Test / Exam
        </button>
      </div>

      <div className="db-container">
        <div className="db-toolbar">
          <div className="db-filters">
            <select
              id="exams-subject-filter"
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
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Supports custom max points (e.g. 18/20 or 45/50) and syncs with Subject weights.
          </span>
        </div>

        <div className="table-scroll">
          <table className="notion-table notion-table-compact">
            <thead>
              <tr>
                <th>Assessment Title</th>
                <th>Category</th>
                <th>Subject</th>
                <th>Exam Date & Time</th>
                <th>Venue</th>
                <th>Countdown</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Weight</th>
                <th style={{ textAlign: 'right' }}>Score</th>
                <th style={{ width: 58 }}></th>
              </tr>
            </thead>
            <tbody>
              {sortedExams.length === 0 ? (
                <tr>
                  <td colSpan={10} className="empty-state">
                    No tests or exams scheduled yet.
                  </td>
                </tr>
              ) : (
                sortedExams.map((ex) => {
                  const sub = subjects.find((s) => s.id === ex.subjectId);
                  const countdown = computeTimeRemaining(
                    ex.date,
                    ex.startTime || '09:00',
                    ex.status === 'Completed',
                    now,
                  );

                  const countdownClass =
                    ex.status === 'Completed'
                      ? 'status-Completed'
                      : countdown.tone === 'overdue' || countdown.tone === 'urgent'
                        ? 'urgency-High'
                        : countdown.tone === 'soon'
                          ? 'urgency-Medium'
                          : 'status-Upcoming';

                  return (
                    <tr key={ex.id}>
                      <td className="cell-wrap-title">{ex.title}</td>
                      <td>
                        <span className="badge tag-slate">{ex.examType}</span>
                      </td>
                      <td>
                        {sub ? (
                          <span className={`badge badge-mono tag-${sub.colorTag}`}>{sub.code}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <strong>{formatShortDate(ex.date)}</strong>
                        {ex.startTime && (
                          <span
                            style={{
                              marginLeft: 6,
                              fontFamily: 'var(--font-mono)',
                              fontSize: 12,
                              color: 'var(--text-secondary)',
                            }}
                          >
                            {ex.startTime}
                          </span>
                        )}
                      </td>
                      <td>{ex.venue || 'TBA'}</td>
                      <td>
                        <span className={`badge badge-mono ${countdownClass}`}>
                          {ex.status === 'Completed' ? 'Completed' : countdown.label}
                        </span>
                      </td>
                      <td>
                        <select
                          aria-label={`Status for ${ex.title}`}
                          className={`inline-select status-${ex.status}`}
                          value={ex.status}
                          onChange={(e) =>
                            onUpdateExam(ex.id, { status: e.target.value as ExamStatus })
                          }
                        >
                          {EXAM_STATUSES.map((st) => (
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
                          aria-label={`Score weight for ${ex.title}`}
                          className="inline-number-input inline-num-compact"
                          value={ex.scoreWeight}
                          onChange={(e) =>
                            onUpdateExam(ex.id, {
                              scoreWeight: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                        />
                        <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>%</span>
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          placeholder="—"
                          aria-label={`Earned score for ${ex.title}`}
                          className="inline-number-input inline-num-compact"
                          value={ex.earnedScore ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            onUpdateExam(ex.id, {
                              earnedScore: val === '' ? null : Math.max(0, Number(val)),
                            });
                          }}
                        />
                        <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>/</span>
                        <input
                          type="number"
                          min={1}
                          step={1}
                          aria-label={`Max score for ${ex.title}`}
                          className="inline-number-input inline-num-max"
                          value={ex.maxScore}
                          onChange={(e) =>
                            onUpdateExam(ex.id, {
                              maxScore: Math.max(1, Number(e.target.value) || 100),
                            })
                          }
                        />
                      </td>
                      <td>
                        <div className="row-actions-compact">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm icon-only-btn"
                            aria-label={`Edit ${ex.title}`}
                            onClick={() => onEditExam(ex)}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm icon-only-btn"
                            aria-label={`Delete ${ex.title}`}
                            onClick={() => onDeleteExam(ex.id)}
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
    </section>
  );
};
