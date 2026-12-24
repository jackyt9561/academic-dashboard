import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  Download,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Settings,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import type {
  AcademicState,
  ActivityItem,
  AssignmentItem,
  ExamItem,
  InternshipApplication,
  InternshipStage,
  NavTab,
  Subject,
  TimetableSlot,
  UploadedTimetableRef,
} from './types';
import { buildInitialAcademicState } from './data/seedData';
import {
  computeSubjectGradeSummary,
  computeTimeRemaining,
  createId,
  toISODateOffset,
  validateImportedState,
} from './utils/academicMath';
import { TimetableSection } from './components/TimetableSection';
import { SubjectsGallery } from './components/SubjectsGallery';
import { AssignmentsDatabase } from './components/AssignmentsDatabase';
import { ExamsDatabase } from './components/ExamsDatabase';
import { DueDateCalendar } from './components/DueDateCalendar';
import { InternshipsTracker } from './components/InternshipsTracker';
import {
  ActivityModal,
  AssignmentModal,
  BackupSettingsModal,
  ExamModal,
  InternshipModal,
  SubjectModal,
  TimetableModal,
  WeightsManagerModal,
} from './components/Modals';

const STORAGE_KEY = 'studydesk_academic_state_v1';
const THEME_KEY = 'studydesk_theme';

const COLOR_CYCLE: Subject['colorTag'][] = [
  'sage',
  'amber',
  'slate',
  'terracotta',
  'teal',
  'ochre',
];

function loadSavedState(): AcademicState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (validateImportedState(parsed)) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt storage
  }
  return buildInitialAcademicState();
}

