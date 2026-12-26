import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileDown,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Timestamp } from 'firebase/firestore';
import type {
  AcademicState,
  ActivityItem,
  AssignmentItem,
  ExamItem,
  GpaScale,
  InternshipApplication,
  InternshipStage,
  NavTab,
  SemesterTerm,
  Subject,
  TimetableSlot,
} from './types';
import {
  buildDemoInternships,
  buildDemoSemesterTerm,
  buildEmptySemesterTerm,
  buildInitialAcademicState,
  stripLegacySeedPlaceholders,
} from './data/seedData';
import {
  buildNotion2627S1Internships,
  buildNotion2627S1SemesterTerm,
} from './data/notion2627s1Data';
import {
  computeCumulativeGpa,
  computeSubjectGradeSummary,
  computeTermGpaMetrics,
  computeTimeRemaining,
  createId,
  normalizeAcademicState,
  pluralize,
  syncActiveSemesterMirrors,
  toISODateOffset,
} from './utils/academicMath';
import { downloadSemesterIcs } from './utils/exportIcs';
import { exportWholePageToPdf } from './utils/exportPdf';
import { useIsMobile } from './utils/useIsMobile';
import {
  auth,
  ensureLocalhostNotLoopbackIp,
  getStandaloneBrowserUrl,
  isEmbeddedPreviewIframe,
  readUserWorkspaceOnce,
  signInWithGooglePopup,
  signOutGoogleAccount,
  subscribeAuthAndWorkspace,
  writeUserWorkspace,
} from './firebase';
import {
  SidebarShell,
  type AccountSummary,
  type SidebarNavItem,
  type SyncStatus,
} from './components/SidebarShell';
import {
  MobileBottomNav,
  MobileOverviewDigest,
  MobileQuickActionsSheet,
} from './components/MobileNavAndSheet';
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
  WeightsManagerModal,
} from './components/Modals';

const LEGACY_STORAGE_KEY = 'studydesk_academic_state_v1';
const THEME_KEY = 'studydesk_theme';
const SIDEBAR_COLLAPSED_KEY = 'studydesk_sidebar_collapsed';

const COLOR_CYCLE: Subject['colorTag'][] = [
  'sage',
  'amber',
  'slate',
  'terracotta',
  'teal',
  'ochre',
];

function hasNonEmptyWorkspaceContent(candidate: AcademicState): boolean {
  if (candidate.internships.length > 0) return true;
  return candidate.semesters.some(
    (sem) =>
      sem.subjects.length > 0 ||
      sem.timetable.length > 0 ||
      sem.assignments.length > 0 ||
      sem.exams.length > 0 ||
      sem.activities.length > 0,
  );
}

function readLegacyLocalSnapshotForMigration(): AcademicState | null {
  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const fallback = buildInitialAcademicState();
    const normalized = stripLegacySeedPlaceholders(
      normalizeAcademicState(parsed, fallback),
    );
    return hasNonEmptyWorkspaceContent(normalized) ? normalized : null;
  } catch {
    return null;
  }
}

