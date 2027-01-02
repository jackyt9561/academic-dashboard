import type {
  ActivityCategory,
  AssignmentStatus,
  AssignmentWorkType,
  DayOfWeek,
  ExamStatus,
  ExamType,
  InternshipStage,
  Subject,
  TimetableSlot,
  UrgencyLevel,
} from '../types';

export type Language = 'en' | 'zh-HK';
export const LANGUAGE_KEY = 'studydesk_lang';

type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => infer R
    ? (...args: A) => R
    : T extends readonly (infer U)[]
      ? readonly Widen<U>[]
      : T extends object
        ? { [K in keyof T]: Widen<T[K]> }
        : T;

const en = {
  documentTitle: 'StudyDesk — Academic & Career Workspace',
  languageSwitchLabel: '繁體中文',
  languageNameEn: 'English',
  languageNameZh: '繁體中文',

  common: {
    cancel: 'Cancel',
    save: 'Save',
    close: 'Close',
    edit: 'Edit',
    delete: 'Delete',
    dismiss: 'Dismiss',
    active: 'Active',
    rename: 'Rename',
    today: 'Today',
    tba: 'TBA',
    unassigned: 'Unassigned',
    allSubjects: 'All Subjects',
    creditsShort: 'cr',
    open: 'Open',
    done: 'Done',
    markDone: 'Mark Done',
    syncing: 'Syncing...',
    checking: 'Checking...',
    unassignedOption: '— Unassigned / General —',
    ungradedPlaceholder: 'Ungraded',
    simulatePlaceholder: 'Simulate',
  },

  nav: {
    overview: 'All-in-One Overview',
    timetable: 'Class Timetable',
    subjects: 'Subjects Gallery',
    assignments: 'Assignments & Projects',
    exams: 'Tests & Exams',
    calendar: 'Due-Date Calendar',
    internships: 'Internships & Jobs',
    pageDescOverview:
      'Manage your subjects, weekly class timetable, course weights, assignment due dates, exam schedule, and internship pipeline across all your devices.',
    pageDescFocused: (label: string, semesterTitle: string) =>
      `Focused workspace view for ${label.toLowerCase()} in ${semesterTitle}.`,
  },

  mobileNav: {
    ariaLabel: 'Mobile navigation',
    home: 'Home',
    courses: 'Courses',
    work: 'Work',
    schedule: 'Schedule',
    career: 'Career',
    assignmentsTab: (count: number) => `Assignments (${count})`,
    examsTab: (count: number) => `Tests & Exams (${count})`,
    timetableTab: 'Class Timetable',
    calendarTab: 'Due Calendar',
    openMenuAria: 'Open navigation menu',
    addBtn: 'Add',
    signInBtn: 'Sign in',
    saving: 'Saving',
    synced: 'Synced',
  },

  sidebar: {
    navAria: 'Workspace navigation',
    activeSemesterAria: 'Active semester',
    renameSemesterTitle: 'Rename active semester',
    addSemesterTitle: 'Add new semester',
    workspaceViews: 'Workspace Views',
    quickActions: 'Quick Actions',
    addSubject: 'Add Subject',
    addAssignment: 'Add Assignment',
    addExam: 'Add Test / Exam',
    addActivity: 'Add Activity',
    editWeights: 'Edit Score Weights',
    googleAccountFallback: 'Google Account',
    signedInFallback: 'Signed in',
    syncSaving: 'Saving...',
    syncError: 'Sync Error',
    syncSynced: 'Synced',
    syncPrompt: 'Sign in to sync your courses & deadlines across devices.',
    signInGoogle: 'Sign in with Google',
    signOut: 'Sign Out',
    exportIcs: 'Export .ics Calendar',
    exportPdf: 'Export Page as PDF',
    exportingPdf: 'Exporting PDF...',
    exportJson: 'Export JSON Backup',
    settings: 'Settings',
    darkMode: 'Dark Mode',
    lightMode: 'Light Mode',
    expandAria: 'Expand sidebar',
    minimizeAria: 'Minimize sidebar',
    expandTitle: 'Expand sidebar (click or drag right)',
    minimizeTitle: 'Minimize sidebar (click or drag left)',
    syncStatusSaving: 'Saving changes...',
    syncStatusSynced: 'Synced across devices',
    syncStatusError: 'Sync error',
    syncStatusSignedOut: 'Not signed in',
  },

  header: {
    switchTermAria: 'Switch active semester',
    termPrefix: (title: string) => `Term: ${title}`,
    renameTerm: 'Rename',
    renameTermAria: 'Rename current semester',
    newTerm: 'New Term',
    toggleLangAria: 'Switch interface language to Traditional Chinese',
  },

  banners: {
    accountSignInLabel: 'Account Sign-In:',
    embeddedPreviewMsg:
      'Embedded preview windows block Google Sign-In popups. Open StudyDesk in a full browser tab to sign in and sync across devices.',
    openInBrowserSignIn: 'Open in Browser to Sign In',
    createNewSemesterLabel: 'Create New Semester:',
    newSemesterPlaceholder: 'e.g. Spring 2027',
    createAndSwitch: 'Create & Switch',
    renameSemesterLabel: 'Rename Semester:',
    renameSemesterPlaceholder: 'e.g. 2026–27 Sem 1',
    saveName: 'Save Name',
    emptyTitle: (semesterTitle: string) => `${semesterTitle} is ready for your courses.`,
    emptyDescSignedIn:
      'Add your subjects and deadlines, load your 2627 S1 Student Planner, or load a sample semester — every update syncs automatically to your Google Account.',
    emptyDescSignedOut:
      'Sign in with Google so your workspace stays synced across your phone, MacBook, and Windows Desktop, or load your 2627 S1 planner or sample semester to get started.',
    load2627S1: 'Load 2627 S1 Planner',
    loadSample: 'Load Sample Semester',
    addFirstSubject: 'Add First Subject',
    demoViewingPrefix: 'Viewing ',
    demoViewingStrong: 'Sample Semester',
    demoViewingSuffix:
      ' data — feel free to edit scores, test What-If targets, or clear sample data anytime.',
    clearSampleData: 'Clear Sample Data',
    signInPromptSave: 'Sign in with Google to save and sync your changes across devices.',
    saveInitialWorkspaceError: 'Could not save initial workspace.',
    saveChangesError: 'Could not save changes.',
    syncPermissionError: (op: string, path: string, err: string) =>
      `Sync permission or connection issue (${op} on ${path}): ${err}`,
  },

  kpi: {
    openAssignments: 'Open Assignments',
    dueWithin7Days: (count: number) => `${count} due within the next 7 days`,
    creditWeightedAvg: 'Credit-Weighted Avg',
    subjectsAt100: (exact: number, total: number, creditsLabel: string) =>
      `${exact}/${total} subjects at 100% weight · ${creditsLabel}`,
    termGpaCgpa: (scale: string) => `Term GPA & cGPA (${scale})`,
    cgpaPrefix: 'cGPA:',
    acrossTerms: (termsLabel: string) => `across ${termsLabel}`,
    upcomingExams: 'Upcoming Tests & Exams',
    nextExam: (title: string) => `Next: ${title}`,
    noUpcomingExams: 'No upcoming exams',
    internshipPipeline: 'Internship Pipeline',
    internshipSub: (active: number, interviewOrOffer: number) =>
      `${active} active · ${interviewOrOffer} in interview/offer`,
  },

  mobileDigest: {
    weightedAvg: 'Weighted Avg',
    gpaLabel: (scale: string) => `GPA (${scale})`,
    dueIn7d: (count: number) => `${count} due in 7d`,
    totalRecorded: (count: number) => `${count} total recorded`,
    upcomingWorkExams: 'Upcoming Work & Exams',
    viewAll: 'View all',
    allCompleted: (asgCount: number, examCount: number) =>
      `All ${asgCount} assignments & ${examCount} exams are completed!`,
    noPending: 'No pending assignments or upcoming exams yet.',
    coursesGrades: 'Courses & Current Grades',
    details: 'Details',
    add: 'Add',
    noCoursesYet: 'No courses in this term yet.',
    weightsBtn: 'Weights',
    weeklySchedule: 'Weekly Class Schedule',
    timetableLink: 'Timetable',
    noSessionsYet: 'No weekly class sessions added yet.',
    moreSessions: (count: number) => `+${count} more class sessions`,
    careerTitle: 'Internship & Job Tracker',
    careerSub: (total: number, active: number, interviewOrOffer: number) =>
      `${total} tracked · ${active} active · ${interviewOrOffer} interview/offer`,
    assignmentKind: 'Assignment',
  },

  mobileSheet: {
    title: 'Quick Add & Tools',
    closeAria: 'Close quick actions',
    addSubjectTitle: 'Add Subject',
    addSubjectSub: 'Course & class time',
    addAssignmentTitle: 'Add Assignment',
    addAssignmentSub: 'Homework or project',
    addExamTitle: 'Add Test / Exam',
    addExamSub: 'Quiz, midterm, final',
    addActivityTitle: 'Add Activity',
    addActivitySub: 'Event or reminder',
    addInternshipTitle: 'Add Application',
    addInternshipSub: 'Internship or job',
    weightsTitle: 'Score Weights',
    weightsSub: 'Grades & What-If',
    exportIcs: 'Export .ics Calendar',
    exportPdf: 'Export Page as PDF',
    exportingPdf: 'Exporting PDF...',
    switchLanguage: 'Switch to 繁體中文',
    settings: 'Settings (GPA Scale, Semesters & Backup)',
  },

  subjects: {
    title: 'Subjects Gallery',
    addSubject: 'Add Subject',
    empty:
      'No subjects added yet. Click "Add Subject" to set up your courses and weekly class schedule.',
    instructorTba: 'Instructor TBA',
    editAria: (code: string) => `Edit ${code}`,
    currentGrade: 'Current Grade',
    ptsFormat: (earned: number, graded: number) => `(${earned}/${graded} pts)`,
    noGradedYet: 'No graded items yet',
    allocatedProgressTitle: 'Allocated weight progress',
    weightsExact: 'Weights total 100%',
    weightsOver: (total: number) => `${total}% (over 100%)`,
    weightsUnder: (total: number) => `${total}% / 100% allocated`,
    weightsWhatIfBtn: 'Weights & What-If',
    targetLabel: (letter: string) => `Target (${letter}):`,
    targetInputAria: (code: string) => `Target percentage for ${code}`,
    peekAssignmentsTitle: (code: string) =>
      `View open assignments for ${code} sorted by closest due date`,
    peekExamsTitle: (code: string) =>
      `View upcoming tests & exams for ${code} sorted by closest date`,
  },

  assignments: {
    title: 'Assignments & Projects',
    activeCount: (count: number) => `${count} active`,
    syncDeadlinesMobile: 'Sync Deadlines',
    syncDeadlinesDesktop: 'Sync Deadlines to Google Calendar',
    syncDeadlinesTitle: 'Adds 1-week, 3-day & 1-day Google Calendar reminders',
    addBtn: 'Add Assignment',
    searchMobile: 'Search tasks or course...',
    searchDesktop: 'Filter assignments or course...',
    filtersBtn: (count: number) => `Filters${count > 0 ? ` (${count})` : ''}`,
    allUrgencies: 'All Urgencies',
    urgencyOption: (u: string) => `Urgency: ${u}`,
    allStatuses: 'All Statuses',
    inlineHint: 'Click Weight or Score / Max directly in the table to edit inline.',
    empty: 'No matching assignments or projects found.',
    dueLabel: (date: string) => `Due ${date}`,
    postedLabel: (date: string) => `Posted ${date}`,
    colTitle: 'Assignment / Project',
    colType: 'Type',
    colSubject: 'Subject',
    colPostDate: 'Post Date',
    colDueDate: 'Due Date',
    colTimeRemaining: 'Time Remaining',
    colUrgency: 'Urgency',
    colStatus: 'Status',
    colWeight: 'Weight',
    colScore: 'Score',
    colCalendar: 'Calendar',
    gcalSynced: 'Synced',
    gcalUpdate: 'Update',
    gcalAdd: 'GCal',
    gcalTitle: 'Add or update deadline in Google Calendar (1w, 3d, 1d reminders)',
    openInGcal: 'Open in Google Calendar',
    openInGcalAria: (title: string) => `Open ${title} in Google Calendar`,
    syncItemAria: (title: string) => `Sync ${title} to Google Calendar`,
    editAria: (title: string) => `Edit ${title}`,
    deleteAria: (title: string) => `Delete ${title}`,
    statusAria: (title: string) => `Status for ${title}`,
    urgencyAria: (title: string) => `Urgency for ${title}`,
    weightAria: (title: string) => `Score weight for ${title}`,
    earnedAria: (title: string) => `Earned score for ${title}`,
    maxAria: (title: string) => `Max score for ${title}`,
  },

  exams: {
    title: 'Tests & Exams',
    upcomingCount: (count: number) => `${count} upcoming`,
    addBtn: 'Add Test / Exam',
    inlineHint:
      'Supports custom max points (e.g. 18/20 or 45/50) and syncs with Subject weights.',
    empty: 'No tests or exams scheduled yet.',
    colTitle: 'Assessment Title',
    colCategory: 'Category',
    colSubject: 'Subject',
    colDateTime: 'Exam Date & Time',
    colVenue: 'Venue',
    colCountdown: 'Countdown',
    colStatus: 'Status',
    colWeight: 'Weight',
    colScore: 'Score',
    statusAria: (title: string) => `Status for ${title}`,
    weightAria: (title: string) => `Score weight for ${title}`,
    earnedAria: (title: string) => `Earned score for ${title}`,
    maxAria: (title: string) => `Max score for ${title}`,
    editAria: (title: string) => `Edit ${title}`,
    deleteAria: (title: string) => `Delete ${title}`,
  },

  timetable: {
    title: 'Semester Class Timetable',
    gcalBadgeChanged: (linked: number, total: number, changed: number) =>
      `${linked}/${total} GCal · ${changed} changed`,
    gcalBadgeSynced: (linked: number, total: number) => `${linked}/${total} GCal synced`,
    gcalBadgeTitle:
      'Two-way synced with Google Calendar (name, venue, time & details)',
    syncMobile: 'Sync GCal',
    twoWaySyncMobile: 'Two-Way Sync',
    twoWaySyncDesktop: 'Two-Way Sync Google Calendar',
    syncBtnTitle: 'Pull edits from Google Calendar and push local changes',
    mobileViewAria: 'Mobile timetable view',
    desktopViewAria: 'Timetable view mode',
    dayCards: 'Day Cards',
    fullGrid: 'Full Grid',
    grid: 'Grid',
    list: 'List',
    filterByDayAria: 'Filter by day',
    allDays: (count: number) => `All (${count})`,
    emptyAll:
      'No class sessions scheduled yet. Add or edit a subject to set weekly class times and venues.',
    emptyDay: (dayLabel: string) => `No classes scheduled on ${dayLabel}.`,
    badgeSynced: 'GCal',
    badgeChanged: 'Changed',
    timeHeader: 'Time',
    colDay: 'Day',
    colTime: 'Time',
    colSubject: 'Subject',
    colSession: 'Session',
    colVenue: 'Venue',
    colGcal: 'Google Calendar',
    listSynced: 'Synced',
    listNeedsSync: 'Needs Sync',
    listAddToGcal: 'Add to GCal',
    syncSlotTitle: 'Sync this class session two-way with Google Calendar',
    syncSlotAria: (code: string) => `Sync ${code} with Google Calendar`,
    editSlotAria: (code: string) => `Edit ${code} schedule`,
    deleteSlotAria: (code: string) => `Delete ${code} session`,
    slotTitleTooltip: (
      code: string,
      title: string,
      start: string,
      end: string,
      venue: string,
      syncNote: string,
    ) =>
      `${code} — ${title} (${start}–${end}, Venue: ${venue})${syncNote}. Click to edit subject & schedule.`,
    slotTooltipSynced: ' · Synced with Google Calendar',
    slotTooltipPending: ' · Local changes pending Google Calendar sync',
    pendingGcalAria: 'Pending Google Calendar sync',
    syncedGcalAria: 'Synced with Google Calendar',
  },

  calendar: {
    title: 'Deadlines & Activities Calendar',
    subtitle: 'Assignment due dates, exams, activities & application deadlines',
    exportIcsDesktop: 'Export .ics Calendar',
    exportIcsMobile: '.ics',
    addActivity: 'Add Activity',
    prevMonthAria: 'Previous month',
    nextMonthAria: 'Next month',
    legendTask: 'Task',
    legendExam: 'Exam',
    legendActivity: 'Activity',
    legendCareer: 'Career',
    moreCount: (count: number) => `+${count} more`,
    agendaTitle: (date: string) => `Due & Scheduled on ${date}`,
    agendaEmpty: 'No deadlines or activities on this date.',
    metaAssignment: (workType: string, weight: number) =>
      `Assignment Due (${workType}) · ${weight}% weight`,
    metaInternship: (stageLabel: string) =>
      `Application Deadline · Stage: ${stageLabel}`,
    editAria: (title: string) => `Edit ${title}`,
    deleteAria: (title: string) => `Delete ${title}`,
  },

  internships: {
    titleMobile: 'Internships & Jobs',
    titleDesktop: 'Internship & Job Application Tracker',
    trackedCount: (count: number) => `${count} tracked`,
    searchPlaceholder: 'Search company or role...',
    viewAria: 'Internship tracker view',
    kanban: 'Kanban',
    table: 'Table',
    addBtn: 'Add Application',
    stageFilterAria: 'Filter applications by stage',
    activeStagePill: (count: number) => `Active (${count})`,
    emptyMobile: 'No applications in this stage yet.',
    emptyTable: 'No internship or job applications tracked yet.',
    openPostingTitle: 'Open application posting',
    duePrefix: (date: string) => `Due ${date}`,
    appliedPrefix: (date: string) => `Applied ${date}`,
    moveStage: 'Move Stage',
    addInStageAria: (stage: string) => `Add application in ${stage}`,
    moveStageAria: (company: string) => `Move ${company} stage`,
    stageAria: (company: string) => `Stage for ${company}`,
    editAria: (company: string) => `Edit ${company}`,
    deleteAria: (company: string) => `Delete ${company}`,
    colCompany: 'Company',
    colRole: 'Role',
    colLocation: 'Location',
    colStage: 'Stage',
    colDeadline: 'Deadline',
    colAppliedOn: 'Applied On',
    colNotes: 'Notes',
    colLink: 'Link',
  },

  peek: {
    closeAria: 'Close subject view',
    subtitleAssignments:
      'Open assignments & projects sorted by closest due date first.',
    subtitleExams: 'Upcoming tests & exams sorted by closest date first.',
    tabsAria: 'Subject items view',
    openAssignmentsTab: (count: number) => `Open Assignments (${count})`,
    upcomingExamsTab: (count: number) => `Upcoming Exams (${count})`,
    reminderNotePrefix: 'Calendar sync adds ',
    reminderNoteBold: '1 week, 3 days, and 1 day',
    reminderNoteSuffix: ' reminders before each deadline.',
    syncAllOpenBtn: 'Add Open Deadlines to Google Calendar',
    addAssignmentBtn: 'Add Assignment',
    emptyAssignments: (code: string) =>
      `No open assignments for ${code}. You are all caught up!`,
    colAsgTitle: 'Assignment / Project',
    colType: 'Type',
    colDueDate: 'Due Date',
    colCountdown: 'Countdown',
    colUrgency: 'Urgency',
    colStatus: 'Status',
    colWeight: 'Weight',
    colGcal: 'Google Calendar',
    addReminderBtn: 'Add (1w·3d·1d)',
    syncedBtn: 'Synced',
    updateBtn: 'Update',
    syncBtnTitle:
      'Add or update deadline in Google Calendar with 1w, 3d, and 1d reminders',
    examsNotePrefix:
      'Showing all uncompleted quizzes, tests, midterms, and final exams for ',
    examsNoteSuffix: '.',
    addExamBtn: 'Add Test / Exam',
    emptyExams: (code: string) => `No upcoming tests or exams for ${code}.`,
    colExamTitle: 'Assessment Title',
    colCategory: 'Category',
    colDateTime: 'Date & Time',
    colVenue: 'Venue',
  },

  gcal: {
    defaultConfirmLabel: 'Confirm Sync',
    cancelAria: 'Cancel calendar sync',
    targetPrimary: 'Target: Primary Google Calendar',
    reminderBanner:
      'Reminders included: 1 week before, 3 days before, and 1 day before due time',
    errorTitle: 'Calendar sync could not complete',
    openTabToAuthorize: 'Open in Browser Tab to Authorize',
    authorizeAndAction: (action: string) => `Authorize & ${action}`,
    sessionExpiredWarning:
      'Google Calendar session expired. Click Two-Way Sync Google Calendar to authorize again.',
    notConfigured:
      'Google Calendar authorization is not configured yet for this deployment.',
    popupBlocked:
      'Google authorization popup could not complete inside this window. Open StudyDesk in a full browser tab to authorize Google Calendar.',
    genericError: 'Could not sync with Google Calendar. Please try again.',
    dueDetail: (date: string, time: string, weight: number) =>
      `Due ${date} at ${time} · ${weight}% weight`,
    dueOnlySubtitle: (date: string, time: string) => `Due ${date} at ${time}`,
    syncedAssignmentsMsg: (count: number) =>
      `Synced ${count} assignment ${count === 1 ? 'deadline' : 'deadlines'} to Google Calendar with 1-week, 3-day, and 1-day reminders.`,
    addAssignmentsTitle: 'Add Assignment Deadlines to Google Calendar',
    addAssignmentsDesc:
      'Each deadline below will be created or updated in your primary Google Calendar with popup reminders before the due time.',
    confirmSyncSingleDeadline: 'Confirm & Sync Deadline',
    confirmSyncMultipleDeadlines: (count: number) => `Confirm & Sync (${count})`,
    removedAssignmentsMsg: (count: number) =>
      `Removed ${count} deleted assignment ${count === 1 ? 'event' : 'events'} from Google Calendar.`,
    removeAssignmentTitle: 'Remove Assignment Event from Google Calendar?',
    removeAssignmentDesc:
      'You removed an assignment that is linked to Google Calendar. Confirm to delete its matching calendar reminder event.',
    deleteFromCalendarBtn: 'Delete from Calendar',
    linkedDeadlineFallback: 'Linked Google Calendar deadline event',
    repeatsWeeklySuffix: (detail: string) => `${detail} · Repeats weekly`,
    updatesSyncedSuffix: (detail: string) => `${detail} · Updates synced details`,
    removeRecurringFallback: 'Removes linked recurring class series',
    slotDetailPreview: (day: string, start: string, end: string, venue: string) =>
      `${day} ${start}–${end} · Venue: ${venue}`,
    slotCheckBothDirections: (day: string, start: string, end: string, venue: string) =>
      `${day} ${start}–${end} · Venue: ${venue} · Check & sync both directions`,
    syncedSessionsMsg: (count: number) =>
      `Synced ${count} class ${count === 1 ? 'session' : 'sessions'} to Google Calendar.`,
    removedSeriesMsg: (count: number) =>
      `Removed ${count} class ${count === 1 ? 'series' : 'series'} from Google Calendar.`,
    upToDate: 'Google Calendar and your timetable are already up to date.',
    twoWaySyncTitle: 'Two-Way Sync Timetable with Google Calendar',
    twoWaySyncDesc:
      'Syncs course name, venue, time, weekday, session type, instructor, and notes both ways with your primary Google Calendar. Changes made on either side stay aligned.',
    pushUpdatesTitle: 'Push Timetable Updates to Google Calendar',
    pushUpdatesDescPulled: (count: number) =>
      `Pulled ${count} update(s) from Google Calendar. Confirm to sync the remaining local class sessions.`,
    pushUpdatesDescDefault:
      'Confirm to create or update these recurring weekly class sessions in your primary Google Calendar.',
    removeDeletedClassTitle: 'Remove Deleted Class from Google Calendar?',
    removeDeletedClassDesc:
      'This class session was linked to Google Calendar. Confirm to delete the recurring series from your calendar too.',
    syncSubjectChangesTitle: (code: string) =>
      `Sync ${code} Timetable Changes to Google Calendar?`,
    syncSubjectChangesDesc:
      'Your updated course name, venue, time, or details differ from the linked Google Calendar event(s). Confirm to push these updates.',
    syncChangesBtn: 'Sync Changes',
    removeDeletedSubjectTitle:
      'Remove Deleted Subject Classes from Google Calendar?',
    removeDeletedSubjectDesc:
      'Confirm to delete the recurring Google Calendar series for the removed subject.',
  },

  modals: {
    subject: {
      editTitle: 'Edit Subject & Class Schedule',
      addTitle: 'Add Subject & Class Schedule',
      code: 'Subject Code *',
      credits: 'Credits',
      name: 'Subject Name *',
      instructor: 'Instructor',
      targetGrade: 'Target Grade (%)',
      semester: 'Semester',
      notes: 'Course Notes',
      colorTag: 'Accent Color Tag',
      slotsHeading: 'Weekly Class Time Slots & Venues',
      slotsHelp:
        'Sessions added here appear automatically on your Mon–Sun Semester Class Timetable.',
      addSession: 'Add Class Session',
      noSessions:
        'No weekly class sessions set for this subject (e.g. online / self-paced). Click "Add Class Session" to schedule a lecture, tutorial, or lab.',
      colSession: 'Session',
      colDay: 'Day',
      colStart: 'Start Time',
      colEnd: 'End Time',
      colVenue: 'Venue / Room',
      invalidTimeHeading: 'Invalid Class Time Range',
      invalidTimeMsg: (index: number, day: string, end: string, start: string) =>
        `Session ${index} (${day}): End time (${end || '—'}) must be later than start time (${start || '—'}).`,
      conflictHeading: 'Schedule Conflict Detected',
      allowOverlapLabel:
        'Save anyway and display overlapping classes side-by-side on the timetable',
      overlapRequiredHint:
        'Please adjust the session times or check the confirmation box above to save.',
      deleteSubject: 'Delete Subject',
      saveEdit: 'Save Subject & Schedule',
      saveCreate: 'Create Subject & Schedule',
      sessionTypeAria: (n: number) => `Session ${n} type`,
      sessionDayAria: (n: number) => `Session ${n} day`,
      sessionStartAria: (n: number) => `Session ${n} start time`,
      sessionEndAria: (n: number) => `Session ${n} end time`,
      sessionVenueAria: (n: number) => `Session ${n} venue`,
      removeSessionAria: (n: number) => `Remove session ${n}`,
    },

    assignment: {
      editTitle: 'Edit Assignment / Project',
      addTitle: 'Add Assignment / Project',
      collabMode: 'Collaboration Mode',
      individual: 'Individual Assignment',
      group: 'Group Project',
      title: 'Assignment / Project Title *',
      subject: 'Subject',
      urgency: 'Urgency',
      postDate: 'Post Date (Released)',
      dueDate: 'Due Date *',
      dueTimeAria: 'Assignment due time',
      status: 'Status',
      scoreWeight: 'Subject Score Weight (%)',
      earnedScore: 'Earned Score (Optional)',
      maxPoints: 'Max Points (e.g. 20, 50, 100)',
      over100Msg: (pct: number) =>
        `Total weight for this subject would reach ${pct}% (exceeds 100%).`,
      confirmOver100: 'Confirm saving total course weight above 100% (extra credit)',
      saveEdit: 'Save Changes',
      saveCreate: 'Add Assignment',
    },

    exam: {
      editTitle: 'Edit Test / Exam',
      addTitle: 'Add Test or Exam',
      title: 'Test / Exam Title *',
      subject: 'Subject',
      category: 'Assessment Category',
      date: 'Date *',
      startTime: 'Start Time',
      venue: 'Venue / Room',
      status: 'Status',
      scoreWeight: 'Score Weight (%)',
      earnedScore: 'Earned Score (Optional)',
      maxPoints: 'Max Points (e.g. 20, 50, 100)',
      over100Msg: (pct: number) =>
        `Total weight for this subject would reach ${pct}% (exceeds 100%).`,
      confirmOver100: 'Confirm saving total course weight above 100% (extra credit)',
      saveEdit: 'Save Changes',
      saveCreate: 'Add Test / Exam',
    },

    activity: {
      editTitle: 'Edit Activity / Important Date',
      addTitle: 'Add Activity / Important Date',
      title: 'Activity / Milestone Title *',
      category: 'Category',
      date: 'Date *',
      time: 'Time',
      location: 'Location',
      saveEdit: 'Save Activity',
      saveCreate: 'Add to Calendar',
    },

    internship: {
      editTitle: 'Edit Application',
      addTitle: 'Add Internship / Job Application',
      company: 'Company *',
      role: 'Role / Programme *',
      stage: 'Pipeline Stage',
      location: 'Location',
      deadline: 'Application / Next Step Deadline',
      appliedDate: 'Date Applied',
      portalUrl: 'Application Portal URL',
      notes: 'Notes / Interview Progress',
      saveEdit: 'Save Application',
      saveCreate: 'Add Application',
    },

    weights: {
      title: 'Score Weights, Custom Max Points & "What-If" Grade Simulator',
      noSubjects:
        'No subjects added yet. Click "Add Subject" first to set up your courses and manage their score weights.',
      subjectLabel: 'Subject:',
      totalWeight: (total: number) => `Total Weight: ${total}% / 100%`,
      actualWithGrade: (pct: string, letter: string) => `Actual: ${pct}% (${letter})`,
      actualNoGrade: 'Actual: No graded items',
      whatIfWithGrade: (pct: string, letter: string) => `What-If: ${pct}% (${letter})`,
      targetCalcTitle: 'Target Grade Calculator:',
      goalLabel: 'Goal (%):',
      colAssessment: 'Assessment',
      colKind: 'Kind',
      colWeight: 'Weight (%)',
      colActual: 'Actual Score / Max',
      colWhatIf: 'What-If Score',
      colWeightedPts: 'Weighted Pts',
      emptyAssessments: 'No assignments, tests, or exams linked to this subject yet.',
      assignmentKind: (workType: string) => `Assignment (${workType})`,
      over100Heading: 'Total Course Weight Exceeds 100%',
      over100Suffix:
        '— Saving is blocked until weights total ≤ 100% or you explicitly confirm below.',
      confirmOver100: 'Confirm saving course weights exceeding 100% (extra credit allowed)',
      saveBtn: 'Save Weights & Scores',
      weightAria: (title: string) => `Weight for ${title}`,
      actualAria: (title: string) => `Actual score for ${title}`,
      maxAria: (title: string) => `Max score for ${title}`,
      whatIfAria: (title: string) => `What-If score for ${title}`,
    },
  },

  settings: {
    title: 'Settings',
    languageHeading: 'Interface Language',
    languageDesc: 'Switch StudyDesk between English and Traditional Chinese (繁體中文).',
    languageAria: 'Interface language',
    languageFeedbackZh: 'Interface language switched to Traditional Chinese (繁體中文).',
    languageFeedbackEn: 'Interface language switched to English.',
    googleSyncHeading: 'Google Account Sync',
    googleSyncSignedIn: (email: string, status: string) =>
      `Signed in as ${email} · ${status}`,
    googleSyncSignedOut:
      'Sign in with Google so your semesters, grades, and internship tracker stay synced across MacBook, Windows Desktop, and any browser.',
    gpaHeading: 'GPA Grading Scale (4.0 or 4.3)',
    gpaDesc:
      'Choose your university grading scale for Term GPA, Cumulative GPA (cGPA), and What-If targets.',
    gpaScaleAria: 'GPA Scale',
    gpa40: '4.0 Scale (A = 4.0)',
    gpa43: '4.3 Scale (A+ = 4.3)',
    gpaFeedback: (scale: string, top: string) => `GPA scale set to ${scale} (${top}).`,
    workspaceName: 'Workspace Name',
    activeSemesterTitle: 'Active Semester Title',
    semestersHeading: (count: number) => `Semesters & Archive (${count})`,
    coursesCount: (count: number) => `${count} ${count === 1 ? 'course' : 'courses'}`,
    switchBtn: 'Switch',
    renameBtn: 'Rename',
    renameInputAria: (title: string) => `New name for ${title}`,
    renameAria: (title: string) => `Rename ${title}`,
    deleteAria: (title: string) => `Delete ${title}`,
    renamedFeedback: (title: string) => `Renamed semester to "${title}".`,
    newTermPlaceholder: 'New term name (e.g. Spring 2027)',
    addSemesterBtn: 'Add Semester',
    createdFeedback: (title: string) => `Created and switched to "${title}".`,
    exportsHeading: 'Exports & JSON Backup',
    exportsDesc:
      'Download your semester schedule as an .ics calendar, export the current page as a PDF, or back up and restore your workspace JSON.',
    exportIcs: 'Export .ics Calendar',
    exportedIcsFeedback: 'Exported .ics calendar file.',
    exportPdf: 'Export Page as PDF',
    exportingPdf: 'Exporting PDF...',
    exportedPdfFeedback: 'Exported current page as PDF.',
    presetsHeading: 'Semester Presets & Reset',
    presetsDesc:
      'Load your 2627 S1 planner or a sample semester, or clear all workspace data anytime.',
    load2627S1: 'Load 2627 S1 Planner',
    load2627S1Feedback:
      'Loaded 2627 S1 courses, timetable, assignments, exams, and internships.',
    loadSample: 'Load Sample Semester',
    loadSampleFeedback:
      'Loaded sample semester courses, schedule, assessments, and internships.',
    exportJson: 'Export JSON Backup',
    exportedJsonFeedback: 'Exported JSON backup file.',
    importJson: 'Import JSON Backup',
    importInvalidFeedback:
      'Invalid backup format: missing required academic collections.',
    importSuccessFeedback: 'Workspace restored from JSON backup!',
    importParseErrorFeedback: 'Could not parse JSON backup file.',
    clearAll: 'Clear All Data',
    clearAllFeedback: 'Cleared workspace to an empty slate.',
    saveSettings: 'Save Settings',
  },
};

