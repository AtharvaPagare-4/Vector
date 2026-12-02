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

## Production on Render

Create a **Web Service** using the repository root and Node runtime:

- Build: `npm ci && npm run build`
- Start: `npm start`
- Health check path: `/api/health`

The build creates the Vite client in `dist/` and bundles the Express server to `dist/server.js`. Express serves both from one origin. The frontend uses relative `/api` paths, so no separate API URL or CORS configuration is needed. The server listens on Render's `PORT` at `0.0.0.0`.

Set these service environment variables:

| Variable | Required | Value |
| --- | --- | --- |
| `SQL_HOST` | Yes | Hostname from the Render Postgres internal connection details |
| `SQL_USER` | Yes | Postgres username |
| `SQL_PASSWORD` | Yes | Postgres password |
| `SQL_DB_NAME` | Yes | Postgres database name |
| `GEMINI_API_KEY` | No | Gemini API key; needed for AI assistant features |
| `SQL_SSL` | No | Set to `true` only when the selected Postgres connection requires TLS; otherwise leave unset |
| `SQL_SSL_REJECT_UNAUTHORIZED` | No | Defaults to certificate verification; keep unset or `true` for verified TLS |
| `SEED_DEMO_WORKSPACE` | No | Leave unset or `false` for production; set `true` only to seed demo content on new accounts |

Firebase web configuration is read from the checked-in `firebase-applet-config.json` and is public client configuration. In Firebase Authentication settings, add the deployed `*.onrender.com` hostname as an authorized domain and enable the sign-in providers used by the app. For server-side token verification, add the Firebase service account JSON in Render as a **Secret File**, then set `GOOGLE_APPLICATION_CREDENTIALS` to its mounted path (for example `/etc/secrets/firebase-service-account.json`). Do not commit the service account file.

Render supplies `PORT`; `npm start` sets production mode. Do not set local `PORT`, `NODE_ENV`, or `DISABLE_HMR` values in the Render service. No cookie, session, or cross-origin configuration is used; API requests use Firebase bearer tokens.

After creating the Render Postgres database, apply the checked-in migrations manually from a one-off shell with the app's database environment variables available:

```sh
npm run db:migrate
```

Do not add this command to the start command. `GET /api/health` checks database connectivity and returns no credentials.
