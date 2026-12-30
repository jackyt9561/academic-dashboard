import React from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  ClipboardList,
  Clock,
  FileDown,
  Globe,
  GraduationCap,
  LayoutDashboard,
  MapPin,
  Plus,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  AssignmentItem,
  DayOfWeek,
  ExamItem,
  GpaScale,
  InternshipApplication,
  NavTab,
  Subject,
  TimetableSlot,
} from '../types';
import {
  computeSubjectGradeSummary,
  computeTimeRemaining,
  formatShortDate,
  percentToLetterAndGpa,
} from '../utils/academicMath';
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatCoursesCount,
  formatCreditsCount,
  formatDayOfWeek,
  formatExamType,
  formatTermsCount,
} from '../i18n/translations';

/* 1. Mobile Bottom Tab Bar (5 spacious thumb-friendly buckets) */
export const MobileBottomNav: React.FC<{
  activeTab: NavTab;
  openTasksCount: number;
  upcomingExamsCount: number;
  onSelectTab: (tab: NavTab) => void;
}> = ({ activeTab, openTasksCount, upcomingExamsCount, onSelectTab }) => {
  const { t } = useLanguage();
  const workBadge = openTasksCount + upcomingExamsCount;
  const isWorkActive = activeTab === 'assignments' || activeTab === 'exams';
  const isScheduleActive = activeTab === 'timetable' || activeTab === 'calendar';

  return (
    <nav
      className="mobile-bottom-nav"
      id="mobile-bottom-nav"
      aria-label={t.mobileNav.ariaLabel}
      data-pdf-hide="true"
    >
      <button
        type="button"
        id="mnav-overview"
        className={`mobile-bottom-tab ${activeTab === 'overview' ? 'active' : ''}`}
        onClick={() => onSelectTab('overview')}
      >
        <LayoutDashboard size={19} />
        <span>{t.mobileNav.home}</span>
      </button>

      <button
        type="button"
        id="mnav-subjects"
        className={`mobile-bottom-tab ${activeTab === 'subjects' ? 'active' : ''}`}
        onClick={() => onSelectTab('subjects')}
      >
        <BookOpen size={19} />
        <span>{t.mobileNav.courses}</span>
      </button>

      <button
        type="button"
        id="mnav-work"
        className={`mobile-bottom-tab ${isWorkActive ? 'active' : ''}`}
        onClick={() =>
          onSelectTab(activeTab === 'exams' ? 'exams' : 'assignments')
        }
      >
        <span className="mobile-tab-icon-wrap">
          <ClipboardList size={19} />
          {workBadge > 0 && (
            <span className="mobile-tab-dot-badge">
              {workBadge > 99 ? '99+' : workBadge}
            </span>
          )}
        </span>
        <span>{t.mobileNav.work}</span>
      </button>

      <button
        type="button"
        id="mnav-schedule"
        className={`mobile-bottom-tab ${isScheduleActive ? 'active' : ''}`}
        onClick={() =>
          onSelectTab(activeTab === 'calendar' ? 'calendar' : 'timetable')
        }
      >
        <CalendarClock size={19} />
        <span>{t.mobileNav.schedule}</span>
      </button>

      <button
        type="button"
        id="mnav-internships"
        className={`mobile-bottom-tab ${activeTab === 'internships' ? 'active' : ''}`}
        onClick={() => onSelectTab('internships')}
      >
        <Briefcase size={19} />
        <span>{t.mobileNav.career}</span>
      </button>
    </nav>
  );
};