export type TranslationDict = Widen<typeof en>;

const zhHK: TranslationDict = {
  documentTitle: 'StudyDesk — 學業及求職規劃工作台',
  languageSwitchLabel: 'English',
  languageNameEn: 'English',
  languageNameZh: '繁體中文',

  common: {
    cancel: '取消',
    save: '儲存',
    close: '關閉',
    edit: '編輯',
    delete: '刪除',
    dismiss: '關閉提示',
    active: '目前使用',
    rename: '改名',
    today: '今天',
    tba: '待定',
    unassigned: '未指定科目',
    allSubjects: '全部科目',
    creditsShort: '學分',
    open: '開啟',
    done: '已完成',
    markDone: '標示完成',
    syncing: '同步中...',
    checking: '檢查中...',
    unassignedOption: '— 未指定 / 一般 —',
    ungradedPlaceholder: '未評分',
    simulatePlaceholder: '模擬分數',
  },

  nav: {
    overview: '全方位總覽',
    timetable: '課堂時間表',
    subjects: '科目總覽',
    assignments: '功課及專題',
    exams: '測驗及考試',
    calendar: '截止及活動日曆',
    internships: '實習及求職',
    pageDescOverview:
      '跨裝置統一管理你的科目、每週課堂時間表、分數比重、功課截止日期、考試日程及實習申請進度。',
    pageDescFocused: (label: string, semesterTitle: string) =>
      `${semesterTitle} 的「${label}」專注檢視。`,
  },

  mobileNav: {
    ariaLabel: '手機導覽列',
    home: '首頁',
    courses: '科目',
    work: '課業',
    schedule: '日程',
    career: '求職',
    assignmentsTab: (count: number) => `功課 (${count})`,
    examsTab: (count: number) => `測驗考試 (${count})`,
    timetableTab: '課堂時間表',
    calendarTab: '截止日曆',
    openMenuAria: '開啟導覽選單',
    addBtn: '新增',
    signInBtn: '登入',
    saving: '儲存中',
    synced: '已同步',
  },

  sidebar: {
    navAria: '工作區導覽',
    activeSemesterAria: '目前學期',
    renameSemesterTitle: '更改目前學期名稱',
    addSemesterTitle: '新增學期',
    workspaceViews: '工作區檢視',
    quickActions: '快速操作',
    addSubject: '新增科目',
    addAssignment: '新增功課',
    addExam: '新增測驗 / 考試',
    addActivity: '新增活動',
    editWeights: '編輯分數比重',
    googleAccountFallback: 'Google 帳戶',
    signedInFallback: '已登入',
    syncSaving: '儲存中...',
    syncError: '同步錯誤',
    syncSynced: '已同步',
    syncPrompt: '登入以跨裝置同步你的科目及截止日期。',
    signInGoogle: '使用 Google 登入',
    signOut: '登出',
    exportIcs: '匯出 .ics 日曆',
    exportPdf: '匯出頁面為 PDF',
    exportingPdf: '匯出 PDF 中...',
    exportJson: '匯出 JSON 備份',
    settings: '設定',
    darkMode: '深色模式',
    lightMode: '淺色模式',
    expandAria: '展開側邊欄',
    minimizeAria: '收起側邊欄',
    expandTitle: '展開側邊欄（點擊或向右拖拉）',
    minimizeTitle: '收起側邊欄（點擊或向左拖拉）',
    syncStatusSaving: '正在儲存變更...',
    syncStatusSynced: '已跨裝置同步',
    syncStatusError: '同步錯誤',
    syncStatusSignedOut: '未登入',
  },

  header: {
    switchTermAria: '切換目前學期',
    termPrefix: (title: string) => `學期：${title}`,
    renameTerm: '改名',
    renameTermAria: '更改目前學期名稱',
    newTerm: '新學期',
    toggleLangAria: '切換介面語言為英文 (English)',
  },

  banners: {
    accountSignInLabel: '帳戶登入：',
    embeddedPreviewMsg:
      '內嵌預覽視窗會封鎖 Google 登入彈窗。請在獨立瀏覽器分頁開啟 StudyDesk 以登入並跨裝置同步。',
    openInBrowserSignIn: '於瀏覽器分頁開啟並登入',
    createNewSemesterLabel: '新增學期：',
    newSemesterPlaceholder: '例如：2027 春季 / 2627 S2',
    createAndSwitch: '建立並切換',
    renameSemesterLabel: '更改學期名稱：',
    renameSemesterPlaceholder: '例如：2026–27 上學期',
    saveName: '儲存名稱',
    emptyTitle: (semesterTitle: string) => `${semesterTitle} 已準備就緒，可以開始新增科目。`,
    emptyDescSignedIn:
      '新增你的科目及截止日期、載入 2627 S1 學期規劃，或載入示範學期——所有更新會自動同步至你的 Google 帳戶。',
    emptyDescSignedOut:
      '使用 Google 登入即可在手機、MacBook 及 Windows 桌面之間同步資料；亦可以先載入 2627 S1 學期規劃或示範學期體驗。',
    load2627S1: '載入 2627 S1 學期規劃',
    loadSample: '載入示範學期',
    addFirstSubject: '新增第一個科目',
    demoViewingPrefix: '目前檢視的是 ',
    demoViewingStrong: '示範學期',
    demoViewingSuffix:
      ' 資料——你可以隨意編輯分數、測試目標模擬，或隨時清除示範資料。',
    clearSampleData: '清除示範資料',
    signInPromptSave: '請使用 Google 登入，以跨裝置儲存及同步你的變更。',
    saveInitialWorkspaceError: '未能儲存初始工作區。',
    saveChangesError: '未能儲存變更。',
    syncPermissionError: (op: string, path: string, err: string) =>
      `同步權限或連線問題（${op} 於 ${path}）：${err}`,
  },

  kpi: {
    openAssignments: '未完成功課',
    dueWithin7Days: (count: number) => `${count} 份將於 7 天內截止`,
    creditWeightedAvg: '學分加權平均',
    subjectsAt100: (exact: number, total: number, creditsLabel: string) =>
      `${exact}/${total} 科比重達 100% · 共 ${creditsLabel}`,
    termGpaCgpa: (scale: string) => `學期 GPA 及累積 cGPA (${scale})`,
    cgpaPrefix: 'cGPA：',
    acrossTerms: (termsLabel: string) => `共計算 ${termsLabel}`,
    upcomingExams: '即將測驗及考試',
    nextExam: (title: string) => `下一場：${title}`,
    noUpcomingExams: '暫無即將考試',
    internshipPipeline: '實習申請進度',
    internshipSub: (active: number, interviewOrOffer: number) =>
      `${active} 個進行中 · ${interviewOrOffer} 個面試 / 錄取`,
  },

  mobileDigest: {
    weightedAvg: '加權平均分',
    gpaLabel: (scale: string) => `GPA (${scale})`,
    dueIn7d: (count: number) => `${count} 份 7 天內截止`,
    totalRecorded: (count: number) => `共 ${count} 項紀錄`,
    upcomingWorkExams: '即將截止功課及考試',
    viewAll: '查看全部',
    allCompleted: (asgCount: number, examCount: number) =>
      `全部 ${asgCount} 份功課及 ${examCount} 場考試均已完成！`,
    noPending: '暫無待處理功課或即將考試。',
    coursesGrades: '科目及目前成績',
    details: '詳情',
    add: '新增',
    noCoursesYet: '本學期尚未新增科目。',
    weightsBtn: '比重模擬',
    weeklySchedule: '每週課堂日程',
    timetableLink: '時間表',
    noSessionsYet: '尚未新增每週課堂。',
    moreSessions: (count: number) => `另外還有 ${count} 堂課`,
    careerTitle: '實習及求職追蹤',
    careerSub: (total: number, active: number, interviewOrOffer: number) =>
      `共 ${total} 個 · ${active} 個進行中 · ${interviewOrOffer} 個面試 / 錄取`,
    assignmentKind: '功課',
  },

  mobileSheet: {
    title: '快速新增與工具',
    closeAria: '關閉快速操作',
    addSubjectTitle: '新增科目',
    addSubjectSub: '課程與上課時間',
    addAssignmentTitle: '新增功課',
    addAssignmentSub: '個人功課或小組專題',
    addExamTitle: '新增測驗 / 考試',
    addExamSub: '小測、期中或期末考',
    addActivityTitle: '新增活動',
    addActivitySub: '日程或重要提醒',
    addInternshipTitle: '新增申請',
    addInternshipSub: '實習或全職職位',
    weightsTitle: '分數比重',
    weightsSub: '成績與目標模擬',
    exportIcs: '匯出 .ics 日曆',
    exportPdf: '匯出頁面為 PDF',
    exportingPdf: '匯出 PDF 中...',
    switchLanguage: 'Switch to English',
    settings: '設定（GPA 制式、學期、語言及備份）',
  },

  subjects: {
    title: '科目總覽',
    addSubject: '新增科目',
    empty: '尚未新增科目。點擊「新增科目」以建立課程及每週課堂時間表。',
    instructorTba: '講師待定',
    editAria: (code: string) => `編輯 ${code}`,
    currentGrade: '目前成績',
    ptsFormat: (earned: number, graded: number) => `(${earned}/${graded} 分)`,
    noGradedYet: '暫無已評分項目',
    allocatedProgressTitle: '已分配分數比重進度',
    weightsExact: '分數比重剛好 100%',
    weightsOver: (total: number) => `${total}%（超過 100%）`,
    weightsUnder: (total: number) => `已分配 ${total}% / 100%`,
    weightsWhatIfBtn: '比重及目標模擬',
    targetLabel: (letter: string) => `目標（${letter}）：`,
    targetInputAria: (code: string) => `${code} 的目標百分比`,
    peekAssignmentsTitle: (code: string) => `檢視 ${code} 的未完成功課（按最近截止日期排序）`,
    peekExamsTitle: (code: string) => `檢視 ${code} 的即將測驗及考試（按最近日期排序）`,
  },

  assignments: {
    title: '功課及專題',
    activeCount: (count: number) => `${count} 份進行中`,
    syncDeadlinesMobile: '同步截止日',
    syncDeadlinesDesktop: '同步截止日期至 Google 日曆',
    syncDeadlinesTitle: '自動加入 1 星期、3 日及 1 日前 Google 日曆提醒',
    addBtn: '新增功課',
    searchMobile: '搜尋功課或科目...',
    searchDesktop: '篩選功課或科目...',
    filtersBtn: (count: number) => `篩選${count > 0 ? ` (${count})` : ''}`,
    allUrgencies: '全部緊急度',
    urgencyOption: (u: string) => `緊急度：${u}`,
    allStatuses: '全部狀態',
    inlineHint: '可直接點擊表格內的「比重」或「分數 / 滿分」進行即時編輯。',
    empty: '找不到符合條件的功課或專題。',
    dueLabel: (date: string) => `截止：${date}`,
    postedLabel: (date: string) => `發布：${date}`,
    colTitle: '功課 / 專題',
    colType: '類型',
    colSubject: '科目',
    colPostDate: '發布日期',
    colDueDate: '截止日期',
    colTimeRemaining: '剩餘時間',
    colUrgency: '緊急度',
    colStatus: '狀態',
    colWeight: '比重',
    colScore: '分數',
    colCalendar: '日曆',
    gcalSynced: '已同步',
    gcalUpdate: '更新',
    gcalAdd: '日曆',
    gcalTitle: '新增或更新至 Google 日曆（附 1 星期、3 日及 1 日前提醒）',
    openInGcal: '在 Google 日曆中開啟',
    openInGcalAria: (title: string) => `在 Google 日曆中開啟 ${title}`,
    syncItemAria: (title: string) => `將 ${title} 同步至 Google 日曆`,
    editAria: (title: string) => `編輯 ${title}`,
    deleteAria: (title: string) => `刪除 ${title}`,
    statusAria: (title: string) => `${title} 的狀態`,
    urgencyAria: (title: string) => `${title} 的緊急度`,
    weightAria: (title: string) => `${title} 的分數比重`,
    earnedAria: (title: string) => `${title} 的取得分數`,
    maxAria: (title: string) => `${title} 的滿分`,
  },

  exams: {
    title: '測驗及考試',
    upcomingCount: (count: number) => `${count} 場即將進行`,
    addBtn: '新增測驗 / 考試',
    inlineHint: '支援自訂滿分（例如 18/20 或 45/50），並與科目比重同步計算。',
    empty: '暫未安排任何測驗或考試。',
    colTitle: '評核名稱',
    colCategory: '類別',
    colSubject: '科目',
    colDateTime: '考試日期及時間',
    colVenue: '地點',
    colCountdown: '倒數',
    colStatus: '狀態',
    colWeight: '比重',
    colScore: '分數',
    statusAria: (title: string) => `${title} 的狀態`,
    weightAria: (title: string) => `${title} 的分數比重`,
    earnedAria: (title: string) => `${title} 的取得分數`,
    maxAria: (title: string) => `${title} 的滿分`,
    editAria: (title: string) => `編輯 ${title}`,
    deleteAria: (title: string) => `刪除 ${title}`,
  },

  timetable: {
    title: '學期課堂時間表',
    gcalBadgeChanged: (linked: number, total: number, changed: number) =>
      `${linked}/${total} 已連結 · ${changed} 項已變更`,
    gcalBadgeSynced: (linked: number, total: number) => `${linked}/${total} 已同步 Google 日曆`,
    gcalBadgeTitle: '與 Google 日曆雙向同步（名稱、地點、時間及詳情）',
    syncMobile: '同步日曆',
    twoWaySyncMobile: '雙向同步',
    twoWaySyncDesktop: '雙向同步 Google 日曆',
    syncBtnTitle: '拉取 Google 日曆上的改動並推送本地變更',
    mobileViewAria: '手機時間表檢視',
    desktopViewAria: '時間表檢視模式',
    dayCards: '按日卡片',
    fullGrid: '完整課表',
    grid: '課表',
    list: '清單',
    filterByDayAria: '按星期篩選',
    allDays: (count: number) => `全部 (${count})`,
    emptyAll: '尚未安排課堂。新增或編輯科目以設定每週上課時間及地點。',
    emptyDay: (dayLabel: string) => `${dayLabel} 暫無課堂。`,
    badgeSynced: '已同步',
    badgeChanged: '待同步',
    timeHeader: '時間',
    colDay: '星期',
    colTime: '時間',
    colSubject: '科目',
    colSession: '類型',
    colVenue: '地點',
    colGcal: 'Google 日曆',
    listSynced: '已同步',
    listNeedsSync: '需要同步',
    listAddToGcal: '加入日曆',
    syncSlotTitle: '與 Google 日曆雙向同步此課堂',
    syncSlotAria: (code: string) => `與 Google 日曆同步 ${code}`,
    editSlotAria: (code: string) => `編輯 ${code} 時間表`,
    deleteSlotAria: (code: string) => `刪除 ${code} 課堂`,
    slotTitleTooltip: (
      code: string,
      title: string,
      start: string,
      end: string,
      venue: string,
      syncNote: string,
    ) => `${code} — ${title}（${start}–${end}，地點：${venue}）${syncNote}。點擊編輯科目及時間表。`,
    slotTooltipSynced: ' · 已同步 Google 日曆',
    slotTooltipPending: ' · 有本地變更待同步至 Google 日曆',
    pendingGcalAria: '待同步至 Google 日曆',
    syncedGcalAria: '已與 Google 日曆同步',
  },

  calendar: {
    title: '截止及活動日曆',
    subtitle: '功課截止日期、考試、活動及實習申請截止日',
    exportIcsDesktop: '匯出 .ics 日曆',
    exportIcsMobile: '.ics',
    addActivity: '新增活動',
    prevMonthAria: '上一個月',
    nextMonthAria: '下一個月',
    legendTask: '功課',
    legendExam: '考試',
    legendActivity: '活動',
    legendCareer: '求職',
    moreCount: (count: number) => `另外 ${count} 項`,
    agendaTitle: (date: string) => `${date} 截止及已排定事項`,
    agendaEmpty: '當天沒有截止日期或活動。',
    metaAssignment: (workType: string, weight: number) =>
      `功課截止（${workType}）· 比重 ${weight}%`,
    metaInternship: (stageLabel: string) => `申請截止 · 階段：${stageLabel}`,
    editAria: (title: string) => `編輯 ${title}`,
    deleteAria: (title: string) => `刪除 ${title}`,
  },

  internships: {
    titleMobile: '實習及求職',
    titleDesktop: '實習及求職申請追蹤',
    trackedCount: (count: number) => `共 ${count} 項`,
    searchPlaceholder: '搜尋公司或職位...',
    viewAria: '實習追蹤檢視',
    kanban: '看板',
    table: '表格',
    addBtn: '新增申請',
    stageFilterAria: '按階段篩選申請',
    activeStagePill: (count: number) => `進行中 (${count})`,
    emptyMobile: '此階段暫無申請紀錄。',
    emptyTable: '尚未追蹤任何實習或求職申請。',
    openPostingTitle: '開啟申請網址',
    duePrefix: (date: string) => `截止：${date}`,
    appliedPrefix: (date: string) => `申請日：${date}`,
    moveStage: '移動階段',
    addInStageAria: (stage: string) => `在「${stage}」新增申請`,
    moveStageAria: (company: string) => `變更 ${company} 的階段`,
    stageAria: (company: string) => `${company} 的階段`,
    editAria: (company: string) => `編輯 ${company}`,
    deleteAria: (company: string) => `刪除 ${company}`,
    colCompany: '公司',
    colRole: '職位',
    colLocation: '地點',
    colStage: '階段',
    colDeadline: '截止日期',
    colAppliedOn: '申請日期',
    colNotes: '備註',
    colLink: '連結',
  },

  peek: {
    closeAria: '關閉科目視窗',
    subtitleAssignments: '顯示所有未完成功課及專題，按最近截止日期排序。',
    subtitleExams: '顯示所有即將進行的測驗及考試，按最近日期排序。',
    tabsAria: '科目項目檢視',
    openAssignmentsTab: (count: number) => `未完成功課 (${count})`,
    upcomingExamsTab: (count: number) => `即將考試 (${count})`,
    reminderNotePrefix: '同步至日曆會於每項截止前自動加上 ',
    reminderNoteBold: '1 星期、3 日及 1 日',
    reminderNoteSuffix: ' 的彈出提醒。',
    syncAllOpenBtn: '將未完成功課加入 Google 日曆',
    addAssignmentBtn: '新增功課',
    emptyAssignments: (code: string) => `${code} 目前沒有未完成功課，全部已處理！`,
    colAsgTitle: '功課 / 專題',
    colType: '類型',
    colDueDate: '截止日期',
    colCountdown: '倒數',
    colUrgency: '緊急度',
    colStatus: '狀態',
    colWeight: '比重',
    colGcal: 'Google 日曆',
    addReminderBtn: '加入 (1週·3日·1日)',
    syncedBtn: '已同步',
    updateBtn: '更新',
    syncBtnTitle: '新增或更新至 Google 日曆（附 1 星期、3 日及 1 日前提醒）',
    examsNotePrefix: '顯示 ',
    examsNoteSuffix: ' 所有未完成的小測、測驗、期中考及期末考。',
    addExamBtn: '新增測驗 / 考試',
    emptyExams: (code: string) => `${code} 目前沒有即將測驗或考試。`,
    colExamTitle: '評核名稱',
    colCategory: '類別',
    colDateTime: '日期及時間',
    colVenue: '地點',
  },

  gcal: {
    defaultConfirmLabel: '確認同步',
    cancelAria: '取消日曆同步',
    targetPrimary: '目標：主要 Google 日曆',
    reminderBanner: '包含提醒：截止前 1 星期、3 日及 1 日前彈出通知',
    errorTitle: '未能完成 Google 日曆同步',
    openTabToAuthorize: '於瀏覽器分頁開啟並授權',
    authorizeAndAction: (action: string) => `授權並${action}`,
    sessionExpiredWarning:
      'Google 日曆授權已過期，請再次點擊「雙向同步 Google 日曆」以重新授權。',
    notConfigured: '此部署尚未設定 Google 日曆授權。',
    popupBlocked:
      '目前視窗無法完成 Google 授權彈窗。請在獨立瀏覽器分頁開啟 StudyDesk 以授權 Google 日曆。',
    genericError: '未能與 Google 日曆同步，請再試一次。',
    dueDetail: (date: string, time: string, weight: number) =>
      `截止：${date} ${time} · 比重 ${weight}%`,
    dueOnlySubtitle: (date: string, time: string) => `截止：${date} ${time}`,
    syncedAssignmentsMsg: (count: number) =>
      `已將 ${count} 份功課截止日期同步至 Google 日曆，並附 1 星期、3 日及 1 日前提醒。`,
    addAssignmentsTitle: '將功課截止日期加入 Google 日曆',
    addAssignmentsDesc:
      '以下每項截止日期將於你的主要 Google 日曆建立或更新，並附截止前提醒。',
    confirmSyncSingleDeadline: '確認並同步截止日',
    confirmSyncMultipleDeadlines: (count: number) => `確認並同步 (${count} 項)`,
    removedAssignmentsMsg: (count: number) =>
      `已從 Google 日曆移除 ${count} 個已刪除的功課活動。`,
    removeAssignmentTitle: '從 Google 日曆移除功課活動？',
    removeAssignmentDesc:
      '你刪除了一份已連結至 Google 日曆的功課，請確認是否同時刪除對應的提醒活動。',
    deleteFromCalendarBtn: '從日曆刪除',
    linkedDeadlineFallback: '已連結的 Google 日曆截止提醒活動',
    repeatsWeeklySuffix: (detail: string) => `${detail} · 每週重複`,
    updatesSyncedSuffix: (detail: string) => `${detail} · 更新已同步內容`,
    removeRecurringFallback: '移除已連結的每週課堂重複活動',
    slotDetailPreview: (day: string, start: string, end: string, venue: string) =>
      `${day} ${start}–${end} · 地點：${venue}`,
    slotCheckBothDirections: (day: string, start: string, end: string, venue: string) =>
      `${day} ${start}–${end} · 地點：${venue} · 檢查並雙向同步`,
    syncedSessionsMsg: (count: number) =>
      `已將 ${count} 堂課同步至 Google 日曆。`,
    removedSeriesMsg: (count: number) =>
      `已從 Google 日曆移除 ${count} 個每週課堂重複系列。`,
    upToDate: 'Google 日曆與你的課堂時間表已保持最新同步。',
    twoWaySyncTitle: '雙向同步時間表與 Google 日曆',
    twoWaySyncDesc:
      '將課程名稱、地點、時間、星期、類型、講師及備註與你的主要 Google 日曆雙向同步。任何一方修改都會保持一致。',
    pushUpdatesTitle: '推送時間表更新至 Google 日曆',
    pushUpdatesDescPulled: (count: number) =>
      `已從 Google 日曆拉取 ${count} 項更新。請確認是否同步其餘本地課堂。`,
    pushUpdatesDescDefault:
      '請確認於你的主要 Google 日曆建立或更新以下每週重複課堂。',
    removeDeletedClassTitle: '從 Google 日曆移除已刪除課堂？',
    removeDeletedClassDesc:
      '此課堂已連結至 Google 日曆。請確認是否同時刪除對應的每週重複系列。',
    syncSubjectChangesTitle: (code: string) =>
      `將 ${code} 的時間表變更同步至 Google 日曆？`,
    syncSubjectChangesDesc:
      '你更新的課程名稱、地點、時間或詳情與已連結的 Google 日曆活動不同。請確認是否推送更新。',
    syncChangesBtn: '同步變更',
    removeDeletedSubjectTitle: '從 Google 日曆移除已刪除科目的課堂？',
    removeDeletedSubjectDesc: '請確認是否刪除已移除科目的每週重複 Google 日曆系列。',
  },

  modals: {
    subject: {
      editTitle: '編輯科目及上課時間表',
      addTitle: '新增科目及上課時間表',
      code: '科目代碼 *',
      credits: '學分',
      name: '科目名稱 *',
      instructor: '講師',
      targetGrade: '目標成績 (%)',
      semester: '學期',
      notes: '課程備註',
      colorTag: '標籤顏色',
      slotsHeading: '每週上課時段及地點',
      slotsHelp: '在此新增的課堂會自動顯示於「週一至週日」學期課堂時間表。',
      addSession: '新增課堂時段',
      noSessions:
        '此科目暫未設定每週課堂（例如網課 / 自學）。點擊「新增課堂時段」即可新增講課、導修或實驗課。',
      colSession: '類型',
      colDay: '星期',
      colStart: '開始時間',
      colEnd: '結束時間',
      colVenue: '地點 / 課室',
      invalidTimeHeading: '課堂時間範圍無效',
      invalidTimeMsg: (index: number, day: string, end: string, start: string) =>
        `第 ${index} 堂（${day}）：結束時間（${end || '—'}）必須遲於開始時間（${start || '—'}）。`,
      conflictHeading: '偵測到課堂時間衝突',
      allowOverlapLabel: '仍然儲存，並於時間表並排顯示重疊的課堂',
      overlapRequiredHint: '請調整課堂時間，或勾選上方確認方塊後再儲存。',
      deleteSubject: '刪除科目',
      saveEdit: '儲存科目及時間表',
      saveCreate: '建立科目及時間表',
      sessionTypeAria: (n: number) => `第 ${n} 堂類型`,
      sessionDayAria: (n: number) => `第 ${n} 堂星期`,
      sessionStartAria: (n: number) => `第 ${n} 堂開始時間`,
      sessionEndAria: (n: number) => `第 ${n} 堂結束時間`,
      sessionVenueAria: (n: number) => `第 ${n} 堂地點`,
      removeSessionAria: (n: number) => `移除第 ${n} 堂`,
    },

    assignment: {
      editTitle: '編輯功課 / 專題',
      addTitle: '新增功課 / 專題',
      collabMode: '合作模式',
      individual: '個人功課',
      group: '小組專題',
      title: '功課 / 專題名稱 *',
      subject: '科目',
      urgency: '緊急度',
      postDate: '發布日期',
      dueDate: '截止日期 *',
      dueTimeAria: '功課截止時間',
      status: '狀態',
      scoreWeight: '科目分數比重 (%)',
      earnedScore: '取得分數（選填）',
      maxPoints: '滿分（例如 20、50、100）',
      over100Msg: (pct: number) => `此科目的總比重將會達到 ${pct}%（超過 100%）。`,
      confirmOver100: '確認儲存超過 100% 的科目總比重（包含額外加分）',
      saveEdit: '儲存變更',
      saveCreate: '新增功課',
    },

    exam: {
      editTitle: '編輯測驗 / 考試',
      addTitle: '新增測驗 / 考試',
      title: '測驗 / 考試名稱 *',
      subject: '科目',
      category: '評核類別',
      date: '日期 *',
      startTime: '開始時間',
      venue: '地點 / 試場',
      status: '狀態',
      scoreWeight: '分數比重 (%)',
      earnedScore: '取得分數（選填）',
      maxPoints: '滿分（例如 20、50、100）',
      over100Msg: (pct: number) => `此科目的總比重將會達到 ${pct}%（超過 100%）。`,
      confirmOver100: '確認儲存超過 100% 的科目總比重（包含額外加分）',
      saveEdit: '儲存變更',
      saveCreate: '新增測驗 / 考試',
    },

    activity: {
      editTitle: '編輯活動 / 重要日程',
      addTitle: '新增活動 / 重要日程',
      title: '活動 / 里程碑名稱 *',
      category: '類別',
      date: '日期 *',
      time: '時間',
      location: '地點',
      saveEdit: '儲存活動',
      saveCreate: '加入日曆',
    },

    internship: {
      editTitle: '編輯申請',
      addTitle: '新增實習 / 求職申請',
      company: '公司 *',
      role: '職位 / 計劃 *',
      stage: '申請階段',
      location: '地點',
      deadline: '申請 / 下一步截止日期',
      appliedDate: '申請日期',
      portalUrl: '申請網站連結',
      notes: '備註 / 面試進度',
      saveEdit: '儲存申請',
      saveCreate: '新增申請',
    },

    weights: {
      title: '分數比重、自訂滿分及「目標假設」成績模擬器',
      noSubjects: '尚未新增科目。請先點擊「新增科目」以管理分數比重。',
      subjectLabel: '科目：',
      totalWeight: (total: number) => `總比重：${total}% / 100%`,
      actualWithGrade: (pct: string, letter: string) => `實際：${pct}% (${letter})`,
      actualNoGrade: '實際：暫無已評分項目',
      whatIfWithGrade: (pct: string, letter: string) => `模擬：${pct}% (${letter})`,
      targetCalcTitle: '目標成績計算機：',
      goalLabel: '目標 (%)：',
      colAssessment: '評核項目',
      colKind: '類型',
      colWeight: '比重 (%)',
      colActual: '實際分數 / 滿分',
      colWhatIf: '模擬分數',
      colWeightedPts: '加權得分',
      emptyAssessments: '此科目尚未連結任何功課、測驗或考試。',
      assignmentKind: (workType: string) => `功課（${workType}）`,
      over100Heading: '科目總比重超過 100%',
      over100Suffix: '——總比重必須 ≤ 100%，或在下方明確確認後才可儲存。',
      confirmOver100: '確認儲存超過 100% 的科目分數比重（允許額外加分）',
      saveBtn: '儲存比重及分數',
      weightAria: (title: string) => `${title} 的比重`,
      actualAria: (title: string) => `${title} 的實際分數`,
      maxAria: (title: string) => `${title} 的滿分`,
      whatIfAria: (title: string) => `${title} 的模擬分數`,
    },
  },

  settings: {
    title: '設定',
    languageHeading: '介面語言',
    languageDesc: '在 English 與 繁體中文 之間切換 StudyDesk 介面語言。',
    languageAria: '介面語言',
    languageFeedbackZh: '已切換介面語言至繁體中文。',
    languageFeedbackEn: 'Interface language switched to English.',
    googleSyncHeading: 'Google 帳戶同步',
    googleSyncSignedIn: (email: string, status: string) =>
      `已登入帳戶：${email} · ${status}`,
    googleSyncSignedOut:
      '使用 Google 登入，讓你的學期、成績及實習進度在 MacBook、Windows 桌面及任何瀏覽器之間自動同步。',
    gpaHeading: 'GPA 計分制（4.0 或 4.3）',
    gpaDesc: '選擇你院校採用的計分制，用於計算學期 GPA、累積 cGPA 及目標模擬。',
    gpaScaleAria: 'GPA 計分制',
    gpa40: '4.0 制（A = 4.0）',
    gpa43: '4.3 制（A+ = 4.3）',
    gpaFeedback: (scale: string, top: string) => `已將 GPA 計分制設為 ${scale}（${top}）。`,
    workspaceName: '工作區名稱',
    activeSemesterTitle: '目前學期名稱',
    semestersHeading: (count: number) => `學期管理與封存 (${count})`,
    coursesCount: (count: number) => `${count} 科`,
    switchBtn: '切換',
    renameBtn: '改名',
    renameInputAria: (title: string) => `${title} 的新名稱`,
    renameAria: (title: string) => `更改 ${title} 名稱`,
    deleteAria: (title: string) => `刪除 ${title}`,
    renamedFeedback: (title: string) => `已將學期名稱更改為「${title}」。`,
    newTermPlaceholder: '新學期名稱（例如：2027 春季 / 2627 S2）',
    addSemesterBtn: '新增學期',
    createdFeedback: (title: string) => `已建立並切換至「${title}」。`,
    exportsHeading: '匯出與 JSON 備份',
    exportsDesc:
      '將學期課表及截止日期匯出為 .ics 日曆、將目前頁面匯出為 PDF，或備份／還原工作區 JSON 檔案。',
    exportIcs: '匯出 .ics 日曆',
    exportedIcsFeedback: '已匯出 .ics 日曆檔案。',
    exportPdf: '匯出頁面為 PDF',
    exportingPdf: '匯出 PDF 中...',
    exportedPdfFeedback: '已將目前頁面匯出為 PDF。',
    presetsHeading: '學期範本與重設',
    presetsDesc: '載入 2627 S1 學期規劃或示範學期，或隨時清空工作區資料。',
    load2627S1: '載入 2627 S1 學期規劃',
    load2627S1Feedback: '已載入 2627 S1 的科目、時間表、功課、考試及實習資料。',
    loadSample: '載入示範學期',
    loadSampleFeedback: '已載入示範學期的科目、課表、評核及實習資料。',
    exportJson: '匯出 JSON 備份',
    exportedJsonFeedback: '已匯出 JSON 備份檔。',
    importJson: '匯入 JSON 備份',
    importInvalidFeedback: '備份格式無效：缺少必要的學業資料欄位。',
    importSuccessFeedback: '已成功從 JSON 備份還原工作區！',
    importParseErrorFeedback: '未能解析 JSON 備份檔。',
    clearAll: '清除全部資料',
    clearAllFeedback: '已清空工作區資料。',
    saveSettings: '儲存設定',
  },
};

