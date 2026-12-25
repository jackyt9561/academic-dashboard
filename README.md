# StudyDesk — Academic & Career Workspace

A Notion-inspired, static client-side academic study and internship management dashboard built with **React + TypeScript + Vite**.

## Features

- **All-in-One Overview & Collapsible Sidebar**: View everything together on a unified overview or focus on individual database tabs, with a `#B5C99A` book badge and a pill-shaped sidebar edge toggle (click or drag left/right to hide and expand).
- **Full-Page PDF Reference Export**: Export any view (including the full multi-section All-in-One Overview) into a paginated A4 PDF reference sheet (`Export PDF`).
- **Subjects Gallery & Integrated Weekly Class Schedule**:
  - Add or edit a subject along with its weekly class sessions (Lecture, Tutorial, Lab, Seminar), days, start/end times, and venues in a single modal.
  - Course cards display credits, instructor, weekly schedule & venues, open assignment/exam counts, **current weighted grade average (%)**, and **100% score weight allocation checks**.
- **Semester Class Timetable**:
  - Automatically reflects every subject's class time slots and venues in both a weekly grid view (`08:00–20:00`) and a sortable list view. Clicking any class block opens its subject & schedule editor directly.
- **Assignments & Projects Database**:
  - Supports **Individual** and **Group** tags, **Post Date**, **Push Date (Official Submission Deadline)**, live **Time Remaining** countdowns, **Urgency** (`Low`, `Medium`, `High`), **Status**, inline **Score Weight (%)**, and inline **Earned Score**.
- **Tests & Exams Database**:
  - Tracks quizzes, midterms, and final exams with dates, times, venues, countdowns, score weights (%), and earned scores.
- **Unified Score Weights & Grades Manager**:
  - Adjust weights and earned scores across all assignments, tests, and exams for any subject in one view while verifying weights sum to `100%`.
- **Deadlines & Activities Calendar**:
  - Monthly due-date calendar dedicated to assignment push dates, test/exam dates, campus/academic activities, and internship deadlines (separate from the repeating class timetable).
- **Internship & Job Application Tracker**:
  - Switch seamlessly between a **Kanban Pipeline** (`Saved` → `Applied` → `OA` → `Interview` → `Offer`) and a **Table Database** view.
- **Local Privacy & Portable JSON Backup**:
  - Everything saves automatically in browser `localStorage` with 1-click **Export JSON** / **Import JSON** backup.

## Local Development

```bash
npm install
npm run dev
```

## GitHub Pages Deployment

This repository includes [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) and `base: './'` in `vite.config.ts` so every push to `main` automatically builds and deploys to GitHub Pages.