export function App() {
  const isMobile = useIsMobile();
  const [state, setState] = useState<AcademicState>(() => buildInitialAcademicState());
  const stateRef = useRef<AcademicState>(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const [account, setAccount] = useState<AccountSummary | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('loading');
  const [authBanner, setAuthBanner] = useState<{
    message: string;
    showExternalLink: boolean;
  } | null>(null);
  const workspaceCreatedAtRef = useRef<Timestamp | null>(null);
  const pendingSaveUpdaterRef = useRef<
    ((baseState: AcademicState) => AcademicState) | null
  >(null);
  const legacyMigrationRef = useRef<AcademicState | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileQuickSheetOpen, setMobileQuickSheetOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    } catch {
      // ignore preference read error
    }
    return false;
  });
  const effectiveSidebarCollapsed = isMobile ? !mobileDrawerOpen : sidebarCollapsed;
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const pageContainerRef = useRef<HTMLElement | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return window.localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [now, setNow] = useState(() => new Date());

  // Quick inline new-semester prompt banner state
  const [newSemPromptOpen, setNewSemPromptOpen] = useState(false);
  const [newSemNameDraft, setNewSemNameDraft] = useState('');

  // Modal states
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
    editing: ActivityItem | null;
    defaultDate?: string;
  }>({ open: false, editing: null });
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

  // Normalize 127.0.0.1 -> localhost and subscribe to Google Auth + real-time synced workspace
  useEffect(() => {
    if (ensureLocalhostNotLoopbackIp()) {
      return;
    }

    legacyMigrationRef.current = readLegacyLocalSnapshotForMigration();

    const unsubscribe = subscribeAuthAndWorkspace({
      onAuthResolved: (user) => {
        if (!user) {
          setAccount(null);
          setSyncStatus('signed_out');
          workspaceCreatedAtRef.current = null;
          setState(buildInitialAcademicState());
          return;
        }
        setAccount({
          displayName: user.displayName,
          email: user.email,
          photoURL: user.photoURL,
        });
        setAuthBanner(null);
      },
      onWorkspaceSnapshot: (docData, exists, createdAt) => {
        const currentUser = auth.currentUser;
        if (!currentUser) return;

        if (exists && docData) {
          workspaceCreatedAtRef.current = createdAt;
          const normalized = normalizeAcademicState(
            docData,
            buildInitialAcademicState(),
          );
          setState(normalized);
          setSyncStatus('synced');
          return;
        }

        // First sign-in for this Google Account with no existing workspace doc yet
        workspaceCreatedAtRef.current = null;
        if (pendingSaveUpdaterRef.current) {
          return;
        }

        if (legacyMigrationRef.current) {
          const migrated = legacyMigrationRef.current;
          legacyMigrationRef.current = null;
          setState(migrated);
          setSyncStatus('saving');
          writeUserWorkspace(currentUser.uid, migrated, null)
            .then(() => {
              try {
                window.localStorage.removeItem(LEGACY_STORAGE_KEY);
              } catch {
                // ignore
              }
              setSyncStatus('synced');
            })
            .catch((err) => {
              setSyncStatus('error');
              setAuthBanner({
                message:
                  err instanceof Error
                    ? err.message
                    : 'Could not save initial workspace.',
                showExternalLink: false,
              });
            });
          return;
        }

        const freshInitial = buildInitialAcademicState();
        const firstName = currentUser.displayName?.trim().split(/\s+/)[0];
        const personalizedState: AcademicState = firstName
          ? { ...freshInitial, studentName: `${firstName}'s StudyDesk` }
          : freshInitial;
        setState(personalizedState);
        setSyncStatus('synced');
      },
      onSyncError: (errInfo) => {
        setSyncStatus('error');
        setAuthBanner({
          message: `Sync permission or connection issue (${errInfo.operationType} on ${errInfo.path}): ${errInfo.error}`,
          showExternalLink: false,
        });
      },
    });

    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore preference write error
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(sidebarCollapsed));
    } catch {
      // ignore preference write error
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleSignInGoogle = async () => {
    const outcome = await signInWithGooglePopup();
    if (!outcome.user && outcome.message) {
      setAuthBanner({
        message: outcome.message,
        showExternalLink: outcome.needsExternalBrowserLink,
      });
    } else if (outcome.user) {
      setAuthBanner(null);
    }
  };

  const handleSignOutGoogle = async () => {
    await signOutGoogleAccount();
    setAuthBanner(null);
  };

  // Deferred Sign-In on Save: prompts Google Sign-In when unauthenticated, then writes to user's synced workspace
  const commitWorkspaceChange = async (
    computeNext: (prev: AcademicState) => AcademicState,
  ) => {
    let currentUser = auth.currentUser;

    if (!currentUser) {
      pendingSaveUpdaterRef.current = computeNext;
      const outcome = await signInWithGooglePopup();
      if (!outcome.user) {
        pendingSaveUpdaterRef.current = null;
        setAuthBanner({
          message:
            outcome.message ||
            'Sign in with Google to save and sync your changes across devices.',
          showExternalLink: outcome.needsExternalBrowserLink,
        });
        return;
      }
      currentUser = outcome.user;

      try {
        setSyncStatus('saving');
        const existing = await readUserWorkspaceOnce(currentUser.uid);
        const baseState =
          existing.exists && existing.data
            ? normalizeAcademicState(existing.data, buildInitialAcademicState())
            : legacyMigrationRef.current || stateRef.current;
        const nextState = computeNext(baseState);
        pendingSaveUpdaterRef.current = null;
        legacyMigrationRef.current = null;
        setState(nextState);
        const existingCreated =
          existing.data?.createdAt && 'toMillis' in existing.data.createdAt
            ? (existing.data.createdAt as Timestamp)
            : null;
        await writeUserWorkspace(currentUser.uid, nextState, existingCreated);
        setSyncStatus('synced');
        setAuthBanner(null);
      } catch (err) {
        pendingSaveUpdaterRef.current = null;
        setSyncStatus('error');
        setAuthBanner({
          message: err instanceof Error ? err.message : 'Could not save changes.',
          showExternalLink: false,
        });
      }
      return;
    }

    const nextState = computeNext(stateRef.current);
    setState(nextState);
    setSyncStatus('saving');
    try {
      await writeUserWorkspace(
        currentUser.uid,
        nextState,
        workspaceCreatedAtRef.current,
      );
      setSyncStatus('synced');
      setAuthBanner(null);
    } catch (err) {
      setSyncStatus('error');
      setAuthBanner({
        message: err instanceof Error ? err.message : 'Could not save changes.',
        showExternalLink: false,
      });
    }
  };

  const activeSemester = useMemo<SemesterTerm>(() => {
    return (
      state.semesters.find((s) => s.id === state.activeSemesterId) || state.semesters[0]
    );
  }, [state.semesters, state.activeSemesterId]);

  const updateActiveSemester = (
    updater: (term: SemesterTerm) => SemesterTerm,
  ) => {
    void commitWorkspaceChange((prev) => {
      const updatedSemesters = prev.semesters.map((sem) =>
        sem.id === prev.activeSemesterId ? updater(sem) : sem,
      );
      return syncActiveSemesterMirrors({
        ...prev,
        semesters: updatedSemesters,
      });
    });
  };

  // Metrics for summary callouts (Credit-Weighted Avg %, Term GPA, and Cumulative GPA)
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
    const exact100Count = subSummaries.filter((s) => s.weightStatus === 'exact').length;

    const termMetrics = computeTermGpaMetrics(
      state.subjects,
      state.assignments,
      state.exams,
      state.gpaScale,
    );
    const cumulativeMetrics = computeCumulativeGpa(state.semesters, state.gpaScale);

    const activeInternships = state.internships.filter(
      (i) => i.stage !== 'Archived' && i.stage !== 'Saved',
    ).length;
    const interviewOrOffer = state.internships.filter(
      (i) => i.stage === 'Interview' || i.stage === 'Offer',
    ).length;

    const openDatedCalendarItemsCount =
      openAssignments.filter((a) => Boolean(a.pushDate)).length +
      upcomingExams.filter((e) => Boolean(e.date)).length +
      state.activities.filter((act) => !act.completed && Boolean(act.date)).length;

    return {
      openAssignmentsCount: openAssignments.length,
      dueWithin7Days,
      upcomingExamsCount: upcomingExams.length,
      nextExam,
      exact100Count,
      termMetrics,
      cumulativeMetrics,
      activeInternships,
      interviewOrOffer,
      openDatedCalendarItemsCount,
    };
  }, [state, now]);

  const isActiveSemesterEmpty =
    state.subjects.length === 0 &&
    state.timetable.length === 0 &&
    state.assignments.length === 0 &&
    state.exams.length === 0 &&
    state.activities.length === 0;

  const hasDemoItems =
    Boolean(activeSemester?.isDemo) ||
    state.subjects.some((s) => s.id.startsWith('demo-')) ||
    state.internships.some((i) => i.id.startsWith('demo-'));

  /* Multi-Semester Actions */
  const handleSwitchSemester = (semesterId: string) => {
    if (!auth.currentUser) {
      setState((prev) =>
        syncActiveSemesterMirrors({
          ...prev,
          activeSemesterId: semesterId,
        }),
      );
      return;
    }
    void commitWorkspaceChange((prev) =>
      syncActiveSemesterMirrors({
        ...prev,
        activeSemesterId: semesterId,
      }),
    );
  };

  const handleAddSemester = (title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const newTerm = buildEmptySemesterTerm(createId('sem'), trimmed);
    void commitWorkspaceChange((prev) =>
      syncActiveSemesterMirrors({
        ...prev,
        activeSemesterId: newTerm.id,
        semesters: [...prev.semesters, newTerm],
      }),
    );
  };

  const handleDeleteSemester = (semesterId: string) => {
    void commitWorkspaceChange((prev) => {
      if (prev.semesters.length <= 1) return prev;
      const remaining = prev.semesters.filter((s) => s.id !== semesterId);
      const nextActiveId =
        prev.activeSemesterId === semesterId ? remaining[0].id : prev.activeSemesterId;
      return syncActiveSemesterMirrors({
        ...prev,
        activeSemesterId: nextActiveId,
        semesters: remaining,
      });
    });
  };

  const handleToggleGpaScale = (nextScale: GpaScale) => {
    if (!auth.currentUser) {
      setState((prev) => ({ ...prev, gpaScale: nextScale }));
      return;
    }
    void commitWorkspaceChange((prev) => ({ ...prev, gpaScale: nextScale }));
  };

  /* Load 2627 S1 Student Planner Preset */
  const handleLoadNotion2627S1 = () => {
    void commitWorkspaceChange((prev) => {
      const currentTerm =
        prev.semesters.find((s) => s.id === prev.activeSemesterId) || prev.semesters[0];
      const currentIsEmpty =
        currentTerm.subjects.length === 0 &&
        currentTerm.assignments.length === 0 &&
        currentTerm.exams.length === 0 &&
        currentTerm.timetable.length === 0;

      const existing2627 = prev.semesters.find((s) => s.title === '2627 S1');
      const targetId = existing2627
        ? existing2627.id
        : currentIsEmpty
          ? currentTerm.id
          : 'sem-2627s1';
      const plannerTerm = buildNotion2627S1SemesterTerm(targetId);

      let updatedSemesters: SemesterTerm[];
      if (existing2627) {
        updatedSemesters = prev.semesters.map((s) =>
          s.id === existing2627.id ? plannerTerm : s,
        );
      } else if (currentIsEmpty) {
        updatedSemesters = prev.semesters.map((s) =>
          s.id === currentTerm.id ? plannerTerm : s,
        );
      } else {
        updatedSemesters = [...prev.semesters, plannerTerm];
      }

      const plannerInternships = buildNotion2627S1Internships();
      const plannerIds = new Set(plannerInternships.map((i) => i.id));
      const keptInternships = prev.internships.filter((i) => !plannerIds.has(i.id));

      return syncActiveSemesterMirrors({
        ...prev,
        activeSemesterId: plannerTerm.id,
        semesters: updatedSemesters,
        internships: [...keptInternships, ...plannerInternships],
      });
    });
  };

  /* Load & Clear Sample Semester (Onboarding & Portfolio Mode) */
  const handleLoadSampleSemester = () => {
    void commitWorkspaceChange((prev) => {
      const currentTerm =
        prev.semesters.find((s) => s.id === prev.activeSemesterId) || prev.semesters[0];
      const currentIsEmpty =
        currentTerm.subjects.length === 0 &&
        currentTerm.assignments.length === 0 &&
        currentTerm.exams.length === 0 &&
        currentTerm.timetable.length === 0;

      const demoTerm = buildDemoSemesterTerm(
        currentIsEmpty ? currentTerm.id : createId('sem-demo'),
        currentIsEmpty ? currentTerm.title : 'Fall 2026 (Sample)',
      );

      const updatedSemesters = currentIsEmpty
        ? prev.semesters.map((s) => (s.id === currentTerm.id ? demoTerm : s))
        : [...prev.semesters, demoTerm];

      const nonDemoInternships = prev.internships.filter(
        (i) => !i.id.startsWith('demo-'),
      );

      return syncActiveSemesterMirrors({
        ...prev,
        activeSemesterId: demoTerm.id,
        semesters: updatedSemesters,
        internships: [...nonDemoInternships, ...buildDemoInternships()],
      });
    });
  };

  const handleClearSampleData = () => {
    void commitWorkspaceChange((prev) => {
      const cleanedSemesters = prev.semesters.map((sem) => ({
        ...sem,
        isDemo: false,
        title: sem.title.replace(/\s*\(Sample\)$/i, '') || 'Fall 2026',
        subjects: sem.subjects.filter((s) => !s.id.startsWith('demo-')),
        timetable: sem.timetable.filter((t) => !t.id.startsWith('demo-')),
        assignments: sem.assignments.filter((a) => !a.id.startsWith('demo-')),
        exams: sem.exams.filter((e) => !e.id.startsWith('demo-')),
        activities: sem.activities.filter((act) => !act.id.startsWith('demo-')),
      }));
      return syncActiveSemesterMirrors({
        ...prev,
        semesters: cleanedSemesters,
        internships: prev.internships.filter((i) => !i.id.startsWith('demo-')),
      });
    });
  };

  /* State mutators scoped to active semester */
  const handleDeleteSlot = (id: string) => {
    updateActiveSemester((term) => ({
      ...term,
      timetable: term.timetable.filter((s) => s.id !== id),
    }));
  };

  const handleEditSlotSubject = (slot: TimetableSlot) => {
    const matched =
      state.subjects.find((s) => s.id === slot.subjectId) ||
      state.subjects.find(
        (s) => s.code.toLowerCase() === slot.courseCode.toLowerCase(),
      );

    if (matched) {
      setSubjectModal({ open: true, editing: matched });
      return;
    }

    setSubjectModal({
      open: true,
      editing: {
        id: slot.subjectId || createId('sub'),
        code: slot.courseCode,
        name: slot.courseTitle || slot.courseCode,
        instructor: slot.instructor || 'TBA',
        credits: 3,
        semester: state.semesterTitle,
        colorTag: COLOR_CYCLE[state.subjects.length % COLOR_CYCLE.length],
      },
    });
  };

  const handleSaveSubject = (subject: Subject, slots: TimetableSlot[]) => {
    updateActiveSemester((term) => {
      const existingSubject = term.subjects.find((s) => s.id === subject.id);
      const oldCodeLower = existingSubject?.code.toLowerCase();
      const newCodeLower = subject.code.toLowerCase();

      const updatedSubjects = existingSubject
        ? term.subjects.map((s) => (s.id === subject.id ? subject : s))
        : [...term.subjects, subject];

      const otherTimetableSlots = term.timetable.filter((t) => {
        if (t.subjectId === subject.id) return false;
        const codeLower = t.courseCode.toLowerCase();
        if (
          !t.subjectId &&
          (codeLower === newCodeLower || (oldCodeLower && codeLower === oldCodeLower))
        ) {
          return false;
        }
        return true;
      });

      return {
        ...term,
        subjects: updatedSubjects,
        timetable: [...otherTimetableSlots, ...slots],
      };
    });
  };

  const handleUpdateSubjectTarget = (subjectId: string, targetGrade: number) => {
    updateActiveSemester((term) => ({
      ...term,
      subjects: term.subjects.map((s) =>
        s.id === subjectId ? { ...s, targetGrade } : s,
      ),
    }));
  };

  const handleDeleteSubject = (id: string) => {
    updateActiveSemester((term) => {
      const target = term.subjects.find((s) => s.id === id);
      const targetCodeLower = target?.code.toLowerCase();
      return {
        ...term,
        subjects: term.subjects.filter((s) => s.id !== id),
        timetable: term.timetable.filter(
          (t) =>
            t.subjectId !== id &&
            !(
              targetCodeLower &&
              !t.subjectId &&
              t.courseCode.toLowerCase() === targetCodeLower
            ),
        ),
        assignments: term.assignments.filter((a) => a.subjectId !== id),
        exams: term.exams.filter((e) => e.subjectId !== id),
      };
    });
  };

  const handleSaveAssignment = (item: AssignmentItem, isEdit: boolean) => {
    updateActiveSemester((term) => ({
      ...term,
      assignments: isEdit
        ? term.assignments.map((a) => (a.id === item.id ? item : a))
        : [...term.assignments, item],
    }));
  };

  const handleUpdateAssignment = (id: string, patch: Partial<AssignmentItem>) => {
    updateActiveSemester((term) => ({
      ...term,
      assignments: term.assignments.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  };

  const handleDeleteAssignment = (id: string) => {
    updateActiveSemester((term) => ({
      ...term,
      assignments: term.assignments.filter((a) => a.id !== id),
    }));
  };

  const handleSaveExam = (exam: ExamItem, isEdit: boolean) => {
    updateActiveSemester((term) => ({
      ...term,
      exams: isEdit
        ? term.exams.map((e) => (e.id === exam.id ? exam : e))
        : [...term.exams, exam],
    }));
  };

  const handleUpdateExam = (id: string, patch: Partial<ExamItem>) => {
    updateActiveSemester((term) => ({
      ...term,
      exams: term.exams.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  };

  const handleDeleteExam = (id: string) => {
    updateActiveSemester((term) => ({
      ...term,
      exams: term.exams.filter((e) => e.id !== id),
    }));
  };

  const handleSaveWeightsBatch = (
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
  ) => {
    const asgMap = new Map(assignmentPatches.map((p) => [p.id, p]));
    const exMap = new Map(examPatches.map((p) => [p.id, p]));

    updateActiveSemester((term) => ({
      ...term,
      subjects: targetPatch
        ? term.subjects.map((s) =>
            s.id === targetPatch.subjectId
              ? { ...s, targetGrade: targetPatch.targetGrade }
              : s,
          )
        : term.subjects,
      assignments: term.assignments.map((a) => {
        const p = asgMap.get(a.id);
        return p ? { ...a, ...p } : a;
      }),
      exams: term.exams.map((ex) => {
        const p = exMap.get(ex.id);
        return p ? { ...ex, ...p } : ex;
      }),
    }));
  };

  const handleSaveActivity = (item: ActivityItem, isEdit: boolean) => {
    updateActiveSemester((term) => ({
      ...term,
      activities: isEdit
        ? term.activities.map((a) => (a.id === item.id ? item : a))
        : [...term.activities, item],
    }));
  };

  const handleToggleActivity = (id: string) => {
    updateActiveSemester((term) => ({
      ...term,
      activities: term.activities.map((a) =>
        a.id === id ? { ...a, completed: !a.completed } : a,
      ),
    }));
  };

  const handleDeleteActivity = (id: string) => {
    updateActiveSemester((term) => ({
      ...term,
      activities: term.activities.filter((a) => a.id !== id),
    }));
  };

  const handleSaveInternship = (item: InternshipApplication, isEdit: boolean) => {
    void commitWorkspaceChange((prev) => ({
      ...prev,
      internships: isEdit
        ? prev.internships.map((i) => (i.id === item.id ? item : i))
        : [...prev.internships, item],
    }));
  };

  const handleUpdateInternshipStage = (id: string, stage: InternshipStage) => {
    void commitWorkspaceChange((prev) => ({
      ...prev,
      internships: prev.internships.map((i) => (i.id === id ? { ...i, stage } : i)),
    }));
  };

  const handleDeleteInternship = (id: string) => {
    void commitWorkspaceChange((prev) => ({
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

  const handleExportIcs = () => {
    downloadSemesterIcs({
      semesterTitle: state.semesterTitle,
      subjects: state.subjects,
      timetable: state.timetable,
      assignments: state.assignments,
      exams: state.exams,
      activities: state.activities,
    });
  };

  const navItems: SidebarNavItem[] = [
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
      count: overviewStats.openDatedCalendarItemsCount,
    },
    {
      id: 'internships',
      label: 'Internships & Jobs',
      icon: Briefcase,
      count: state.internships.length,
    },
  ];

  const activeNavMeta = navItems.find((n) => n.id === activeTab) || navItems[0];

  const handleExportPdf = async () => {
    if (!pageContainerRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await exportWholePageToPdf(pageContainerRef.current, {
        title: state.studentName,
        subtitle: state.semesterTitle,
        viewLabel: activeNavMeta.label,
        fileName: `StudyDesk-${activeNavMeta.id}-${toISODateOffset(0)}.pdf`,
      });
    } catch (err) {
      console.error('PDF export failed:', err);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const editingSubjectSlots = useMemo(() => {
    const editing = subjectModal.editing;
    if (!editing) return [];
    return state.timetable.filter(
      (slot) =>
        slot.subjectId === editing.id ||
        slot.courseCode.toLowerCase() === editing.code.toLowerCase(),
    );
  }, [subjectModal.editing, state.timetable]);

  const syncStatusLabel =
    syncStatus === 'saving'
      ? 'Saving changes...'
      : syncStatus === 'synced'
        ? 'Synced across devices'
        : syncStatus === 'error'
          ? 'Sync error'
          : 'Not signed in';

  const standaloneUrl = getStandaloneBrowserUrl();
  const inEmbeddedPreview = isEmbeddedPreviewIframe();

  return (
    <div
      className={`app-shell ${effectiveSidebarCollapsed ? 'sidebar-collapsed' : ''}`}
      data-sidebar-collapsed={effectiveSidebarCollapsed ? 'true' : 'false'}
    >
      <SidebarShell
        studentName={state.studentName}
        semesters={state.semesters}
        activeSemesterId={state.activeSemesterId}
        navItems={navItems}
        activeTab={activeTab}
        collapsed={effectiveSidebarCollapsed}
        theme={theme}
        isExportingPdf={isExportingPdf}
        account={account}
        syncStatus={syncStatus}
        onSignInGoogle={() => void handleSignInGoogle()}
        onSignOutGoogle={() => void handleSignOutGoogle()}
        onToggleCollapsed={() => {
          if (isMobile) {
            setMobileDrawerOpen((o) => !o);
          } else {
            setSidebarCollapsed((c) => !c);
          }
        }}
        onSetCollapsed={(nextCollapsed) => {
          if (isMobile) {
            setMobileDrawerOpen(!nextCollapsed);
          } else {
            setSidebarCollapsed(nextCollapsed);
          }
        }}
        onSelectTab={setActiveTab}
        onSwitchSemester={handleSwitchSemester}
        onPromptNewSemester={() => setNewSemPromptOpen(true)}
        onAddSubject={() => setSubjectModal({ open: true, editing: null })}
        onAddAssignment={() => setAssignmentModal({ open: true, editing: null })}
        onAddExam={() => setExamModal({ open: true, editing: null })}
        onAddActivity={() => setActivityModal({ open: true, editing: null })}
        onOpenWeightsManager={() => setWeightsModal({ open: true })}
        onExportIcs={handleExportIcs}
        onExportPdf={handleExportPdf}
        onQuickExportJson={handleQuickExportJSON}
        onOpenSettings={() => setSettingsOpen(true)}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
      />

      {/* Main Content Area */}
      <div className="main-pane">
        <header className="topbar" data-pdf-hide="true">
          {isMobile ? (
            <div className="mobile-topbar-row">
              <div className="mobile-topbar-left">
                <button
                  type="button"
                  id="btn-mobile-drawer"
                  className="mobile-drawer-trigger"
                  aria-label="Open navigation menu"
                  onClick={() => setMobileDrawerOpen(true)}
                >
                  <Menu size={17} />
                </button>
                <select
                  id="mobile-semester-select"
                  aria-label="Switch active semester"
                  className="mobile-term-select"
                  value={state.activeSemesterId}
                  onChange={(e) => handleSwitchSemester(e.target.value)}
                >
                  {state.semesters.map((sem) => (
                    <option key={sem.id} value={sem.id}>
                      {sem.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mobile-topbar-right">
                {account ? (
                  <button
                    type="button"
                    id="topbar-sync-status"
                    className={`sync-pill ${
                      syncStatus === 'saving'
                        ? 'saving'
                        : syncStatus === 'synced'
                          ? 'synced'
                          : ''
                    }`}
                    style={{ cursor: 'pointer' }}
                    title={account.email || 'Account sync settings'}
                    onClick={() => setSettingsOpen(true)}
                  >
                    {syncStatus === 'saving' ? (
                      <RefreshCw size={11} />
                    ) : (
                      <CheckCircle2 size={11} />
                    )}
                    <span>{syncStatus === 'saving' ? 'Saving' : 'Synced'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm"
                    id="btn-google-signin"
                    onClick={() => void handleSignInGoogle()}
                  >
                    <LogIn size={13} /> Sign in
                  </button>
                )}

                <button
                  type="button"
                  id="btn-mobile-quick-add"
                  className="btn btn-sm btn-primary"
                  onClick={() => setMobileQuickSheetOpen(true)}
                >
                  <Plus size={14} /> Add
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="topbar-left">
                <div className="breadcrumb">
                  <span>{state.studentName}</span>
                  <span>/</span>
                  <span>{state.semesterTitle}</span>
                  <span>/</span>
                  <strong>{activeNavMeta.label}</strong>
                </div>
              </div>

              <div className="quick-actions-bar">
                {account ? (
                  <>
                    <span
                      id="topbar-sync-status"
                      className={`sync-pill ${
                        syncStatus === 'saving'
                          ? 'saving'
                          : syncStatus === 'synced'
                            ? 'synced'
                            : ''
                      }`}
                      title={account.email || 'Signed in with Google'}
                    >
                      {syncStatus === 'saving' ? (
                        <RefreshCw size={11} />
                      ) : (
                        <CheckCircle2 size={11} />
                      )}
                      <span>
                        {syncStatus === 'saving' ? 'Saving...' : 'Synced'}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      id="btn-google-signout"
                      onClick={() => void handleSignOutGoogle()}
                    >
                      <LogOut size={13} /> Sign Out
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    id="btn-google-signin"
                    onClick={() => void handleSignInGoogle()}
                  >
                    <LogIn size={13} /> Sign in with Google
                  </button>
                )}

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
                  id="qa-add-exam"
                  onClick={() => setExamModal({ open: true, editing: null })}
                >
                  <Plus size={13} /> Add Test / Exam
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  id="qa-add-activity"
                  onClick={() => setActivityModal({ open: true, editing: null })}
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
                <button
                  type="button"
                  className="btn btn-sm"
                  id="qa-export-ics"
                  onClick={handleExportIcs}
                >
                  <CalendarPlus size={13} /> Export .ics
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  id="qa-export-pdf"
                  disabled={isExportingPdf}
                  onClick={handleExportPdf}
                >
                  {isExportingPdf ? <Loader2 size={13} /> : <FileDown size={13} />}
                  {isExportingPdf ? 'Exporting PDF...' : 'Export PDF'}
                </button>
              </div>
            </>
          )}
        </header>

        <main ref={pageContainerRef} className="page-container">
          {/* Sign-In / Popup / Sync Status Alert Banner */}
          {(authBanner || (!account && inEmbeddedPreview)) && (
            <div
              role="alert"
              className="onboarding-banner"
              id="auth-sync-alert"
              data-pdf-hide="true"
            >
              <div style={{ fontSize: 12.5 }}>
                <strong>Account Sign-In:</strong>{' '}
                {authBanner?.message ||
                  'Embedded preview windows block Google Sign-In popups. Open StudyDesk in a full browser tab to sign in and sync across devices.'}
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  alignItems: 'center',
                  flexWrap: 'wrap',
                }}
              >
                {(authBanner?.showExternalLink || inEmbeddedPreview) &&
                  standaloneUrl && (
                    <a
                      id="link-open-in-browser-signin"
                      className="btn btn-sm btn-primary"
                      href={standaloneUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink size={13} /> Open in Browser to Sign In
                    </a>
                  )}
                {authBanner && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setAuthBanner(null)}
                  >
                    Dismiss
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Quick Inline New Semester Creator */}
          {newSemPromptOpen && (
            <div className="onboarding-banner" data-pdf-hide="true">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                  flex: 1,
                }}
              >
                <strong>Create New Semester:</strong>
                <input
                  id="inline-new-semester-input"
                  className="input-control"
                  placeholder="e.g. Spring 2027"
                  value={newSemNameDraft}
                  onChange={(e) => setNewSemNameDraft(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setNewSemPromptOpen(false);
                    setNewSemNameDraft('');
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  id="btn-confirm-inline-new-semester"
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    if (newSemNameDraft.trim()) {
                      handleAddSemester(newSemNameDraft.trim());
                      setNewSemNameDraft('');
                      setNewSemPromptOpen(false);
                    }
                  }}
                >
                  Create & Switch
                </button>
              </div>
            </div>
          )}

          {/* Onboarding / Portfolio Demo & 2627 S1 Preset Banner */}
          {isActiveSemesterEmpty ? (
            <div
              className="onboarding-banner"
              id="empty-onboarding-banner"
              data-pdf-hide="true"
            >
              <div>
                <strong>{state.semesterTitle} is ready for your courses.</strong>
                <div
                  style={{
                    fontSize: 12.5,
                    color: 'var(--text-secondary)',
                    marginTop: 2,
                  }}
                >
                  {account
                    ? 'Add your subjects and deadlines, load your 2627 S1 Student Planner, or load a sample semester — every update syncs automatically to your Google Account.'
                    : 'Sign in with Google so your workspace stays synced across your phone, MacBook, and Windows Desktop, or load your 2627 S1 planner or sample semester to get started.'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  id="btn-load-2627s1"
                  className="btn btn-sm btn-primary"
                  onClick={handleLoadNotion2627S1}
                >
                  <Sparkles size={13} /> Load 2627 S1 Planner
                </button>
                <button
                  type="button"
                  id="btn-load-sample-semester"
                  className="btn btn-sm"
                  onClick={handleLoadSampleSemester}
                >
                  <Sparkles size={13} /> Load Sample Semester
                </button>
                {!isMobile && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setSubjectModal({ open: true, editing: null })}
                  >
                    <Plus size={13} /> Add First Subject
                  </button>
                )}
              </div>
            </div>
          ) : (
            hasDemoItems && (
              <div
                className="onboarding-banner"
                id="demo-active-banner"
                data-pdf-hide="true"
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Sparkles size={15} />
                  <span>
                    Viewing <strong>Sample Semester</strong> data — feel free to edit
                    scores, test What-If targets, or clear sample data anytime.
                  </span>
                </div>
                <button
                  type="button"
                  id="btn-clear-sample-data"
                  className="btn btn-sm btn-danger"
                  onClick={handleClearSampleData}
                >
                  <Trash2 size={13} /> Clear Sample Data
                </button>
              </div>
            )
          )}

          <div className="page-header">
            <div style={{ flex: 1, minWidth: 0 }}>
              <h1 className="page-title">
                {activeTab === 'overview' ? state.semesterTitle : activeNavMeta.label}
              </h1>
              {!isMobile && (
                <p className="page-description">
                  {activeTab === 'overview'
                    ? 'Manage your subjects, weekly class timetable, course weights, assignment due dates, exam schedule, and internship pipeline across all your devices.'
                    : `Focused workspace view for ${activeNavMeta.label.toLowerCase()} in ${state.semesterTitle}.`}
                </p>
              )}
            </div>

            {/* Multi-Semester Switcher & GPA Scale Controls on Page Header */}
            <div
              data-pdf-hide="true"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              {!isMobile && (
                <>
                  <select
                    id="header-semester-select"
                    aria-label="Switch active semester"
                    className="select-control"
                    value={state.activeSemesterId}
                    onChange={(e) => handleSwitchSemester(e.target.value)}
                  >
                    {state.semesters.map((sem) => (
                      <option key={sem.id} value={sem.id}>
                        Term: {sem.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    id="btn-header-new-semester"
                    className="btn btn-sm"
                    onClick={() => setNewSemPromptOpen(true)}
                  >
                    <Plus size={12} /> New Term
                  </button>
                </>
              )}

              {(!isMobile || activeTab === 'overview' || activeTab === 'subjects') && (
                <div
                  className="segmented-tabs"
                  role="radiogroup"
                  aria-label="GPA Scale"
                >
                  <button
                    type="button"
                    id="gpa-scale-4-0"
                    className={`segmented-tab ${state.gpaScale === '4.0' ? 'active' : ''}`}
                    onClick={() => handleToggleGpaScale('4.0')}
                  >
                    4.0 GPA
                  </button>
                  <button
                    type="button"
                    id="gpa-scale-4-3"
                    className={`segmented-tab ${state.gpaScale === '4.3' ? 'active' : ''}`}
                    onClick={() => handleToggleGpaScale('4.3')}
                  >
                    4.3 GPA
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Mobile 2-Pill Section Switchers for Work (Assignments/Exams) & Schedule (Timetable/Calendar) */}
          {isMobile && (activeTab === 'assignments' || activeTab === 'exams') && (
            <div className="mobile-subtab-switcher" role="tablist" data-pdf-hide="true">
              <button
                type="button"
                id="msub-assignments"
                className={`mobile-subtab-btn ${activeTab === 'assignments' ? 'active' : ''}`}
                onClick={() => setActiveTab('assignments')}
              >
                <ClipboardList size={14} />
                <span>Assignments ({state.assignments.length})</span>
              </button>
              <button
                type="button"
                id="msub-exams"
                className={`mobile-subtab-btn ${activeTab === 'exams' ? 'active' : ''}`}
                onClick={() => setActiveTab('exams')}
              >
                <GraduationCap size={14} />
                <span>Tests & Exams ({state.exams.length})</span>
              </button>
            </div>
          )}

          {isMobile && (activeTab === 'timetable' || activeTab === 'calendar') && (
            <div className="mobile-subtab-switcher" role="tablist" data-pdf-hide="true">
              <button
                type="button"
                id="msub-timetable"
                className={`mobile-subtab-btn ${activeTab === 'timetable' ? 'active' : ''}`}
                onClick={() => setActiveTab('timetable')}
              >
                <CalendarClock size={14} />
                <span>Class Timetable</span>
              </button>
              <button
                type="button"
                id="msub-calendar"
                className={`mobile-subtab-btn ${activeTab === 'calendar' ? 'active' : ''}`}
                onClick={() => setActiveTab('calendar')}
              >
                <CalendarDays size={14} />
                <span>Due Calendar</span>
              </button>
            </div>
          )}

          {/* Mobile Overview Digest vs Desktop Full All-in-One Overview */}
          {isMobile && activeTab === 'overview' ? (
            <MobileOverviewDigest
              subjects={state.subjects}
              timetable={state.timetable}
              assignments={state.assignments}
              exams={state.exams}
              internships={state.internships}
              gpaScale={state.gpaScale}
              creditWeightedAvgPercent={
                overviewStats.termMetrics.creditWeightedAvgPercent
              }
              totalCredits={overviewStats.termMetrics.totalCredits}
              termGpa={overviewStats.termMetrics.termGpa}
              termLetter={overviewStats.termMetrics.termLetter}
              cumulativeGpa={overviewStats.cumulativeMetrics.cumulativeGpa}
              semestersCount={state.semesters.length}
              openAssignmentsCount={overviewStats.openAssignmentsCount}
              dueWithin7Days={overviewStats.dueWithin7Days}
              upcomingExamsCount={overviewStats.upcomingExamsCount}
              now={now}
              onSelectTab={setActiveTab}
              onOpenWeights={(subId) =>
                setWeightsModal({ open: true, subjectId: subId })
              }
              onAddSubject={() => setSubjectModal({ open: true, editing: null })}
            />
          ) : (
            <>
              {/* Desktop Overview Metric Callouts */}
              {activeTab === 'overview' && (
                <div className="metrics-strip">
                  <div className="metric-tile">
                    <div className="metric-label">
                      <span>Open Assignments</span>
                      <ClipboardList size={14} />
                    </div>
                    <div className="metric-value">
                      {overviewStats.openAssignmentsCount}
                    </div>
                    <div className="metric-sub">
                      {overviewStats.dueWithin7Days} due within the next 7 days
                    </div>
                  </div>

                  <div className="metric-tile" id="kpi-weighted-avg">
                    <div className="metric-label">
                      <span>Credit-Weighted Avg</span>
                      <BookOpen size={14} />
                    </div>
                    <div className="metric-value">
                      {overviewStats.termMetrics.creditWeightedAvgPercent !== null
                        ? `${overviewStats.termMetrics.creditWeightedAvgPercent.toFixed(1)}%`
                        : '—'}
                    </div>
                    <div className="metric-sub">
                      {overviewStats.exact100Count}/{state.subjects.length} subjects
                      at 100% weight ·{' '}
                      {pluralize(overviewStats.termMetrics.totalCredits, 'credit')}
                    </div>
                  </div>

                  <div className="metric-tile" id="kpi-term-cgpa">
                    <div className="metric-label">
                      <span>Term GPA & cGPA ({state.gpaScale})</span>
                      <Award size={14} />
                    </div>
                    <div className="metric-value">
                      {overviewStats.termMetrics.termGpa !== null
                        ? `${overviewStats.termMetrics.termGpa.toFixed(2)} (${overviewStats.termMetrics.termLetter})`
                        : '—'}
                    </div>
                    <div className="metric-sub">
                      cGPA:{' '}
                      <strong>
                        {overviewStats.cumulativeMetrics.cumulativeGpa !== null
                          ? overviewStats.cumulativeMetrics.cumulativeGpa.toFixed(2)
                          : '—'}
                      </strong>{' '}
                      across {pluralize(state.semesters.length, 'term')}
                    </div>
                  </div>

                  <div className="metric-tile">
                    <div className="metric-label">
                      <span>Upcoming Tests & Exams</span>
                      <GraduationCap size={14} />
                    </div>
                    <div className="metric-value">
                      {overviewStats.upcomingExamsCount}
                    </div>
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
                      {overviewStats.activeInternships} active ·{' '}
                      {overviewStats.interviewOrOffer} in interview/offer
                    </div>
                  </div>
                </div>
              )}

              {/* Render sections according to active tab */}
              {(activeTab === 'overview' || activeTab === 'subjects') && (
                <SubjectsGallery
                  subjects={state.subjects}
                  timetable={state.timetable}
                  assignments={state.assignments}
                  exams={state.exams}
                  gpaScale={state.gpaScale}
                  onAddSubject={() => setSubjectModal({ open: true, editing: null })}
                  onEditSubject={(sub) =>
                    setSubjectModal({ open: true, editing: sub })
                  }
                  onUpdateSubjectTarget={handleUpdateSubjectTarget}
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
                  onAddAssignment={() =>
                    setAssignmentModal({ open: true, editing: null })
                  }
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
                  compact={activeTab === 'overview'}
                  onEditSlotSubject={handleEditSlotSubject}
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
                    setActivityModal({ open: true, editing: null, defaultDate: iso })
                  }
                  onEditActivity={(act) =>
                    setActivityModal({ open: true, editing: act })
                  }
                  onToggleActivityComplete={handleToggleActivity}
                  onDeleteActivity={handleDeleteActivity}
                  onExportIcs={handleExportIcs}
                />
              )}

              {(activeTab === 'overview' || activeTab === 'internships') && (
                <InternshipsTracker
                  internships={state.internships}
                  onAddInternship={(stage) =>
                    setInternshipModal({
                      open: true,
                      editing: null,
                      defaultStage: stage,
                    })
                  }
                  onEditInternship={(item) =>
                    setInternshipModal({ open: true, editing: item })
                  }
                  onUpdateStage={handleUpdateInternshipStage}
                  onDeleteInternship={handleDeleteInternship}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar & Quick Actions Sheet */}
      {isMobile && (
        <>
          <MobileBottomNav
            activeTab={activeTab}
            openTasksCount={overviewStats.openAssignmentsCount}
            upcomingExamsCount={overviewStats.upcomingExamsCount}
            onSelectTab={setActiveTab}
          />
          <MobileQuickActionsSheet
            open={mobileQuickSheetOpen}
            isExportingPdf={isExportingPdf}
            onClose={() => setMobileQuickSheetOpen(false)}
            onAddSubject={() => setSubjectModal({ open: true, editing: null })}
            onAddAssignment={() =>
              setAssignmentModal({ open: true, editing: null })
            }
            onAddExam={() => setExamModal({ open: true, editing: null })}
            onAddActivity={() => setActivityModal({ open: true, editing: null })}
            onAddInternship={() =>
              setInternshipModal({ open: true, editing: null, defaultStage: 'Saved' })
            }
            onOpenWeights={() => setWeightsModal({ open: true })}
            onExportIcs={handleExportIcs}
            onExportPdf={handleExportPdf}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        </>
      )}

      {/* Modals */}
      {subjectModal.open && (
        <SubjectModal
          editing={subjectModal.editing}
          initialSlots={editingSubjectSlots}
          allTimetableSlots={state.timetable}
          activeSemesterTitle={state.semesterTitle}
          onClose={() => setSubjectModal({ open: false, editing: null })}
          onSave={handleSaveSubject}
          onDelete={handleDeleteSubject}
        />
      )}

      {assignmentModal.open && (
        <AssignmentModal
          editing={assignmentModal.editing}
          subjects={state.subjects}
          existingAssignments={state.assignments}
          existingExams={state.exams}
          onClose={() => setAssignmentModal({ open: false, editing: null })}
          onSave={handleSaveAssignment}
        />
      )}

      {examModal.open && (
        <ExamModal
          editing={examModal.editing}
          subjects={state.subjects}
          existingAssignments={state.assignments}
          existingExams={state.exams}
          onClose={() => setExamModal({ open: false, editing: null })}
          onSave={handleSaveExam}
        />
      )}

      {activityModal.open && (
        <ActivityModal
          editing={activityModal.editing}
          defaultDate={activityModal.defaultDate}
          onClose={() => setActivityModal({ open: false, editing: null })}
          onSave={handleSaveActivity}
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
          gpaScale={state.gpaScale}
          onSaveBatch={handleSaveWeightsBatch}
          onClose={() => setWeightsModal({ open: false })}
        />
      )}

      {settingsOpen && (
        <BackupSettingsModal
          state={state}
          accountEmail={account?.email}
          isSignedIn={Boolean(account)}
          syncStatusLabel={syncStatusLabel}
          onSignInGoogle={() => void handleSignInGoogle()}
          onSignOutGoogle={() => void handleSignOutGoogle()}
          onUpdateWorkspaceMeta={(studentName, activeTitle, gpaScale) =>
            void commitWorkspaceChange((prev) => {
              const updatedSemesters = prev.semesters.map((s) =>
                s.id === prev.activeSemesterId ? { ...s, title: activeTitle } : s,
              );
              return syncActiveSemesterMirrors({
                ...prev,
                studentName,
                gpaScale,
                semesters: updatedSemesters,
              });
            })
          }
          onAddSemester={handleAddSemester}
          onSwitchSemester={handleSwitchSemester}
          onDeleteSemester={handleDeleteSemester}
          onLoadSampleSemester={handleLoadSampleSemester}
          onLoadNotion2627S1={handleLoadNotion2627S1}
          onImportState={(rawState) =>
            void commitWorkspaceChange((prev) =>
              normalizeAcademicState(rawState, prev),
            )
          }
          onClearAll={() =>
            void commitWorkspaceChange(() => buildInitialAcademicState())
          }
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