export function App() {
  const [state, setState] = useState<AcademicState>(loadSavedState);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  });
  const [now, setNow] = useState(() => new Date());

  // Modal states
  const [ttModal, setTtModal] = useState<{
    open: boolean;
    tab: 'ai' | 'manual';
    editing: TimetableSlot | null;
  }>({ open: false, tab: 'ai', editing: null });
  const [subjectModal, setSubjectModal] = useState<{
    open: boolean;
    editing: Subject | null;
  }>({ open: false, editing: null });
  const [assignmentModal, setAssignmentModal] = useState<{
    open: boolean;
    editing: AssignmentItem | null;
  }>({ open: false, editing: null });
  const [examModal, setExamModal] = useState<{
    open: boolean;
    editing: ExamItem | null;
  }>({ open: false, editing: null });
  const [activityModal, setActivityModal] = useState<{
    open: boolean;
    defaultDate?: string;
  }>({ open: false });
  const [internshipModal, setInternshipModal] = useState<{
    open: boolean;
    editing: InternshipApplication | null;
    defaultStage?: InternshipStage;
  }>({ open: false, editing: null });
  const [weightsModal, setWeightsModal] = useState<{
    open: boolean;
    subjectId?: string;
  }>({ open: false });
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }
  }, [state]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Metrics for summary callouts
  const overviewStats = useMemo(() => {
    const openAssignments = state.assignments.filter((a) => a.status !== 'Submitted');
    const dueWithin7Days = openAssignments.filter((a) => {
      const info = computeTimeRemaining(a.pushDate, a.dueTime, false, now);
      return info.diffMs <= 7 * 24 * 3600 * 1000;
    }).length;

    const upcomingExams = state.exams.filter((e) => e.status !== 'Completed');
    const nextExam = [...upcomingExams].sort((a, b) => a.date.localeCompare(b.date))[0];

    const subSummaries = state.subjects.map((s) =>
      computeSubjectGradeSummary(s, state.assignments, state.exams),
    );
    const gradedSubs = subSummaries.filter((s) => s.currentAveragePercent !== null);
    const overallAvg =
      gradedSubs.length > 0
        ? Math.round(
            (gradedSubs.reduce((acc, s) => acc + (s.currentAveragePercent || 0), 0) /
              gradedSubs.length) *
              10,
          ) / 10
        : null;

    const exact100Count = subSummaries.filter((s) => s.weightStatus === 'exact').length;

    const activeInternships = state.internships.filter(
      (i) => i.stage !== 'Archived' && i.stage !== 'Saved',
    ).length;
    const interviewOrOffer = state.internships.filter(
      (i) => i.stage === 'Interview' || i.stage === 'Offer',
    ).length;

    return {
      openAssignmentsCount: openAssignments.length,
      dueWithin7Days,
      upcomingExamsCount: upcomingExams.length,
      nextExam,
      overallAvg,
      exact100Count,
      activeInternships,
      interviewOrOffer,
    };
  }, [state, now]);

  /* State mutators */
  const handleSaveSingleSlot = (slot: TimetableSlot, isEdit: boolean) => {
    setState((prev) => ({
      ...prev,
      timetable: isEdit
        ? prev.timetable.map((s) => (s.id === slot.id ? slot : s))
        : [...prev.timetable, slot],
    }));
  };

  const handleDeleteSlot = (id: string) => {
    setState((prev) => ({
      ...prev,
      timetable: prev.timetable.filter((s) => s.id !== id),
    }));
  };

  const handleImportTimetableBatch = (
    newSlots: TimetableSlot[],
    replaceExisting: boolean,
    autoCreateSubjects: boolean,
    uploadRef?: UploadedTimetableRef,
  ) => {
    setState((prev) => {
      const updatedSubjects = [...prev.subjects];

      const linkedSlots = newSlots.map((slot) => {
        let match = updatedSubjects.find(
          (s) => s.code.toLowerCase() === slot.courseCode.toLowerCase(),
        );
        if (!match && autoCreateSubjects && slot.courseCode.trim()) {
          match = {
            id: createId('sub'),
            code: slot.courseCode.toUpperCase(),
            name: slot.courseTitle || slot.courseCode.toUpperCase(),
            instructor: 'TBA',
            credits: 3,
            semester: 'Sem 1',
            colorTag: COLOR_CYCLE[updatedSubjects.length % COLOR_CYCLE.length],
          };
          updatedSubjects.push(match);
        }
        return {
          ...slot,
          subjectId: match?.id,
        };
      });

      return {
        ...prev,
        subjects: updatedSubjects,
        timetable: replaceExisting ? linkedSlots : [...prev.timetable, ...linkedSlots],
        lastTimetableUpload: uploadRef ?? prev.lastTimetableUpload,
      };
    });
  };

  const handleSaveSubject = (subject: Subject, isEdit: boolean) => {
    setState((prev) => ({
      ...prev,
      subjects: isEdit
        ? prev.subjects.map((s) => (s.id === subject.id ? subject : s))
        : [...prev.subjects, subject],
    }));
  };

  const handleDeleteSubject = (id: string) => {
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s.id !== id),
      assignments: prev.assignments.filter((a) => a.subjectId !== id),
      exams: prev.exams.filter((e) => e.subjectId !== id),
    }));
  };

  const handleSaveAssignment = (item: AssignmentItem, isEdit: boolean) => {
    setState((prev) => ({
      ...prev,
      assignments: isEdit
        ? prev.assignments.map((a) => (a.id === item.id ? item : a))
        : [...prev.assignments, item],
    }));
  };

  const handleUpdateAssignment = (id: string, patch: Partial<AssignmentItem>) => {
    setState((prev) => ({
      ...prev,
      assignments: prev.assignments.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  };

  const handleDeleteAssignment = (id: string) => {
    setState((prev) => ({
      ...prev,
      assignments: prev.assignments.filter((a) => a.id !== id),
    }));
  };

  const handleSaveExam = (exam: ExamItem, isEdit: boolean) => {
    setState((prev) => ({
      ...prev,
      exams: isEdit
        ? prev.exams.map((e) => (e.id === exam.id ? exam : e))
        : [...prev.exams, exam],
    }));
  };

  const handleUpdateExam = (id: string, patch: Partial<ExamItem>) => {
    setState((prev) => ({
      ...prev,
      exams: prev.exams.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  };

  const handleDeleteExam = (id: string) => {
    setState((prev) => ({
      ...prev,
      exams: prev.exams.filter((e) => e.id !== id),
    }));
  };

  const handleAddActivity = (item: ActivityItem) => {
    setState((prev) => ({
      ...prev,
      activities: [...prev.activities, item],
    }));
  };

  const handleToggleActivity = (id: string) => {
    setState((prev) => ({
      ...prev,
      activities: prev.activities.map((a) =>
        a.id === id ? { ...a, completed: !a.completed } : a,
      ),
    }));
  };

  const handleDeleteActivity = (id: string) => {
    setState((prev) => ({
      ...prev,
      activities: prev.activities.filter((a) => a.id !== id),
    }));
  };

  const handleSaveInternship = (item: InternshipApplication, isEdit: boolean) => {
    setState((prev) => ({
      ...prev,
      internships: isEdit
        ? prev.internships.map((i) => (i.id === item.id ? item : i))
        : [...prev.internships, item],
    }));
  };

  const handleUpdateInternshipStage = (id: string, stage: InternshipStage) => {
    setState((prev) => ({
      ...prev,
      internships: prev.internships.map((i) => (i.id === id ? { ...i, stage } : i)),
    }));
  };

  const handleDeleteInternship = (id: string) => {
    setState((prev) => ({
      ...prev,
      internships: prev.internships.filter((i) => i.id !== id),
    }));
  };

  const handleQuickExportJSON = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studydesk-backup-${toISODateOffset(0)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'overview', label: 'All-in-One Overview', icon: LayoutDashboard },
    {
      id: 'timetable',
      label: 'Class Timetable',
      icon: CalendarClock,
      count: state.timetable.length,
    },
    {
      id: 'subjects',
      label: 'Subjects Gallery',
      icon: BookOpen,
      count: state.subjects.length,
    },
    {
      id: 'assignments',
      label: 'Assignments & Projects',
      icon: ClipboardList,
      count: state.assignments.filter((a) => a.status !== 'Submitted').length,
    },
    {
      id: 'exams',
      label: 'Tests & Exams',
      icon: GraduationCap,
      count: state.exams.filter((e) => e.status !== 'Completed').length,
    },
    {
      id: 'calendar',
      label: 'Due-Date Calendar',
      icon: CalendarDays,
      count: state.activities.filter((a) => !a.completed).length,
    },
    {
      id: 'internships',
      label: 'Internships & Jobs',
      icon: Briefcase,
      count: state.internships.length,
    },
  ];

  const activeNavMeta = navItems.find((n) => n.id === activeTab) || navItems[0];

  return (
    <div className="app-shell">
      {/* Sidebar Navigation */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Workspace navigation">
        <div className="workspace-brand">
          <div className="brand-mark">S</div>
          <div className="brand-meta">
            <div className="brand-title">{state.studentName}</div>
            <div className="brand-subtitle">{state.semesterTitle}</div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm mobile-menu-btn"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={15} />
          </button>
        </div>

        <div className="sidebar-section-label">Workspace Views</div>
        <nav className="nav-list">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                id={`nav-${item.id}`}
                className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
              >
                <span className="nav-item-left">
                  <Icon size={15} />
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="nav-count">{item.count}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-section-label" style={{ marginTop: 10 }}>
          Quick Actions
        </div>
        <div className="nav-list">
          <button
            type="button"
            className="nav-item"
            id="sidebar-upload-tt"
            onClick={() => setTtModal({ open: true, tab: 'ai', editing: null })}
          >
            <span className="nav-item-left">
              <Plus size={14} />
              <span>Upload Timetable (AI)</span>
            </span>
          </button>
          <button
            type="button"
            className="nav-item"
            id="sidebar-edit-weights"
            onClick={() => setWeightsModal({ open: true })}
          >
            <span className="nav-item-left">
              <SlidersHorizontal size={14} />
              <span>Edit Score Weights</span>
            </span>
          </button>
        </div>

        <div className="sidebar-footer">
          <button
            type="button"
            className="nav-item"
            id="btn-quick-export"
            onClick={handleQuickExportJSON}
          >
            <span className="nav-item-left">
              <Download size={14} />
              <span>Export JSON Backup</span>
            </span>
          </button>
          <button
            type="button"
            className="nav-item"
            id="btn-open-settings"
            onClick={() => setSettingsOpen(true)}
          >
            <span className="nav-item-left">
              <Settings size={14} />
              <span>Backup & AI Settings</span>
            </span>
          </button>
          <button
            type="button"
            className="nav-item"
            id="btn-toggle-theme"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          >
            <span className="nav-item-left">
              {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
              <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-pane">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-sm mobile-menu-btn"
              aria-label="Open navigation"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={15} />
            </button>
            <div className="breadcrumb">
              <span>{state.studentName}</span>
              <span>/</span>
              <strong>{activeNavMeta.label}</strong>
            </div>
          </div>

          {/* Explicit User Action Buttons matching Word spec */}
          <div className="quick-actions-bar">
            <button
              type="button"
              className="btn btn-sm"
              id="qa-add-timetable"
              onClick={() => setTtModal({ open: true, tab: 'ai', editing: null })}
            >
              <Plus size={13} /> Add Timetable
            </button>
            <button
              type="button"
              className="btn btn-sm"
              id="qa-add-subject"
              onClick={() => setSubjectModal({ open: true, editing: null })}
            >
              <Plus size={13} /> Add Subject
            </button>
            <button
              type="button"
              className="btn btn-sm"
              id="qa-add-assignment"
              onClick={() => setAssignmentModal({ open: true, editing: null })}
            >
              <Plus size={13} /> Add Assignment
            </button>
            <button
              type="button"
              className="btn btn-sm"
              id="qa-add-activity"
              onClick={() => setActivityModal({ open: true })}
            >
              <Plus size={13} /> Add Activity
            </button>
            <button
              type="button"
              className="btn btn-sm"
              id="qa-edit-weights"
              onClick={() => setWeightsModal({ open: true })}
            >
              <SlidersHorizontal size={13} /> Edit Score Weights
            </button>
          </div>
        </header>

        <main className="page-container">
          <div className="page-header">
            <div>
              <h1 className="page-title">
                {activeTab === 'overview' ? state.semesterTitle : activeNavMeta.label}
              </h1>
              <p className="page-description">
                {activeTab === 'overview'
                  ? 'Manage your semester timetable, course weights, assignment push deadlines, exam schedule, and internship pipeline in one place.'
                  : `Focused workspace view for ${activeNavMeta.label.toLowerCase()} — changes save automatically in your browser.`}
              </p>
            </div>
          </div>

          {/* Overview Metric Callouts */}
          {activeTab === 'overview' && (
            <div className="metrics-strip">
              <div className="metric-tile">
                <div className="metric-label">
                  <span>Open Assignments</span>
                  <ClipboardList size={14} />
                </div>
                <div className="metric-value">{overviewStats.openAssignmentsCount}</div>
                <div className="metric-sub">
                  {overviewStats.dueWithin7Days} due within the next 7 days
                </div>
              </div>

              <div className="metric-tile">
                <div className="metric-label">
                  <span>Weighted Grade Avg</span>
                  <BookOpen size={14} />
                </div>
                <div className="metric-value">
                  {overviewStats.overallAvg !== null ? `${overviewStats.overallAvg}%` : '—'}
                </div>
                <div className="metric-sub">
                  {overviewStats.exact100Count}/{state.subjects.length} subjects at 100% weight
                </div>
              </div>

              <div className="metric-tile">
                <div className="metric-label">
                  <span>Upcoming Tests & Exams</span>
                  <GraduationCap size={14} />
                </div>
                <div className="metric-value">{overviewStats.upcomingExamsCount}</div>
                <div className="metric-sub">
                  {overviewStats.nextExam
                    ? `Next: ${overviewStats.nextExam.title}`
                    : 'No upcoming exams'}
                </div>
              </div>

              <div className="metric-tile">
                <div className="metric-label">
                  <span>Internship Pipeline</span>
                  <Briefcase size={14} />
                </div>
                <div className="metric-value">{state.internships.length}</div>
                <div className="metric-sub">
                  {overviewStats.activeInternships} active · {overviewStats.interviewOrOffer} in
                  interview/offer
                </div>
              </div>
            </div>
          )}

          {/* Render sections according to active tab */}
          {(activeTab === 'overview' || activeTab === 'subjects') && (
            <SubjectsGallery
              subjects={state.subjects}
              assignments={state.assignments}
              exams={state.exams}
              onAddSubject={() => setSubjectModal({ open: true, editing: null })}
              onEditSubject={(sub) => setSubjectModal({ open: true, editing: sub })}
              onOpenWeightsManager={(subId) =>
                setWeightsModal({ open: true, subjectId: subId })
              }
            />
          )}

          {(activeTab === 'overview' || activeTab === 'assignments') && (
            <AssignmentsDatabase
              assignments={state.assignments}
              subjects={state.subjects}
              now={now}
              onAddAssignment={() => setAssignmentModal({ open: true, editing: null })}
              onEditAssignment={(item) =>
                setAssignmentModal({ open: true, editing: item })
              }
              onUpdateAssignment={handleUpdateAssignment}
              onDeleteAssignment={handleDeleteAssignment}
            />
          )}

          {(activeTab === 'overview' || activeTab === 'exams') && (
            <ExamsDatabase
              exams={state.exams}
              subjects={state.subjects}
              now={now}
              onAddExam={() => setExamModal({ open: true, editing: null })}
              onEditExam={(ex) => setExamModal({ open: true, editing: ex })}
              onUpdateExam={handleUpdateExam}
              onDeleteExam={handleDeleteExam}
            />
          )}

          {(activeTab === 'overview' || activeTab === 'timetable') && (
            <TimetableSection
              slots={state.timetable}
              subjects={state.subjects}
              uploadedRef={state.lastTimetableUpload}
              compact={activeTab === 'overview'}
              onOpenAddModal={(tab = 'ai') =>
                setTtModal({ open: true, tab, editing: null })
              }
              onEditSlot={(slot) =>
                setTtModal({ open: true, tab: 'manual', editing: slot })
              }
              onDeleteSlot={handleDeleteSlot}
            />
          )}

          {(activeTab === 'overview' || activeTab === 'calendar') && (
            <DueDateCalendar
              assignments={state.assignments}
              exams={state.exams}
              activities={state.activities}
              internships={state.internships}
              subjects={state.subjects}
              now={now}
              onAddActivityOnDate={(iso) =>
                setActivityModal({ open: true, defaultDate: iso })
              }
              onToggleActivityComplete={handleToggleActivity}
              onDeleteActivity={handleDeleteActivity}
            />
          )}

          {(activeTab === 'overview' || activeTab === 'internships') && (
            <InternshipsTracker
              internships={state.internships}
              onAddInternship={(stage) =>
                setInternshipModal({ open: true, editing: null, defaultStage: stage })
              }
              onEditInternship={(item) =>
                setInternshipModal({ open: true, editing: item })
              }
              onUpdateStage={handleUpdateInternshipStage}
              onDeleteInternship={handleDeleteInternship}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      {ttModal.open && (
        <TimetableModal
          initialTab={ttModal.tab}
          editingSlot={ttModal.editing}
          subjects={state.subjects}
          onClose={() => setTtModal({ open: false, tab: 'ai', editing: null })}
          onSaveSingleSlot={handleSaveSingleSlot}
          onDeleteSlot={handleDeleteSlot}
          onImportBatch={handleImportTimetableBatch}
        />
      )}

      {subjectModal.open && (
        <SubjectModal
          editing={subjectModal.editing}
          onClose={() => setSubjectModal({ open: false, editing: null })}
          onSave={handleSaveSubject}
          onDelete={handleDeleteSubject}
        />
      )}

      {assignmentModal.open && (
        <AssignmentModal
          editing={assignmentModal.editing}
          subjects={state.subjects}
          onClose={() => setAssignmentModal({ open: false, editing: null })}
          onSave={handleSaveAssignment}
        />
      )}

      {examModal.open && (
        <ExamModal
          editing={examModal.editing}
          subjects={state.subjects}
          onClose={() => setExamModal({ open: false, editing: null })}
          onSave={handleSaveExam}
        />
      )}

      {activityModal.open && (
        <ActivityModal
          defaultDate={activityModal.defaultDate}
          onClose={() => setActivityModal({ open: false })}
          onSave={handleAddActivity}
        />
      )}

      {internshipModal.open && (
        <InternshipModal
          editing={internshipModal.editing}
          defaultStage={internshipModal.defaultStage}
          onClose={() => setInternshipModal({ open: false, editing: null })}
          onSave={handleSaveInternship}
        />
      )}

      {weightsModal.open && (
        <WeightsManagerModal
          initialSubjectId={weightsModal.subjectId}
          subjects={state.subjects}
          assignments={state.assignments}
          exams={state.exams}
          onUpdateAssignment={handleUpdateAssignment}
          onUpdateExam={handleUpdateExam}
          onClose={() => setWeightsModal({ open: false })}
        />
      )}

      {settingsOpen && (
        <BackupSettingsModal
          state={state}
          onUpdateHeader={(semesterTitle, studentName) =>
            setState((prev) => ({ ...prev, semesterTitle, studentName }))
          }
          onImportState={(newState) => setState(newState)}
          onResetSample={() => setState(buildInitialAcademicState())}
          onClearAll={() =>
            setState({
              semesterTitle: 'My Academic Semester',
              studentName: 'My Study Desk',
              subjects: [],
              timetable: [],
              assignments: [],
              exams: [],
              activities: [],
              internships: [],
              lastTimetableUpload: null,
            })
          }
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
