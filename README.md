# CampusOS — The Intelligent Campus Ecosystem

**One Campus. Connected People. Smarter Decisions.**

CampusOS is a unified campus operating platform built for students, faculty, and college administrators. It brings academic management, issue/request triage, campus communication, and operational analytics into one cohesive workspace powered by a deterministic Campus Intelligence Engine.

---

## Problem Statement

Colleges frequently rely on disconnected portals, spreadsheets, emails, and messaging threads to handle academic tracking, maintenance issues, faculty coordination, announcements, and administrative approvals. This fragmentation creates information silos, slow issue resolution, missed deadlines, and minimal visibility into recurring campus bottlenecks.

## Proposed Solution

CampusOS unifies essential campus operations into role-tailored workspaces backed by a shared data model and a deterministic **Signal → Understand → Act → Learn** intelligence workflow:

1. **Role-Specific Workspaces** with centralized permission checks for Students, Faculty, and Administration.
2. **Campus Desk** for end-to-end issue reporting, weighted priority scoring, department recommendations, duplicate detection, and resolution tracking.
3. **Academic Management** with timetables, exam schedules, live attendance registers, low-attendance alerts, and a target attendance recovery calculator.
4. **Campus Connect** for announcements, workshops, hackathons, club activities, bookmarking, and interest registration.
5. **Campus AI Assistant** querying actual in-app records to answer role-scoped operational and academic questions.

## Target Users

- **Students**: Track attendance and target recovery classes, manage assignments and exam schedules, raise and monitor campus issues, bookmark/register for events, and query Campus AI.
- **Faculty**: Manage class schedules, mark daily student attendance, identify low-attendance students, publish assignments, handle authorized campus requests, and post announcements.
- **Administration**: Monitor campus-wide KPIs, triage critical and overdue requests, inspect department workloads, track recurring problem clusters, configure routing rules, and export/import data backups.

---

## Key Features

- **Demo Mode Role Switcher**: Instantly explore Student, Faculty, and Admin workspaces with centralized role-based permission enforcement (`src/services/permissions.ts`).
- **Campus Desk**: Full request lifecycle (`Reported → Assigned → In Progress → Resolved`), activity history, resolution notes, live scoring preview, and duplicate similarity matching.
- **Academic & Attendance Engine**: Interactive attendance register, subject-wise breakdown, Recharts trend graphs, and consecutive future-class recovery calculator:
  $$\text{Required Classes} = \left\lceil \frac{\text{target} \times \text{total} - \text{attended}}{1 - \text{target}} \right\rceil$$
- **Campus Connect**: Searchable announcements and categorized campus events with bookmarking and registration counters.
- **Notifications & Audit Trail**: Unread counters, role-targeted alerts triggered automatically on actions, and a chronological activity log.
- **Data Portability**: Versioned `localStorage` persistence with JSON Export, JSON Import validation, and Reset Demo Data confirmation.

---

## Campus Intelligence Engine

CampusOS implements a deterministic **SIGNAL → UNDERSTAND → ACT → LEARN** pipeline in `src/services/intelligenceEngine.ts` that runs reliably without requiring an external LLM API key:

- **SIGNAL**: Captures structured request metadata (category, location, people affected, safety impact, operational disruption, creation timestamp).
- **UNDERSTAND**: Calculates a live 0–100 priority score, updates waiting-time weight continuously from `createdAt`, and runs normalized token/location similarity checks for possible duplicates (without auto-rejecting).
- **ACT**: Recommends the best-fit service department using editable category + keyword matching rules.
- **LEARN**: Computes live analytics from actual records—top categories, affected campus buildings, department workloads, overdue SLA tickets, average resolution times, and recurring location-category clusters.

### Priority Scoring Formula

Each factor is normalized to a `0–100` scale before computing the weighted score:

$$\text{Priority Score} = (\text{Safety} \times 0.40) + (\text{Affected People} \times 0.25) + (\text{Operational Disruption} \times 0.20) + (\text{Waiting Time} \times 0.15)$$

| Score Range | Priority Level |
| :--- | :--- |
| `80 – 100` | Critical |
| `60 – 79` | High |
| `35 – 59` | Medium |
| `0 – 34` | Low |

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite
- **Styling**: Tailwind CSS v4 (`#07111F` dark navy canvas, `#22D3EE` cyan accent, Plus Jakarta Sans / DM Sans / JetBrains Mono)
- **Icons & Charts**: Lucide React, Recharts
- **Persistence**: `localStorage` via `CampusStorageAdapter` (`src/services/dataService.ts`), designed for straightforward replacement with Supabase

---

## Architecture Overview

```text
src/
├── types/campus.ts                  # Strongly typed domain interfaces
├── data/seedData.ts                 # Realistic Indian college demo dataset (20 students, 5 faculty, 6 depts, 20 requests, 15 assignments)
├── services/
│   ├── intelligenceEngine.ts        # Scoring, department routing, duplicate detection, analytics
│   ├── academicCalculator.ts        # Attendance summaries, trends & target recovery formula
│   ├── campusAiService.ts           # Deterministic role-aware data query assistant
│   ├── permissions.ts               # Centralized role capability & request access rules
│   └── dataService.ts               # Storage adapter, CRUD mutations, JSON export/import
└── components/
    ├── layout/AppShell.tsx          # Collapsible sidebar, global search, demo role switcher, notifications
    ├── dashboards/                  # StudentDashboard, FacultyDashboard, AdminDashboard
    ├── desk/CampusDeskView.tsx      # Full Campus Desk & live intelligence inspector
    ├── analytics/                   # IntelligenceAnalyticsView
    ├── academics/                   # AcademicsView, AttendanceView, AssignmentsView
    ├── connect/CampusConnectView.tsx# Announcements & Events hub
    ├── ai/CampusAiView.tsx          # Campus AI Assistant interface
    ├── directory/                   # DepartmentsView & PeopleView
    ├── notifications/               # Notifications & Activity History
    └── settings/                    # Thresholds, routing rules, JSON backup & reset
```

---

## Installation & Development Commands

```bash
# Install dependencies
npm install

# Start development server (port 3000)
npm run dev

# Type-check with TypeScript
npm run lint

# Build production bundle
npm run build
```

---

## Demo Mode & Limitations

- **Demo Mode Authentication**: The role switcher (`Student` / `Faculty` / `Admin`) is strictly for evaluation and demonstration. It does not perform cryptographic authentication.
- **Browser-Local Storage**: All changes are stored in the current browser's `localStorage` (`campusos_db_v1`). Cross-device synchronization and multi-user real-time collaboration require connecting a persistent backend (e.g., Supabase).
- **Sample Academic & Event Data**: Student profiles, attendance histories, announcements, and events are pre-seeded demo records labeled within the interface.

---

## Screenshots

- **Student Workspace**: Attendance KPI, recovery alerts, daily timetable, pending assignments, upcoming exams, and personal Campus Desk tracker.
- **Faculty Workspace**: Teaching schedule, attendance register, low-attendance student watchlist, and authorized request queue.
- **Admin Command Center**: Department workload charts, category breakdown, critical triage queue, recurring campus problems, and SLA monitoring.

*(Run `npm run dev` to explore all three live workspaces interactively.)*

---

## Future Improvements

- Swap `LocalStorageCampusAdapter` for a `SupabaseCampusAdapter` with Row-Level Security (RLS) policies and real institutional SSO authentication.
- Optional server-side Gemini API proxy route (`/api/ai`) for open-ended natural language summarization layered on top of verified database queries.
- Automated email/SMS escalation webhooks when critical Campus Desk tickets breach department SLAs.
