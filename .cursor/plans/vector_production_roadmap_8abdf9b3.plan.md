---
name: Vector production roadmap
overview: Vector is a React 19 + Vite 8 SPA served by an Express server, with Firebase Auth and a Drizzle/Postgres schema already written. Supabase is not part of the stack. The roadmap stabilizes that existing architecture, then makes persistence, auth, tasks, projects, goals, AI, and later calendar, time tracking, analytics, and notifications production-ready.
todos:
  - id: phase-1-stabilize
    content: Fix env docs, TypeScript strictness, and a production server start path that can run the existing Express app.
    status: in_progress
  - id: phase-2-database
    content: Generate and apply Drizzle migrations, add indexes, fail fast on missing SQL env, and make the demo seed explicit.
    status: pending
  - id: phase-3-auth
    content: Make Firebase Admin credentials local-safe, move public Firebase config to env, and add AI rate limits plus confirm-before-write.
    status: pending
  - id: phase-4-tasks
    content: Harden task validation, ownership checks, tag updates, and kanban position persistence.
    status: pending
  - id: phase-5-projects-goals
    content: Tighten project delete behavior and derive goal progress from milestones and linked tasks.
    status: pending
  - id: phase-6-ai
    content: Use the profile model, cap tool rounds, log mutations, and require confirmation before chat writes.
    status: pending
  - id: phase-7-what-now
    content: Add a deterministic next-action ranker and constrain Gemini to real open task ids.
    status: pending
  - id: phase-8-calendar
    content: Add Google Calendar OAuth storage and a read-only sync behind the existing provider interface.
    status: pending
  - id: phase-9-time
    content: Persist focus sessions as time entries and sum them into actualMinutes.
    status: pending
  - id: phase-10-analytics
    content: Move analytics aggregation to SQL and drop the estimate fallback once time entries exist.
    status: pending
  - id: phase-11-notifications
    content: Store in-app due and briefing notifications that honor the profile toggle and timezone.
    status: pending
  - id: phase-12-ship
    content: Add tests, CI, a database health check, and a single-process production deploy.
    status: pending
isProject: false
---

# Vector production roadmap

Inspection only. No files were changed.

Vector is already past a static mock UI. The client talks to an Express API, Firebase verifies the user, and Drizzle is written against Postgres. What is missing is a runnable local database, migrations, documented secrets, a production server build, and hardening around features that are only partly real (focus timer, Google Calendar, notifications).

```mermaid
flowchart LR
  Browser["React SPA"] --> FirebaseAuth["Firebase Auth"]
  Browser --> Express["Express server.ts"]
  Express --> Admin["firebase-admin verifyIdToken"]
  Admin --> Repo["src/server/repositories/lifeos.ts"]
  Repo --> PG["Postgres via Drizzle"]
  Express --> Gemini["Gemini @google/genai"]
```

## What the repository is today

1. **Framework.** React `^19.0.1` and React DOM `^19.0.1`, bundled with Vite `^8.3.0` and `@vitejs/plugin-react` `^6.1.1`. Styling is Tailwind CSS `^4.3.3` via `@tailwindcss/vite`. The server is Express `^4.21.2`, run in development by `tsx`. TypeScript is `^7.0.2`. There is no React Router, Next.js, or Supabase.
2. **Project structure.** About 50 files. Product code lives in [`src/`](src/), the HTTP server is [`server.ts`](server.ts), and the HTML shell is [`index.html`](index.html).
   - [`src/main.tsx`](src/main.tsx), [`src/App.tsx`](src/App.tsx), [`src/index.css`](src/index.css)
   - [`src/components/views/`](src/components/views/) — dashboard, tasks, projects, goals, calendar, analytics, assistant, settings
   - [`src/components/modals/`](src/components/modals/), [`src/components/layout/`](src/components/layout/), [`src/components/ui/`](src/components/ui/), [`src/components/auth/`](src/components/auth/)
   - [`src/context/`](src/context/) — auth, workspace, toasts
   - [`src/lib/`](src/lib/) — API client, Firebase, dates
   - [`src/db/`](src/db/) — Drizzle schema, pool, user upsert and demo seed
   - [`src/server/`](src/server/) — repositories, Gemini provider, AI tools, calendar providers
   - [`src/middleware/auth.ts`](src/middleware/auth.ts), [`src/types/lifeos.ts`](src/types/lifeos.ts)
   - Config: [`package.json`](package.json), [`vite.config.ts`](vite.config.ts), [`tsconfig.json`](tsconfig.json), [`metadata.json`](metadata.json), [`firebase-applet-config.json`](firebase-applet-config.json)
   - No `drizzle/` migrations, tests, CI, ESLint, or Docker setup. Lockfile is [`bun.lock`](bun.lock); the README still says `npm install`.