export const TRANSLATIONS: Record<Language, TranslationDict> = {
  en,
  'zh-HK': zhHK,
};

const DAY_ZH_FULL: Record<DayOfWeek, string> = {
  Mon: '週一',
  Tue: '週二',
  Wed: '週三',
  Thu: '週四',
  Fri: '週五',
  Sat: '週六',
  Sun: '週日',
};

const DAY_ZH_SHORT: Record<DayOfWeek, string> = {
  Mon: '一',
  Tue: '二',
  Wed: '三',
  Thu: '四',
  Fri: '五',
  Sat: '六',
  Sun: '日',
};

export function formatDayOfWeek(
  day: DayOfWeek,
  lang: Language,
  short = false,
): string {
  if (lang === 'zh-HK') {
    return short ? DAY_ZH_SHORT[day] : DAY_ZH_FULL[day];
  }
  return short ? day.charAt(0) : day;
}

const SESSION_ZH: Record<TimetableSlot['sessionType'], string> = {
  Lecture: '講課',
  Tutorial: '導修',
  Lab: '實驗',
  Seminar: '研討課',
};

export function formatSessionType(
  type: TimetableSlot['sessionType'],
  lang: Language,
): string {
  return lang === 'zh-HK' ? SESSION_ZH[type] : type;
}