/* 2. Mobile Quick Add & Tools Bottom Sheet */
export const MobileQuickActionsSheet: React.FC<{
  open: boolean;
  isExportingPdf: boolean;
  onClose: () => void;
  onAddSubject: () => void;
  onAddAssignment: () => void;
  onAddExam: () => void;
  onAddActivity: () => void;
  onAddInternship: () => void;
  onOpenWeights: () => void;
  onExportIcs: () => void;
  onExportPdf: () => void;
  onOpenSettings: () => void;
}> = ({
  open,
  isExportingPdf,
  onClose,
  onAddSubject,
  onAddAssignment,
  onAddExam,
  onAddActivity,
  onAddInternship,
  onOpenWeights,
  onExportIcs,
  onExportPdf,
  onOpenSettings,
}) => {
  const { t, toggleLang } = useLanguage();
  if (!open) return null;

  const runAndClose = (fn: () => void) => {
    onClose();
    fn();
  };

  return (
    <div
      className="modal-backdrop mobile-sheet-backdrop"
      onClick={onClose}
      data-pdf-hide="true"
    >
      <div
        className="mobile-action-sheet"
        id="mobile-quick-actions-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mobile-sheet-handle" aria-hidden="true" />
        <div className="mobile-sheet-header">
          <strong id="mobile-sheet-title">{t.mobileSheet.title}</strong>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label={t.mobileSheet.closeAria}
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="mobile-sheet-grid">
          <button
            type="button"
            id="msheet-add-subject"
            className="mobile-sheet-tile"
            onClick={() => runAndClose(onAddSubject)}
          >
            <span className="mobile-sheet-icon tag-sage">
              <BookOpen size={16} />
            </span>
            <div>
              <div className="mobile-sheet-tile-title">
                {t.mobileSheet.addSubjectTitle}
              </div>
              <div className="mobile-sheet-tile-sub">
                {t.mobileSheet.addSubjectSub}
              </div>
            </div>
          </button>

          <button
            type="button"
            id="msheet-add-assignment"
            className="mobile-sheet-tile"
            onClick={() => runAndClose(onAddAssignment)}
          >
            <span className="mobile-sheet-icon tag-amber">
              <ClipboardList size={16} />
            </span>
            <div>
              <div className="mobile-sheet-tile-title">
                {t.mobileSheet.addAssignmentTitle}
              </div>
              <div className="mobile-sheet-tile-sub">
                {t.mobileSheet.addAssignmentSub}
              </div>
            </div>
          </button>

          <button
            type="button"
            id="msheet-add-exam"
            className="mobile-sheet-tile"
            onClick={() => runAndClose(onAddExam)}
          >
            <span className="mobile-sheet-icon tag-terracotta">
              <GraduationCap size={16} />
            </span>
            <div>
              <div className="mobile-sheet-tile-title">
                {t.mobileSheet.addExamTitle}
              </div>
              <div className="mobile-sheet-tile-sub">
                {t.mobileSheet.addExamSub}
              </div>
            </div>
          </button>

          <button
            type="button"
            id="msheet-add-activity"
            className="mobile-sheet-tile"
            onClick={() => runAndClose(onAddActivity)}
          >
            <span className="mobile-sheet-icon tag-teal">
              <CalendarDays size={16} />
            </span>
            <div>
              <div className="mobile-sheet-tile-title">
                {t.mobileSheet.addActivityTitle}
              </div>
              <div className="mobile-sheet-tile-sub">
                {t.mobileSheet.addActivitySub}
              </div>
            </div>
          </button>

          <button
            type="button"
            id="msheet-add-internship"
            className="mobile-sheet-tile"
            onClick={() => runAndClose(onAddInternship)}
          >
            <span className="mobile-sheet-icon tag-slate">
              <Briefcase size={16} />
            </span>
            <div>
              <div className="mobile-sheet-tile-title">
                {t.mobileSheet.addInternshipTitle}
              </div>
              <div className="mobile-sheet-tile-sub">
                {t.mobileSheet.addInternshipSub}
              </div>
            </div>
          </button>

          <button
            type="button"
            id="msheet-edit-weights"
            className="mobile-sheet-tile"
            onClick={() => runAndClose(onOpenWeights)}
          >
            <span className="mobile-sheet-icon tag-ochre">
              <SlidersHorizontal size={16} />
            </span>
            <div>
              <div className="mobile-sheet-tile-title">
                {t.mobileSheet.weightsTitle}
              </div>
              <div className="mobile-sheet-tile-sub">
                {t.mobileSheet.weightsSub}
              </div>
            </div>
          </button>
        </div>

        <div className="mobile-sheet-list">
          <button
            type="button"
            id="msheet-toggle-language"
            className="mobile-sheet-row"
            onClick={() => runAndClose(toggleLang)}
          >
            <Globe size={16} />
            <span>{t.mobileSheet.switchLanguage}</span>
          </button>
          <button
            type="button"
            id="msheet-export-ics"
            className="mobile-sheet-row"
            onClick={() => runAndClose(onExportIcs)}
          >
            <CalendarPlus size={16} />
            <span>{t.mobileSheet.exportIcs}</span>
          </button>
          <button
            type="button"
            id="msheet-export-pdf"
            className="mobile-sheet-row"
            disabled={isExportingPdf}
            onClick={() => runAndClose(onExportPdf)}
          >
            <FileDown size={16} />
            <span>
              {isExportingPdf
                ? t.mobileSheet.exportingPdf
                : t.mobileSheet.exportPdf}
            </span>
          </button>
          <button
            type="button"
            id="msheet-open-settings"
            className="mobile-sheet-row"
            onClick={() => runAndClose(onOpenSettings)}
          >
            <Settings size={16} />
            <span>{t.mobileSheet.settings}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* 3. Calm, Un-Packed Mobile Overview Digest */
const ORDERED_DAYS: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const MobileOverviewDigest: React.FC<{
  subjects: Subject[];
  timetable: TimetableSlot[];
  assignments: AssignmentItem[];
  exams: ExamItem[];
  internships: InternshipApplication[];
  gpaScale: GpaScale;
  creditWeightedAvgPercent: number | null;
  totalCredits: number;
  termGpa: number | null;
  termLetter: string | null;
  cumulativeGpa: number | null;
  semestersCount: number;
  openAssignmentsCount: number;
  dueWithin7Days: number;
  upcomingExamsCount: number;
  now: Date;
  onSelectTab: (tab: NavTab) => void;
  onOpenWeights: (subjectId: string) => void;
  onAddSubject: () => void;
}> = ({
  subjects,
  timetable,
  assignments,
  exams,
  internships,
  gpaScale,
  creditWeightedAvgPercent,
  totalCredits,
  termGpa,
  termLetter,
  cumulativeGpa,
  semestersCount,
  openAssignmentsCount,
  dueWithin7Days,
  upcomingExamsCount,
  now,
  onSelectTab,
  onOpenWeights,
  onAddSubject,
}) => {
  const { lang, t } = useLanguage();

  // Upcoming open tasks + upcoming exams combined (top 4)
  const upcomingItems = [
    ...assignments
      .filter((a) => a.status !== 'Submitted')
      .map((a) => ({
        id: `asg-${a.id}`,
        title: a.title,
        date: a.pushDate,
        time: a.dueTime,
        subject: subjects.find((s) => s.id === a.subjectId),
        kindLabel: t.mobileDigest.assignmentKind,
        tab: 'assignments' as NavTab,
      })),
    ...exams
      .filter((e) => e.status !== 'Completed')
      .map((e) => ({
        id: `ex-${e.id}`,
        title: e.title,
        date: e.date,
        time: e.startTime,
        subject: subjects.find((s) => s.id === e.subjectId),
        kindLabel: formatExamType(e.examType, lang),
        tab: 'exams' as NavTab,
      })),
  ]
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    .slice(0, 4);

  const sortedSlots = [...timetable].sort((a, b) => {
    const d = ORDERED_DAYS.indexOf(a.day) - ORDERED_DAYS.indexOf(b.day);
    return d !== 0 ? d : a.startTime.localeCompare(b.startTime);
  });

  const activeInternships = internships.filter(
    (i) => i.stage !== 'Archived' && i.stage !== 'Saved',
  ).length;
  const interviewOrOffer = internships.filter(
    (i) => i.stage === 'Interview' || i.stage === 'Offer',
  ).length;

  return (
    <div className="mobile-digest-stack" id="mobile-overview-digest">
      {/* Compact 2x2 KPI Grid */}
      <div className="mobile-kpi-grid">
        <button
          type="button"
          className="mobile-kpi-card"
          onClick={() => onSelectTab('subjects')}
        >
          <div className="mobile-kpi-top">
            <span>{t.mobileDigest.weightedAvg}</span>
            <BookOpen size={13} />
          </div>
          <div className="mobile-kpi-val">
            {creditWeightedAvgPercent !== null
              ? `${creditWeightedAvgPercent.toFixed(1)}%`
              : '—'}
          </div>
          <div className="mobile-kpi-sub">
            {formatCoursesCount(subjects.length, lang)} ·{' '}
            {formatCreditsCount(totalCredits, lang)}
          </div>
        </button>

        <button
          type="button"
          className="mobile-kpi-card"
          onClick={() => onSelectTab('subjects')}
        >
          <div className="mobile-kpi-top">
            <span>{t.mobileDigest.gpaLabel(gpaScale)}</span>
            <Award size={13} />
          </div>
          <div className="mobile-kpi-val">
            {termGpa !== null ? `${termGpa.toFixed(2)} ${termLetter || ''}` : '—'}
          </div>
          <div className="mobile-kpi-sub">
            cGPA {cumulativeGpa !== null ? cumulativeGpa.toFixed(2) : '—'} ·{' '}
            {formatTermsCount(semestersCount, lang)}
          </div>
        </button>

        <button
          type="button"
          className="mobile-kpi-card"
          onClick={() => onSelectTab('assignments')}
        >
          <div className="mobile-kpi-top">
            <span>{t.kpi.openAssignments}</span>
            <ClipboardList size={13} />
          </div>
          <div className="mobile-kpi-val">{openAssignmentsCount}</div>
          <div className="mobile-kpi-sub">
            {t.mobileDigest.dueIn7d(dueWithin7Days)}
          </div>
        </button>

        <button
          type="button"
          className="mobile-kpi-card"
          onClick={() => onSelectTab('exams')}
        >
          <div className="mobile-kpi-top">
            <span>{t.kpi.upcomingExams}</span>
            <GraduationCap size={13} />
          </div>
          <div className="mobile-kpi-val">{upcomingExamsCount}</div>
          <div className="mobile-kpi-sub">
            {t.mobileDigest.totalRecorded(exams.length)}
          </div>
        </button>
      </div>

      {/* Upcoming Deadlines & Exams Focus Card */}
      <div className="mobile-digest-card">
        <div className="mobile-digest-header">
          <strong>{t.mobileDigest.upcomingWorkExams}</strong>
          <button
            type="button"
            className="mobile-link-btn"
            onClick={() => onSelectTab('assignments')}
          >
            {t.mobileDigest.viewAll} <ChevronRight size={14} />
          </button>
        </div>

        {upcomingItems.length === 0 ? (
          <div className="mobile-digest-empty">
            {assignments.length + exams.length > 0
              ? t.mobileDigest.allCompleted(assignments.length, exams.length)
              : t.mobileDigest.noPending}
          </div>
        ) : (
          <div className="mobile-digest-list">
            {upcomingItems.map((item) => {
              const countdown = computeTimeRemaining(
                item.date,
                item.time,
                false,
                now,
                lang,
              );
              return (
                <button
                  key={item.id}
                  type="button"
                  className="mobile-digest-row"
                  onClick={() => onSelectTab(item.tab)}
                >
                  <div className="mobile-digest-row-main">
                    <div className="mobile-digest-row-title">{item.title}</div>
                    <div className="mobile-digest-row-meta">
                      {item.subject && (
                        <span
                          className={`badge badge-mono tag-${item.subject.colorTag}`}
                        >
                          {item.subject.code}
                        </span>
                      )}
                      <span>
                        {item.kindLabel} · {formatShortDate(item.date, lang)}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`badge badge-mono ${
                      countdown.tone === 'overdue' || countdown.tone === 'urgent'
                        ? 'urgency-High'
                        : countdown.tone === 'soon'
                          ? 'urgency-Medium'
                          : 'status-Not-Started'
                    }`}
                  >
                    {countdown.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Courses Snapshot Card */}
      <div className="mobile-digest-card">
        <div className="mobile-digest-header">
          <strong>{t.mobileDigest.coursesGrades}</strong>
          <button
            type="button"
            className="mobile-link-btn"
            onClick={() => onSelectTab('subjects')}
          >
            {subjects.length > 0 ? t.mobileDigest.details : t.mobileDigest.add}{' '}
            <ChevronRight size={14} />
          </button>
        </div>

        {subjects.length === 0 ? (
          <div className="mobile-digest-empty">
            <span>{t.mobileDigest.noCoursesYet}</span>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              style={{ marginTop: 8 }}
              onClick={onAddSubject}
            >
              <Plus size={13} /> {t.subjects.addSubject}
            </button>
          </div>
        ) : (
          <div className="mobile-digest-list">
            {subjects.map((sub) => {
              const summary = computeSubjectGradeSummary(sub, assignments, exams);
              const letter =
                summary.rawAveragePercent !== null
                  ? percentToLetterAndGpa(summary.rawAveragePercent, gpaScale)
                  : null;
              return (
                <div key={sub.id} className="mobile-digest-row">
                  <div
                    className="mobile-digest-row-main"
                    style={{ cursor: 'pointer' }}
                    onClick={() => onSelectTab('subjects')}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span className={`badge badge-mono tag-${sub.colorTag}`}>
                        {sub.code}
                      </span>
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {sub.credits} {t.common.creditsShort}
                      </span>
                    </div>
                    <div className="mobile-digest-row-title">{sub.name}</div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ flexShrink: 0 }}
                    onClick={() => onOpenWeights(sub.id)}
                  >
                    {summary.currentAveragePercent !== null && letter
                      ? `${summary.currentAveragePercent.toFixed(1)}% (${letter.letter})`
                      : t.mobileDigest.weightsBtn}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Weekly Timetable Snapshot Card */}
      <div className="mobile-digest-card">
        <div className="mobile-digest-header">
          <strong>{t.mobileDigest.weeklySchedule}</strong>
          <button
            type="button"
            className="mobile-link-btn"
            onClick={() => onSelectTab('timetable')}
          >
            {t.mobileDigest.timetableLink} <ChevronRight size={14} />
          </button>
        </div>

        {sortedSlots.length === 0 ? (
          <div className="mobile-digest-empty">
            {t.mobileDigest.noSessionsYet}
          </div>
        ) : (
          <div className="mobile-digest-list">
            {sortedSlots.slice(0, 5).map((slot) => {
              const matched =
                subjects.find((s) => s.id === slot.subjectId) ||
                subjects.find(
                  (s) => s.code.toLowerCase() === slot.courseCode.toLowerCase(),
                );
              return (
                <button
                  key={slot.id}
                  type="button"
                  className="mobile-digest-row"
                  onClick={() => onSelectTab('timetable')}
                >
                  <div className="mobile-digest-row-main">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        className={`badge badge-mono tag-${matched?.colorTag || 'sage'}`}
                      >
                        {formatDayOfWeek(slot.day, lang)}
                      </span>
                      <strong style={{ fontSize: 13 }}>{slot.courseCode}</strong>
                      <span
                        style={{
                          fontSize: 12,
                          color: 'var(--text-secondary)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                        }}
                      >
                        <Clock size={11} /> {slot.startTime}–{slot.endTime}
                      </span>
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: 11.5,
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--text-secondary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                    }}
                  >
                    <MapPin size={11} />{' '}
                    {(slot.room || t.common.tba).split(',')[0]}
                  </span>
                </button>
              );
            })}
            {sortedSlots.length > 5 && (
              <button
                type="button"
                className="mobile-link-btn"
                style={{ alignSelf: 'flex-start', paddingTop: 4 }}
                onClick={() => onSelectTab('timetable')}
              >
                {t.mobileDigest.moreSessions(sortedSlots.length - 5)}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Career & Internship Summary Card */}
      <button
        type="button"
        className="mobile-digest-card mobile-career-banner"
        onClick={() => onSelectTab('internships')}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Briefcase size={15} />
            <strong>{t.mobileDigest.careerTitle}</strong>
          </div>
          <div
            style={{
              fontSize: 12.5,
              color: 'var(--text-secondary)',
              marginTop: 3,
            }}
          >
            {t.mobileDigest.careerSub(
              internships.length,
              activeInternships,
              interviewOrOffer,
            )}
          </div>
        </div>
        <ChevronRight size={16} />
      </button>
    </div>
  );
};