3. **Entry point.** Browser: [`index.html`](index.html) loads [`src/main.tsx`](src/main.tsx), which mounts [`src/App.tsx`](src/App.tsx). Process entry: `npm run dev` runs `tsx server.ts`. In development, Express mounts Vite as middleware. In production it is supposed to serve `dist/`.
4. **Routing.** There is no URL router. [`src/context/WorkspaceContext.tsx`](src/context/WorkspaceContext.tsx) holds `activeSection` (`dashboard | tasks | projects | goals | calendar | analytics | assistant | settings`). [`src/App.tsx`](src/App.tsx) conditionally renders one view. [`src/components/layout/Sidebar.tsx`](src/components/layout/Sidebar.tsx), [`src/components/layout/MobileNav.tsx`](src/components/layout/MobileNav.tsx), and [`src/components/modals/CommandPalette.tsx`](src/components/modals/CommandPalette.tsx) call `setActiveSection`. Refreshing the page always returns to the dashboard. Deep links do not exist.
5. **Dashboard.** [`src/components/views/DashboardView.tsx`](src/components/views/DashboardView.tsx) reads tasks, projects, analytics, and the AI briefing from workspace context. It sorts open work by due-today, overdue, and priority, starts and stops the in-memory focus timer, and can parse a natural-language command through `/api/ai/parse-command` then `/api/ai/execute-plan`.
6. **Tasks.** UI: [`src/components/views/TasksView.tsx`](src/components/views/TasksView.tsx) and [`src/components/modals/TaskModal.tsx`](src/components/modals/TaskModal.tsx). List, kanban, today, upcoming, and overdue views, plus search, filters, sort, and bulk actions. Mutations go through `lifeosApi` and optimistic updates in workspace context. Server: `GET/POST /api/tasks`, `POST /api/tasks/bulk`, `PATCH/DELETE /api/tasks/:id` in [`server.ts`](server.ts), implemented in [`src/server/repositories/lifeos.ts`](src/server/repositories/lifeos.ts) against the `tasks`, `tags`, and `task_tags` tables.
7. **Projects.** UI: [`src/components/views/ProjectsView.tsx`](src/components/views/ProjectsView.tsx) and [`src/components/modals/ProjectModal.tsx`](src/components/modals/ProjectModal.tsx). API: `/api/projects`. Progress is computed from related tasks in `listUserProjects`. `project_members` is written at seed time and on create, but there is no sharing UI.
8. **Goals.** UI: [`src/components/views/GoalsView.tsx`](src/components/views/GoalsView.tsx) and [`src/components/modals/GoalModal.tsx`](src/components/modals/GoalModal.tsx). API: `/api/goals` plus `/api/goals/:id/milestones` and `/api/milestones/:id`. Milestones live in `goal_milestones`. Tasks can link to a goal via `goalId`.
9. **Calendar.** UI: [`src/components/views/CalendarView.tsx`](src/components/views/CalendarView.tsx) (month, week, day). It shows Postgres events and task due dates. [`src/server/calendar/provider.ts`](src/server/calendar/provider.ts) has a working `LocalCalendarProvider` and a `GoogleCalendarProvider` that returns no events and throws on write. Settings only displays provider status.
10. **Analytics.** [`src/components/views/AnalyticsView.tsx`](src/components/views/AnalyticsView.tsx) renders `analytics` from bootstrap. [`getAnalyticsSummary`](src/server/repositories/lifeos.ts) loads every task, project, and goal and aggregates in memory: completion rate, 14-day series, project and priority breakdowns, and estimated versus actual minutes. Focused minutes fall back to estimates when `actualMinutes` is missing. There is no separate analytics store.
11. **AI assistant.** Client: [`src/components/views/AssistantView.tsx`](src/components/views/AssistantView.tsx), dashboard command box, and [`src/components/modals/WhatNowModal.tsx`](src/components/modals/WhatNowModal.tsx). Server: [`src/server/ai/provider.ts`](src/server/ai/provider.ts) (`GeminiAIProvider`, model `gemini-4-hydrogen`) and tool declarations in [`src/server/ai/tools.ts`](src/server/ai/tools.ts). Endpoints: `/api/ai/briefing`, `/api/ai/recommend-now`, `/api/ai/parse-command`, `/api/ai/execute-plan`, `/api/ai/chat`. Chat can create and update tasks, projects, goals, and events through tools. The API key stays on the server.
12. **Data persistence.** Not mock and not `localStorage`. The UI has no offline dataset. Every screen loads `GET /api/bootstrap`. Records are Postgres rows scoped by `userId`. The first time a Firebase user is inserted, [`src/db/users.ts`](src/db/users.ts) seeds demo projects (Yugaantar, Portfolio 2026, Systems Mastery), goals, tasks, tags, and calendar events. That seed is demo content in the database, not a frontend fixture. If Postgres is down, bootstrap fails and the shell shows the workspace error. The focus timer itself is only in React state until stop, when it writes `actualMinutes`.
13. **Supabase installed.** No. It is not in [`package.json`](package.json) and there are no Supabase imports.
14. **Supabase configured.** No. No client, URL, anon key, or SQL migrations for Supabase.
15. **Authentication.** Yes, Firebase, not Supabase. Client: email/password and Google popup in [`src/context/AuthContext.tsx`](src/context/AuthContext.tsx) and [`src/components/auth/AuthScreen.tsx`](src/components/auth/AuthScreen.tsx), initialized from [`firebase-applet-config.json`](firebase-applet-config.json) in [`src/lib/firebase.ts`](src/lib/firebase.ts). Server: [`src/middleware/auth.ts`](src/middleware/auth.ts) requires `Authorization: Bearer`, verifies the ID token with `firebase-admin`, then `getOrCreateUser`. [`src/lib/firebase-admin.ts`](src/lib/firebase-admin.ts) initializes Admin with only `projectId`, so local verification depends on Application Default Credentials. That is not documented.
16. **Real database for tasks, projects, and goals.** The schema and queries are real Drizzle tables in [`src/db/schema.ts`](src/db/schema.ts): `users`, `profiles`, `projects`, `project_members`, `goals`, `goal_milestones`, `tasks`, `tags`, `task_tags`, `calendar_events`, `activity_log`. There is no committed migration and nothing applies the schema on startup. A database only exists if someone created those tables against `SQL_HOST` / `SQL_DB_NAME`.
17. **API integrations that exist.**
    - Firebase Authentication (client) and Firebase Admin token verification (server).
      - Google Gemini via `@google/genai`, server-side only.
      - Postgres via `pg` and `drizzle-orm`.
      - Google Calendar is an interface stub only. No OAuth token storage and no Google Calendar API client.