export function formatWorkType(
  type: AssignmentWorkType,
  lang: Language,
  full = false,
): string {
  if (lang === 'zh-HK') {
    if (type === 'Group') return full ? '小組專題' : '小組';
    return full ? '個人功課' : '個人';
  }
  if (full) {
    return type === 'Group' ? 'Group Project' : 'Individual Assignment';
  }
  return type;
}

const URGENCY_ZH: Record<UrgencyLevel, string> = {
  Low: '低',
  Medium: '中',
  High: '高',
};

export function formatUrgency(u: UrgencyLevel, lang: Language): string {
  return lang === 'zh-HK' ? URGENCY_ZH[u] : u;
}

const ASSIGNMENT_STATUS_ZH: Record<AssignmentStatus, string> = {
  'Not Started': '未開始',
  'In Progress': '進行中',
  Review: '檢查中',
  Submitted: '已提交',
};

export function formatAssignmentStatus(
  st: AssignmentStatus,
  lang: Language,
): string {
  return lang === 'zh-HK' ? ASSIGNMENT_STATUS_ZH[st] : st;
}

const EXAM_TYPE_ZH: Record<ExamType, string> = {
  Quiz: '小測',
  Test: '測驗',
  Midterm: '期中考',
  'Final Exam': '期末考',
};

