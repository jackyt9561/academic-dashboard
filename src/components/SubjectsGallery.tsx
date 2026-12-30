import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Clock,
  MapPin,
  Plus,
  SlidersHorizontal,
  Pencil,
  Target,
} from 'lucide-react';
import type {
  AssignmentItem,
  ExamItem,
  GpaScale,
  Subject,
  TimetableSlot,
} from '../types';
import {
  computeSubjectGradeSummary,
  computeTargetGradeRequirement,
  percentToLetterAndGpa,
} from '../utils/academicMath';
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatCreditsCount,
  formatDayOfWeek,
  formatOpenAssignmentsCount,
  formatSessionType,
  formatUpcomingExamsCount,
} from '../i18n/translations';

interface SubjectsGalleryProps {
  subjects: Subject[];
  timetable: TimetableSlot[];
  assignments: AssignmentItem[];
  exams: ExamItem[];
  gpaScale: GpaScale;
  onAddSubject: () => void;
  onEditSubject: (subject: Subject) => void;
  onUpdateSubjectTarget: (subjectId: string, targetGrade: number) => void;
  onOpenWeightsManager: (subjectId: string) => void;
  onOpenSubjectPeek: (subject: Subject, kind: 'assignments' | 'exams') => void;
}

export const SubjectsGallery: React.FC<SubjectsGalleryProps> = ({
  subjects,
  timetable,
  assignments,
  exams,
  gpaScale,
  onAddSubject,
  onEditSubject,
  onUpdateSubjectTarget,
  onOpenWeightsManager,
  onOpenSubjectPeek,
}) => {
  const { lang, t } = useLanguage();
  const totalCredits = subjects.reduce((acc, s) => acc + (s.credits || 0), 0);

  return (
    <section className="section-block" id="subjects-gallery-section">
      <div className="section-header">
        <div className="section-title-group">
          <BookOpen size={18} />
          <h2 className="section-title">{t.subjects.title}</h2>
          <span className="badge badge-mono tag-ochre">
            {formatCreditsCount(totalCredits, lang)}
          </span>
        </div>

        <button
          type="button"
          className="btn btn-sm btn-primary"
          id="btn-add-subject-gallery"
          onClick={onAddSubject}
        >
          <Plus size={13} /> {t.subjects.addSubject}
        </button>
      </div>

      {subjects.length === 0 ? (
        <div className="db-container empty-state">{t.subjects.empty}</div>
      ) : (
        <div className="subject-gallery">
          {subjects.map((sub) => {
            const summary = computeSubjectGradeSummary(sub, assignments, exams);
            const letterInfo =
              summary.rawAveragePercent !== null
                ? percentToLetterAndGpa(summary.rawAveragePercent, gpaScale)
                : null;
            const targetPct = sub.targetGrade ?? 85;
            const targetLetter = percentToLetterAndGpa(targetPct, gpaScale);
            const targetReq = computeTargetGradeRequirement(summary, targetPct, lang);

            const pendingTasks = assignments.filter(
              (a) => a.subjectId === sub.id && a.status !== 'Submitted',
            ).length;
            const upcomingExams = exams.filter(
              (e) => e.subjectId === sub.id && e.status !== 'Completed',
            ).length;
            const subjectSlots = timetable.filter(
              (slot) =>
                slot.subjectId === sub.id ||
                slot.courseCode.toLowerCase() === sub.code.toLowerCase(),
            );

            return (
              <article key={sub.id} className="subject-card">
                <div className={`subject-cover tag-${sub.colorTag}`}>
                  <span className="badge-mono" style={{ fontWeight: 600 }}>
                    {sub.code}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {letterInfo && (
                      <span
                        className="badge badge-mono"
                        style={{
                          background: 'rgba(255, 255, 255, 0.72)',
                          color: '#1e1d1a',
                          fontWeight: 600,
                        }}
                      >
                        {letterInfo.letter} · {letterInfo.points.toFixed(1)}
                      </span>
                    )}
                    <span style={{ fontSize: 11.5, fontWeight: 500 }}>
                      {sub.credits} {t.common.creditsShort}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: '2px 5px' }}
                      aria-label={t.subjects.editAria(sub.code)}
                      onClick={() => onEditSubject(sub)}
                    >
                      <Pencil size={12} />
                    </button>
                  </div>
                </div>

                <div className="subject-card-body">
                  <div>
                    <h3 className="subject-name">{sub.name}</h3>
                    <div className="subject-meta" style={{ marginTop: 3 }}>
                      <span>{sub.instructor || t.subjects.instructorTba}</span>
                      <span>{sub.semester}</span>
                    </div>
                  </div>

                  {/* Weekly Class Schedule & Venues */}
                  {subjectSlots.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {subjectSlots.map((slot) => (
                        <div
                          key={slot.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 6,
                            fontSize: 11.5,
                            color: 'var(--text-secondary)',
                            background: 'var(--bg-subtle)',
                            padding: '4px 8px',
                            borderRadius: 5,
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Clock size={11} />
                            <strong>{formatDayOfWeek(slot.day, lang)}</strong>{' '}
                            {slot.startTime}–{slot.endTime}
                            <span style={{ color: 'var(--text-muted)' }}>
                              ({formatSessionType(slot.sessionType, lang)})
                            </span>
                          </span>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 3,
                              fontFamily: 'var(--font-mono)',
                              fontSize: 11,
                            }}
                          >
                            <MapPin size={10} />
                            {(slot.room || t.common.tba).trim()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Current Grade & Weight Progress */}
                  <div
                    style={{
                      background: 'var(--bg-subtle)',
                      padding: '9px 10px',
                      borderRadius: 6,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 6,
                        fontSize: 12,
                      }}
                    >
                      <span style={{ color: 'var(--text-secondary)' }}>
                        {t.subjects.currentGrade}
                      </span>
                      <strong style={{ fontFamily: 'var(--font-mono)' }}>
                        {summary.currentAveragePercent !== null
                          ? `${summary.currentAveragePercent.toFixed(1)}% ${t.subjects.ptsFormat(
                              summary.weightedEarnedPoints,
                              summary.gradedWeight,
                            )}`
                          : t.subjects.noGradedYet}
                      </strong>
                    </div>

                    <div
                      className="progress-track"
                      title={t.subjects.allocatedProgressTitle}
                    >
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.min(100, summary.totalAllocatedWeight)}%`,
                          background:
                            summary.weightStatus === 'over'
                              ? 'var(--danger-text)'
                              : summary.weightStatus === 'exact'
                                ? 'var(--accent-primary)'
                                : 'var(--warning-text)',
                        }}
                      />
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: 11.5,
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          color:
                            summary.weightStatus === 'exact'
                              ? 'var(--success-text)'
                              : summary.weightStatus === 'over'
                                ? 'var(--danger-text)'
                                : 'var(--warning-text)',
                          fontWeight: 500,
                        }}
                      >
                        {summary.weightStatus === 'exact' ? (
                          <>
                            <CheckCircle2 size={12} /> {t.subjects.weightsExact}
                          </>
                        ) : summary.weightStatus === 'over' ? (
                          <>
                            <AlertTriangle size={12} />{' '}
                            {t.subjects.weightsOver(summary.totalAllocatedWeight)}
                          </>
                        ) : (
                          <>
                            <AlertTriangle size={12} />{' '}
                            {t.subjects.weightsUnder(summary.totalAllocatedWeight)}
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '2px 6px', fontSize: 11.5 }}
                        onClick={() => onOpenWeightsManager(sub.id)}
                      >
                        <SlidersHorizontal size={11} />{' '}
                        {t.subjects.weightsWhatIfBtn}
                      </button>
                    </div>

                    {/* Inline What-If / Target Grade Calculator */}
                    <div
                      style={{
                        borderTop: '1px dashed var(--border-subtle)',
                        paddingTop: 6,
                        marginTop: 2,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                        fontSize: 11.5,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                        }}
                      >
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            color: 'var(--text-secondary)',
                            fontWeight: 500,
                          }}
                        >
                          <Target size={11} />{' '}
                          {t.subjects.targetLabel(targetLetter.letter)}
                        </span>
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={1}
                            aria-label={t.subjects.targetInputAria(sub.code)}
                            className="inline-number-input"
                            style={{ width: 46, padding: '1px 4px', fontSize: 11.5 }}
                            value={targetPct}
                            onChange={(e) =>
                              onUpdateSubjectTarget(
                                sub.id,
                                Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                              )
                            }
                          />
                          <span>%</span>
                        </label>
                      </div>
                      <div
                        style={{
                          color:
                            targetReq.status === 'unreachable'
                              ? 'var(--danger-text)'
                              : targetReq.status === 'clinched'
                                ? 'var(--success-text)'
                                : 'var(--text-muted)',
                          lineHeight: 1.35,
                        }}
                      >
                        {targetReq.message}
                      </div>
                    </div>
                  </div>

                  {sub.notes && (
                    <p
                      style={{
                        margin: 0,
                        fontSize: 12,
                        color: 'var(--text-muted)',
                        lineHeight: 1.4,
                      }}
                    >
                      {sub.notes}
                    </p>
                  )}

                  <div className="subject-stats-row">
                    <button
                      type="button"
                      id={`btn-peek-assignments-${sub.id}`}
                      className="subject-stat-trigger"
                      onClick={() => onOpenSubjectPeek(sub, 'assignments')}
                      title={t.subjects.peekAssignmentsTitle(sub.code)}
                    >
                      {formatOpenAssignmentsCount(pendingTasks, lang)}
                    </button>
                    <button
                      type="button"
                      id={`btn-peek-exams-${sub.id}`}
                      className="subject-stat-trigger"
                      onClick={() => onOpenSubjectPeek(sub, 'exams')}
                      title={t.subjects.peekExamsTitle(sub.code)}
                    >
                      {formatUpcomingExamsCount(upcomingExams, lang)}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