18. **Environment variables.**
    - Documented in [`.env.example`](.env.example): `GEMINI_API_KEY`, `APP_URL`. `APP_URL` is unused in code.
      - Used but undocumented: `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` in [`src/db/index.ts`](src/db/index.ts); `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` in [`src/db/drizzle.config.ts`](src/db/drizzle.config.ts); `PORT`, `NODE_ENV`; `DISABLE_HMR` in Vite.
      - Required for local Admin auth and not listed: `GOOGLE_APPLICATION_CREDENTIALS` or equivalent ADC. README still tells people to put only `GEMINI_API_KEY` in `.env.local`.
19. **Secrets.** No Gemini key or database password is committed. [`.gitignore`](.gitignore) ignores `.env`* except `.env.example`. [`firebase-applet-config.json`](firebase-applet-config.json) commits a Firebase web API key (`AIzaSy…`), `projectId` `youthful-bird-z6rpq`, `appId`, and a Google OAuth client id. Those values are public client identifiers, not server secrets, but they are tied to a live AI Studio Firebase project and should be restricted by authorized domain in the Firebase console. Do not add a service-account JSON to the repo.
20. **Obvious build and runtime problems.**
    - `npm start` is `NODE_ENV=production node server.ts`. Node cannot load the `.ts` imports. Dev works only because `tsx` does. There is no server bundle step. `build` only runs `vite build`.
      - The Postgres pool is created at import time. Missing `SQL_*` values fail on the first query, and there are no migrations to create tables.
      - `tsconfig.json` is not `strict`, has no `include`, and maps `@/*` to the repo root. Server code imports `.ts` extensions, which is valid with `noEmit` and `tsx`, and invalid under plain Node.
      - No ESLint, test runner, or CI. `lint` is only `tsc --noEmit`.
      - Branding is split: metadata says Vector, the UI and server logs say LifeOS, and `package.json` name is `react-example`.
      - Types for tasks, plans, and recommendations are duplicated across [`src/types/lifeos.ts`](src/types/lifeos.ts), the repository, and the AI provider.
      - Demo seed errors are swallowed, so a half-created workspace can look like an empty account.
      - AI chat mutations and `/api/ai/execute-plan` have no rate limit. Google Calendar status calls `getStatus()` while the interface expects a `userId` argument; it works at runtime because the implementations ignore it.
      - Focus time disappears if the tab closes before stop. Notifications are a boolean on `profiles` with no sender.

