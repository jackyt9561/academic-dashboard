# StudyDesk — Academic & Career Workspace

A Notion-inspired, static client-side academic study and internship management dashboard built with **React + TypeScript + Vite**.

## Features

- **All-in-One Overview & Collapsible Sidebar**: View everything together on a unified overview or focus on individual tabs, with a `#B5C99A` book badge and a pill-shaped sidebar edge toggle (click or drag left/right to hide and expand).
- **Dedicated Mobile Phone View (`<= 768px`)**: Uncluttered single-row mobile top bar, 5-tab thumb-friendly bottom navigation dock, calm Mobile Overview digest, slide-up Quick Add & Tools sheet, spacious card layouts for tasks/exams/internships, Day Cards timetable, and dot-indicator calendar without losing any desktop capability.
- **Multi-Semester Switcher & Cumulative GPA (cGPA)**:
  - Manage multiple terms (e.g., `Fall 2026`, `Spring 2027`) from the sidebar or header switcher.
  - Toggle between **4.0** and **4.3** GPA scales with standard letter-grade cutoffs, displaying **Credit-Weighted Average (%)**, **Term GPA**, and **Cumulative GPA (cGPA)** across semesters.
- **One-Click "Load Sample Semester" Onboarding**:
  - Explore realistic sample courses, schedules, custom-point assessments, and internship cards immediately from an empty workspace, and clear sample data in one click.
- **Subjects Gallery, Schedule Validation & "What-If" Grade Simulator**:
  - Add or edit a subject along with its weekly class sessions (`Mon–Sun`), start/end times, and venues, with automatic `endTime <= startTime` validation and overlapping schedule detection.
  - Each Subject card and the unified **Weights & What-If** modal calculate exact required averages on remaining ungraded weight to hit a target grade and allow simulating hypothetical scores.
- **Semester Class Timetable (`Mon–Sun`)**:
  - Reflects every subject's weekly class time slots and venues in Grid (`08:00–21:00`) and List views, automatically packing overlapping sessions side-by-side.
- **Assignments & Projects / Tests & Exams (Custom Max Points)**:
  - Supports **Individual** and **Group** tags, **Post Date**, **Due Date**, live **Time Remaining** countdowns, **Urgency**, **Status**, inline **Score Weight (%)** (with `> 100%` over-allocation guard), and custom **Max Points** (e.g., `18/20`, `46/50`, `85/100`).
- **Deadlines & Activities Calendar + `.ics` Export**:
  - Monthly due-date calendar for assignment due dates, exams, editable activities, and application deadlines, plus 1-click **Export `.ics` Calendar** for Google Calendar / Apple Calendar.
- **Google Account Cloud Sync Across Devices**:
  - Sign in with Google (`Sign in with Google`) to sync your semesters, subjects, timetable, grades, activities, and internship tracker in real time across your MacBook, Windows Desktop, and any browser under private per-owner Firestore security rules.
  - Includes 1-click **Load 2627 S1 Planner** and **Load Sample Semester** presets alongside portable **Export / Import JSON** backups.
- **Full-Page PDF Reference & Portable JSON Backup**:
  - Export any view into a paginated A4 PDF reference sheet (`Export PDF`), with real-time account sync and 1-click **Export / Import JSON** backups.

## Local Development

```bash
npm install
npm run dev
```

## GitHub Pages Deployment

This repository includes [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) and `base: './'` in `vite.config.ts` so every push to `main` automatically builds and deploys to GitHub Pages.