export function formatExamType(t: ExamType, lang: Language): string {
  return lang === 'zh-HK' ? EXAM_TYPE_ZH[t] : t;
}

const EXAM_STATUS_ZH: Record<ExamStatus, string> = {
  Upcoming: '即將進行',
  Studying: '溫習中',
  Completed: '已完成',
};

export function formatExamStatus(st: ExamStatus, lang: Language): string {
  return lang === 'zh-HK' ? EXAM_STATUS_ZH[st] : st;
}

const ACTIVITY_CAT_ZH: Record<ActivityCategory, string> = {
  'Club / Society': '學會 / 社團',
  'Academic Milestone': '學術重要日程',
  Workshop: '工作坊',
  'Career Event': '就業活動',
  Personal: '個人事項',
};

export function formatActivityCategory(
  cat: ActivityCategory,
  lang: Language,
): string {
  return lang === 'zh-HK' ? ACTIVITY_CAT_ZH[cat] : cat;
}

const INTERNSHIP_STAGE_EN: Record<InternshipStage, string> = {
  Saved: 'Saved',
  Applied: 'Applied',
  OA: 'Online Assessment (OA)',
  Interview: 'Interview',
  Offer: 'Offer',
  Archived: 'Archived',
};

const INTERNSHIP_STAGE_ZH: Record<InternshipStage, string> = {
  Saved: '已收藏',
  Applied: '已申請',
  OA: '網上筆試 (OA)',
  Interview: '面試',
  Offer: '錄取 (Offer)',
  Archived: '已封存',
};

