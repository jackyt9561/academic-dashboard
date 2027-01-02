import React, { useMemo, useState } from 'react';
import { GraduationCap, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import type { ExamItem, ExamStatus, Subject } from '../types';
import { computeTimeRemaining, formatShortDate } from '../utils/academicMath';
import { useIsMobile } from '../utils/useIsMobile';
import { useLanguage } from '../i18n/LanguageContext';
import { formatExamStatus, formatExamType } from '../i18n/translations';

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
  const { lang, t } = useLanguage();
  const isMobile = useIsMobile();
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
          <h2 className="section-title">{t.exams.title}</h2>
          <span className="badge badge-mono tag-ochre">
            {t.exams.upcomingCount(
              exams.filter((e) => e.status !== 'Completed').length,
            )}
          </span>
        </div>

        <button
          type="button"
          className="btn btn-sm btn-primary"
          id="btn-add-exam-db"
          onClick={onAddExam}
        >
          <Plus size={13} /> {t.exams.addBtn}
        </button>
      </div>

      {isMobile ? (
        <div className="mobile-section-body">
          <div className="mobile-filter-bar">
            <select
              id="exams-subject-filter"
              className="select-control"
              style={{ flex: 1 }}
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
          </div>

          {sortedExams.length === 0 ? (
            <div className="db-container empty-state">{t.exams.empty}</div>
          ) : (
            <div className="mobile-cards-list">
              {sortedExams.map((ex) => {
                const sub = subjects.find((s) => s.id === ex.subjectId);
                const countdown = computeTimeRemaining(
                  ex.date,
                  ex.startTime || '09:00',
                  ex.status === 'Completed',
                  now,
                  lang,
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
                  <article key={ex.id} className="mobile-record-card">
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
                        <span className="badge tag-slate">
                          {formatExamType(ex.examType, lang)}
                        </span>
                        <span className={`badge badge-mono ${countdownClass}`}>
                          {ex.status === 'Completed'
                            ? formatExamStatus('Completed', lang)
                            : countdown.label}
                        </span>
                      </div>

                      <div className="row-actions-compact">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm icon-only-btn"
                          aria-label={t.exams.editAria(ex.title)}
                          onClick={() => onEditExam(ex)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm icon-only-btn"
                          aria-label={t.exams.deleteAria(ex.title)}
                          onClick={() => onDeleteExam(ex.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="mobile-record-title">{ex.title}</div>

                    <div className="mobile-record-sub">
                      <strong>{formatShortDate(ex.date, lang)}</strong>
                      {ex.startTime && <span>· {ex.startTime}</span>}
                      <span>·</span>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                        }}
                      >
                        <MapPin size={11} /> {ex.venue || t.common.tba}
                      </span>
                    </div>

                    <div className="mobile-record-controls" style={{ gridTemplateColumns: '1fr' }}>
                      <label className="mobile-control-field">
                        <span>{t.exams.colStatus}</span>
                        <select
                          aria-label={t.exams.statusAria(ex.title)}
                          className={`select-control status-${ex.status}`}
                          value={ex.status}
                          onChange={(e) =>
                            onUpdateExam(ex.id, {
                              status: e.target.value as ExamStatus,
                            })
                          }
                        >
                          {EXAM_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {formatExamStatus(st, lang)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="mobile-grade-strip">
                      <div className="mobile-grade-item">
                        <span>{t.exams.colWeight}</span>
                        <div className="mobile-grade-inputs">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={0.5}
                            aria-label={t.exams.weightAria(ex.title)}
                            className="inline-number-input"
                            style={{ width: 54 }}
                            value={ex.scoreWeight}
                            onChange={(e) =>
                              onUpdateExam(ex.id, {
                                scoreWeight: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                          />
                          <span>%</span>
                        </div>
                      </div>

                      <div className="mobile-grade-item">
                        <span>{t.exams.colScore}</span>
                        <div className="mobile-grade-inputs">
                          <input
                            type="number"
                            min={0}
                            step={0.5}
                            placeholder="—"
                            aria-label={t.exams.earnedAria(ex.title)}
                            className="inline-number-input"
                            style={{ width: 54 }}
                            value={ex.earnedScore ?? ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              onUpdateExam(ex.id, {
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
                            aria-label={t.exams.maxAria(ex.title)}
                            className="inline-number-input"
                            style={{ width: 52 }}
                            value={ex.maxScore}
                            onChange={(e) =>
                              onUpdateExam(ex.id, {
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
              <select
                id="exams-subject-filter"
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
            </div>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {t.exams.inlineHint}
            </span>
          </div>

          <div className="table-scroll">
            <table className="notion-table notion-table-compact">
              <thead>
                <tr>
                  <th className="col-db-title">{t.exams.colTitle}</th>
                  <th className="col-db-type">{t.exams.colCategory}</th>
                  <th className="col-db-subject">{t.exams.colSubject}</th>
                  <th className="col-db-datetime">{t.exams.colDateTime}</th>
                  <th className="col-db-venue">{t.exams.colVenue}</th>
                  <th className="col-db-countdown">{t.exams.colCountdown}</th>
                  <th className="col-db-status">{t.exams.colStatus}</th>
                  <th className="col-db-weight">{t.exams.colWeight}</th>
                  <th className="col-db-score">{t.exams.colScore}</th>
                  <th className="col-db-actions"></th>
                </tr>
              </thead>
              <tbody>
                {sortedExams.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="empty-state">
                      {t.exams.empty}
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
                      lang,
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
                        <td className="cell-wrap-title col-db-title">{ex.title}</td>
                        <td className="col-db-type">
                          <span className="badge tag-slate">
                            {formatExamType(ex.examType, lang)}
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
                        <td className="col-db-datetime">
                          <strong>{formatShortDate(ex.date, lang)}</strong>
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
                        <td className="col-db-venue">{ex.venue || t.common.tba}</td>
                        <td className="col-db-countdown">
                          <span className={`badge badge-mono ${countdownClass}`}>
                            {ex.status === 'Completed'
                              ? formatExamStatus('Completed', lang)
                              : countdown.label}
                          </span>
                        </td>
                        <td className="col-db-status">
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
                            {EXAM_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {formatExamStatus(st, lang)}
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
                              aria-label={t.exams.weightAria(ex.title)}
                              className="inline-number-input inline-num-compact"
                              value={ex.scoreWeight}
                              onChange={(e) =>
                                onUpdateExam(ex.id, {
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
                              aria-label={t.exams.earnedAria(ex.title)}
                              className="inline-number-input inline-num-compact"
                              value={ex.earnedScore ?? ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                onUpdateExam(ex.id, {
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
                              aria-label={t.exams.maxAria(ex.title)}
                              className="inline-number-input inline-num-max"
                              value={ex.maxScore}
                              onChange={(e) =>
                                onUpdateExam(ex.id, {
                                  maxScore: Math.max(1, Number(e.target.value) || 100),
                                })
                              }
                            />
                          </div>
                        </td>
                        <td className="col-db-actions">
                          <div className="row-actions-compact">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm icon-only-btn"
                              aria-label={t.exams.editAria(ex.title)}
                              onClick={() => onEditExam(ex)}
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm icon-only-btn"
                              aria-label={t.exams.deleteAria(ex.title)}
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
      )}
    </section>
  );
};
