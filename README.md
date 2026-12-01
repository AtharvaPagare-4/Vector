# Vector

Personal productivity app for tasks, projects, goals, calendar, analytics, and an AI assistant.

The browser is a React 19 + Vite app. Express serves the API and, in production, the built client. Accounts use Firebase Authentication. Tasks, projects, goals, calendar events, time entries, and notifications are stored in Postgres through Drizzle.

## Prerequisites

- Node.js 22 or newer
- A Postgres database
- A Firebase project with Email/Password and Google sign-in enabled
- A Gemini API key

## Setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and fill in Postgres, `GEMINI_API_KEY`, and Firebase values.
3. For local API auth, download a Firebase service account JSON and set `GOOGLE_APPLICATION_CREDENTIALS` to its path. Do not commit that file. Restrict the Firebase web API key to your domains in the Firebase console.
4. Apply the schema: `npm run db:migrate`
5. Start the app: `npm run dev`

The dev server runs at `http://localhost:3000`. Vite is mounted inside Express, so the API and the UI share one origin.

Set `SEED_DEMO_WORKSPACE=true` only if you want the sample projects on first signup. Otherwise a new account gets one starter task.

## Scripts

- `npm run dev` — API and UI with hot reload
- `npm run lint` — `tsc --noEmit`
- `npm test` — unit tests
- `npm run db:generate` — generate a new Drizzle migration from the schema
- `npm run db:migrate` — apply `drizzle/` migrations
- `npm run build` — Vite client build plus an esbuild bundle at `dist/server.js`
- `npm start` — production process (`NODE_ENV=production node dist/server.js`)

## Production

Run `npm run build`, then `npm start` with the same environment variables on the host. The process serves `dist/` and the API. Postgres and `GEMINI_API_KEY` stay on the server. Firebase authorized domains must include the public host.

`GET /api/health` checks that the process can reach Postgres. It does not return credentials.

`POST /api/jobs/notifications` with header `x-job-token: $JOB_SECRET` refreshes in-app due and briefing notifications. The signed-in app also refreshes them on load.