**Recommendation:** keep Firebase Auth and Postgres/Drizzle. Do not add Supabase. The schema, repositories, and auth middleware are already the application backend.

## Phase 1 — Stabilize the existing codebase

Make `npm run dev` and a production start path work on a fresh machine, and make the TypeScript check meaningful.

- Document and template every env var in [`.env.example`](.env.example) and replace the AI Studio README in [`README.md`](README.md): Postgres, Gemini, Firebase client config, and Admin credentials.
- Fix the production start path in [`package.json`](package.json) and [`server.ts`](server.ts): bundle the server with the existing `esbuild` dependency, or run production with `tsx`. `vite build` alone is not a server build.
- Add Drizzle migration scripts (`db:generate`, `db:migrate`) wired to [`src/db/drizzle.config.ts`](src/db/drizzle.config.ts). Do not auto-create a cloud database.
- Turn on `strict` in [`tsconfig.json`](tsconfig.json) and fix the fallout in server and client files. Align the `@` alias with `src` or stop advertising it.
- Rename the package and page title toward Vector in [`package.json`](package.json), [`index.html`](index.html), and user-visible LifeOS strings only where it is product copy, not a drive-by rewrite of every comment.
- Add ESLint later in this phase only if `tsc --noEmit` is already clean. No new product features.

Files: [`package.json`](package.json), [`README.md`](README.md), [`.env.example`](.env.example), [`tsconfig.json`](tsconfig.json), [`server.ts`](server.ts), [`vite.config.ts`](vite.config.ts), [`index.html`](index.html), [`src/db/drizzle.config.ts`](src/db/drizzle.config.ts), [`src/db/index.ts`](src/db/index.ts).

## Phase 2 — Database

Apply the existing schema for real and make ownership safe.