export function formatInternshipStage(
  stage: InternshipStage,
  lang: Language,
  compact = false,
): string {
  if (lang === 'zh-HK') {
    if (compact && stage === 'OA') return '筆試 (OA)';
    return INTERNSHIP_STAGE_ZH[stage];
  }
  if (compact && stage === 'OA') return 'OA';
  return INTERNSHIP_STAGE_EN[stage];
}

const COLOR_TAG_ZH: Record<Subject['colorTag'], string> = {
  sage: '鼠尾草綠',
  amber: '琥珀黃',
  slate: '岩灰藍',
  terracotta: '赤陶紅',
  teal: '青碧色',
  ochre: '赭石金',
};

export function formatColorTag(
  tag: Subject['colorTag'],
  lang: Language,
): string {
  return lang === 'zh-HK' ? COLOR_TAG_ZH[tag] : tag;
}

export function formatCalendarEntryKind(
  kind: 'assignment' | 'exam' | 'activity' | 'internship',
  lang: Language,
): string {
  if (lang === 'zh-HK') {
    switch (kind) {
      case 'assignment':
        return '功課';
      case 'exam':
        return '考試';
      case 'activity':
        return '活動';
      case 'internship':
        return '求職';
    }
  }
  return kind;
}

export function formatCalendarConfirmAction(
  action: 'Create' | 'Update' | 'Delete' | 'Pull',
  lang: Language,
): string {
  if (lang === 'zh-HK') {
    switch (action) {
      case 'Create':
        return '新增';
      case 'Update':
        return '更新';
      case 'Delete':
        return '刪除';
      case 'Pull':
        return '同步拉取';
    }
  }
  return action;
}