- Generate SQL from [`src/db/schema.ts`](src/db/schema.ts) into a new `drizzle/` directory and apply it with the admin credentials.
- Add indexes on `tasks.user_id`, `tasks.due_date`, `tasks.status`, `projects.user_id`, `goals.user_id`, `calendar_events.user_id`, `activity_log.user_id`, and the tag join columns.
- Fail fast in [`src/db/index.ts`](src/db/index.ts) when `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, or `SQL_DB_NAME` is missing, before the pool is constructed.
- Make [`seedInitialWorkspace`](src/db/users.ts) explicit: keep it behind a dev flag, or replace it with an empty workspace. Surface seed failures instead of logging and continuing.
- Audit every query in [`src/server/repositories/lifeos.ts`](src/server/repositories/lifeos.ts) so updates and deletes always include `userId`.
- Leave Supabase out.

Files: [`src/db/schema.ts`](src/db/schema.ts), [`src/db/index.ts`](src/db/index.ts), [`src/db/users.ts`](src/db/users.ts), [`src/db/drizzle.config.ts`](src/db/drizzle.config.ts), new `drizzle/` migrations.

## Phase 3 — Authentication and security

Firebase Auth already gates the API. This phase makes that gate reliable outside AI Studio and limits blast radius.

- Document how to download a Firebase Admin service account locally and point `GOOGLE_APPLICATION_CREDENTIALS` at it. Keep that file gitignored.
- Move the client Firebase config from [`firebase-applet-config.json`](firebase-applet-config.json) to env-injected public config so local and production projects can differ. Restrict the existing web API key and OAuth client to the app’s domains in the Firebase console.
- Confirm email/password and Google providers are enabled for the project used by [`src/lib/firebase.ts`](src/lib/firebase.ts).
- Add rate limits on [`server.ts`](server.ts) AI routes. Reject oversized chat histories.
- Require the model to propose mutations and the user to confirm them before [`executeLifeOSTool`](src/server/ai/tools.ts) writes, matching the parse-then-confirm flow already used by the dashboard.
- Add security headers on the Express app. Same-origin bearer auth means CSRF is not the main risk; token verification and user scoping are.

Files: [`src/lib/firebase.ts`](src/lib/firebase.ts), [`src/lib/firebase-admin.ts`](src/lib/firebase-admin.ts), [`src/middleware/auth.ts`](src/middleware/auth.ts), [`src/components/auth/AuthScreen.tsx`](src/components/auth/AuthScreen.tsx), [`src/context/AuthContext.tsx`](src/context/AuthContext.tsx), [`server.ts`](server.ts), [`src/server/ai/tools.ts`](src/server/ai/tools.ts), [`.gitignore`](.gitignore), [`.env.example`](.env.example).

## Phase 4 — Real tasks

The task API is already the source of truth. Close the gaps that make it feel unfinished.

- Validate status, priority, dates, and foreign keys on the server in [`server.ts`](server.ts) and [`src/server/repositories/lifeos.ts`](src/server/repositories/lifeos.ts). Reject `projectId` or `goalId` that belongs to another user.
- Persist kanban order (`position`) from [`src/components/views/TasksView.tsx`](src/components/views/TasksView.tsx). The column drag handle is present; confirm the drop path writes `position` and `status`.
- Make tag create/update consistent between [`src/components/modals/TaskModal.tsx`](src/components/modals/TaskModal.tsx) and `task_tags`.
- After mutations, refresh project progress and analytics, which [`refreshWorkspace`](src/context/WorkspaceContext.tsx) already does. Avoid a second full bootstrap if a later pass splits resources.
- Add list pagination or a sane cap before `listUserTasks` loads the entire history into the client.

Files: [`src/components/views/TasksView.tsx`](src/components/views/TasksView.tsx), [`src/components/modals/TaskModal.tsx`](src/components/modals/TaskModal.tsx), [`src/context/WorkspaceContext.tsx`](src/context/WorkspaceContext.tsx), [`src/lib/api.ts`](src/lib/api.ts), [`server.ts`](server.ts), [`src/server/repositories/lifeos.ts`](src/server/repositories/lifeos.ts), [`src/types/lifeos.ts`](src/types/lifeos.ts).

## Phase 5 — Real projects and goals

Same pattern as tasks: the tables exist; tighten relationships and empty states.

- On project delete, confirm task `projectId` is set null (schema already uses `onDelete: 'set null'`) and the UI explains that in [`src/components/views/ProjectsView.tsx`](src/components/views/ProjectsView.tsx).
- Derive goal `progress` from completed milestones and linked tasks inside `updateUserGoal` / milestone toggles, instead of trusting a client-supplied integer only.
- Use project status values (`ACTIVE`, `PAUSED`, `COMPLETED`, `ARCHIVED`) consistently in [`src/components/modals/ProjectModal.tsx`](src/components/modals/ProjectModal.tsx) and the AI `get_projects` filter.
- Keep `project_members` as owner-only until there is a real sharing design. Do not build collaboration in this phase.
- Decide whether the demo seed remains. Production signups should get an empty workspace plus one optional starter task.

Files: [`src/components/views/ProjectsView.tsx`](src/components/views/ProjectsView.tsx), [`src/components/views/GoalsView.tsx`](src/components/views/GoalsView.tsx), [`src/components/modals/ProjectModal.tsx`](src/components/modals/ProjectModal.tsx), [`src/components/modals/GoalModal.tsx`](src/components/modals/GoalModal.tsx), [`src/server/repositories/lifeos.ts`](src/server/repositories/lifeos.ts), [`src/db/users.ts`](src/db/users.ts), [`src/db/schema.ts`](src/db/schema.ts).

## Phase 6 — AI tools and assistant

The provider and tool loop exist. Make them safe, observable, and aligned with the signed-in user’s data.

- Read the model name from `profiles.ai_model` instead of the hardcoded `gemini-4-hydrogen` in [`src/server/ai/provider.ts`](src/server/ai/provider.ts).
- Cap tool rounds, log tool name and mutation in `activity_log`, and return structured errors through `formatGeminiError`.
- Confirm-before-write for chat tools in [`src/server/ai/tools.ts`](src/server/ai/tools.ts) and [`src/components/views/AssistantView.tsx`](src/components/views/AssistantView.tsx). Read tools (`get_tasks`, `get_projects`, `get_goals`, `get_calendar_events`) can stay immediate.
- Store chat transcripts only if product needs history. Today messages live in component state and vanish on navigation.
- Keep the Gemini key server-side. Do not call `@google/genai` from the browser.

Files: [`src/server/ai/provider.ts`](src/server/ai/provider.ts), [`src/server/ai/tools.ts`](src/server/ai/tools.ts), [`src/components/views/AssistantView.tsx`](src/components/views/AssistantView.tsx), [`src/components/views/DashboardView.tsx`](src/components/views/DashboardView.tsx), [`server.ts`](server.ts), [`src/components/views/SettingsView.tsx`](src/components/views/SettingsView.tsx).

## Phase 7 — "What should I do now?"

[`WhatNowModal`](src/components/modals/WhatNowModal.tsx) already calls `/api/ai/recommend-now` and can start a focus session. The ranking should become deterministic first, with the model explaining the choice.

- Add a server-side ranker in a new module next to [`src/server/ai/provider.ts`](src/server/ai/provider.ts): overdue, due today, priority, estimated minutes that fit the gap until the next calendar event, and the profile workday window.
- Pass that shortlist into `recommendNextAction` so Gemini picks among real task ids. Reject a recommendation whose id is not in the user’s open tasks.
- Use the same ranker on the dashboard “today” list in [`src/components/views/DashboardView.tsx`](src/components/views/DashboardView.tsx) when Gemini is unavailable.
- Include runner-up tasks already returned as `runnerUpIds`.

Files: [`src/components/modals/WhatNowModal.tsx`](src/components/modals/WhatNowModal.tsx), [`src/components/views/DashboardView.tsx`](src/components/views/DashboardView.tsx), [`src/server/ai/provider.ts`](src/server/ai/provider.ts), [`src/lib/date.ts`](src/lib/date.ts), [`src/types/lifeos.ts`](src/types/lifeos.ts), [`server.ts`](server.ts).

## Phase 8 — Calendar integration

Local events already persist. Google Calendar does not.

- Add `calendar_connections` (provider, account email, encrypted refresh token, scopes) to [`src/db/schema.ts`](src/db/schema.ts).
- Implement OAuth start and callback on [`server.ts`](server.ts), using `APP_URL` for the redirect. Store tokens server-side only.
- Implement `listEvents` on [`GoogleCalendarProvider`](src/server/calendar/provider.ts) and merge external events with local ones by `externalId`. Start read-only. Two-way sync is a later increment.
- Settings connect/disconnect UI in [`src/components/views/SettingsView.tsx`](src/components/views/SettingsView.tsx). Calendar view already renders `events`; it should label `provider`.

Files: [`src/server/calendar/provider.ts`](src/server/calendar/provider.ts), [`src/db/schema.ts`](src/db/schema.ts), [`server.ts`](server.ts), [`src/components/views/CalendarView.tsx`](src/components/views/CalendarView.tsx), [`src/components/views/SettingsView.tsx`](src/components/views/SettingsView.tsx), [`src/lib/api.ts`](src/lib/api.ts).

## Phase 9 — Time tracking

The timer in [`WorkspaceContext`](src/context/WorkspaceContext.tsx) resets on refresh and writes a single `actualMinutes` total.

- Add a `time_entries` table: `userId`, `taskId`, `startedAt`, `endedAt`, `minutes`, `source`.
- Start and heartbeat/stop endpoints. On load, resume an open entry.
- Write `tasks.actualMinutes` as the sum of entries inside the repository, not in the client.
- Show the running timer in the dashboard and tasks view. Analytics should sum entries instead of substituting estimates.

Files: [`src/db/schema.ts`](src/db/schema.ts), [`src/context/WorkspaceContext.tsx`](src/context/WorkspaceContext.tsx), [`src/components/views/DashboardView.tsx`](src/components/views/DashboardView.tsx), [`src/components/views/TasksView.tsx`](src/components/views/TasksView.tsx), [`src/server/repositories/lifeos.ts`](src/server/repositories/lifeos.ts), [`server.ts`](server.ts), [`src/lib/api.ts`](src/lib/api.ts).

## Phase 10 — Analytics

The current summary is a full-table scan at bootstrap. Keep the shape in [`AnalyticsSummary`](src/types/lifeos.ts) so the view can stay.

- Compute overview, daily series, and project breakdowns in SQL.
- Remove the estimate fallback once time entries exist, and show an explicit “untracked” state.
- Load analytics on the analytics view, not only inside bootstrap, with a date-range query.
- Use `activity_log` for a real recent-activity feed if the dashboard shows one.

Files: [`src/server/repositories/lifeos.ts`](src/server/repositories/lifeos.ts), [`src/components/views/AnalyticsView.tsx`](src/components/views/AnalyticsView.tsx), [`src/components/views/DashboardView.tsx`](src/components/views/DashboardView.tsx), [`src/types/lifeos.ts`](src/types/lifeos.ts), [`server.ts`](server.ts).

## Phase 11 — Notifications

`profiles.notificationsEnabled` is stored and editable. Nothing sends a notification.

- Define a small `notifications` table: due-soon tasks, overdue tasks, and daily briefing.
- A server scheduler or an external cron hits an authenticated job route. Email can wait; start with in-app rows and a badge in [`src/components/layout/Sidebar.tsx`](src/components/layout/Sidebar.tsx).
- Respect `notificationsEnabled`, timezone, and workday start/end from the profile.
- Browser Notification permission is optional and only after in-app delivery works.

Files: [`src/db/schema.ts`](src/db/schema.ts), [`src/components/views/SettingsView.tsx`](src/components/views/SettingsView.tsx), [`src/components/layout/Sidebar.tsx`](src/components/layout/Sidebar.tsx), [`server.ts`](server.ts), new notification repository under [`src/server/`](src/server/).

## Phase 12 — Testing, security, and deployment

- Unit tests for date helpers, the next-action ranker, and repository authorization (user A cannot patch user B’s task).
- API tests for auth failure, task CRUD, and AI plan execution with Gemini mocked.
- One browser pass: sign up, create a task, reload, complete it, open projects, goals, calendar, and assistant.
- Dependency and secret scan in CI. Production env vars live in the host, not in git.
- Deploy as one Node process: static `dist/` plus the bundled server, managed Postgres, Firebase project with authorized domains, and `GEMINI_API_KEY` as a server secret.
- Health check [`/api/health`](server.ts) should also report database connectivity without leaking credentials.

Files: new `tests/` or `src/**/*.test.ts`, CI config, [`package.json`](package.json), [`server.ts`](server.ts), [`README.md`](README.md).

## Suggested order of the first implementation session

After this plan is accepted, implement Phase 1 and the migration half of Phase 2 before any feature work. The UI cannot be trusted until `tsc --noEmit` passes, the schema can be applied, and a signed-in user can reload a task that was created through the API.