export function formatCreditsCount(count: number, lang: Language): string {
  if (lang === 'zh-HK') return `${count} 學分`;
  return `${count} ${count === 1 ? 'credit' : 'credits'}`;
}

export function formatCoursesCount(count: number, lang: Language): string {
  if (lang === 'zh-HK') return `${count} 科`;
  return `${count} ${count === 1 ? 'course' : 'courses'}`;
}

export function formatTermsCount(count: number, lang: Language): string {
  if (lang === 'zh-HK') return `${count} 個學期`;
  return `${count} ${count === 1 ? 'term' : 'terms'}`;
}

export function formatWeeklySessionsCount(count: number, lang: Language): string {
  if (lang === 'zh-HK') return `每週 ${count} 堂課`;
  return `${count} ${count === 1 ? 'weekly session' : 'weekly sessions'}`;
}

export function formatOpenAssignmentsCount(count: number, lang: Language): string {
  if (lang === 'zh-HK') return `${count} 份未完成功課`;
  return `${count} ${count === 1 ? 'open assignment' : 'open assignments'}`;
}

export function formatUpcomingExamsCount(count: number, lang: Language): string {
  if (lang === 'zh-HK') return `${count} 場即將考試`;
  return `${count} ${count === 1 ? 'upcoming exam' : 'upcoming exams'}`;
}

export function formatCalendarEventsCount(count: number, lang: Language): string {
  if (lang === 'zh-HK') return `${count} 個 Google 日曆活動`;
  return `${count} ${count === 1 ? 'Google Calendar event' : 'Google Calendar events'}`;
}
