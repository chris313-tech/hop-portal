# Frontend: React web app

React 19 + Vite + TypeScript. It only talks to the backend over HTTP (`VITE_API_URL`).
Every page has its own web address (React Router).

## Files

| Path | What it does |
|---|---|
| `index.html` | Page shell, loads the Plus Jakarta Sans font |
| `public/logo.jpg`, `public/welcome.jpg` | Church logo and welcome photo |
| `src/main.tsx` | Starts React, wraps the app in the router and sign-in state |
| `src/App.tsx` | Every web address and who may open it |
| `src/theme.css` | Colours (navy, teal, yellow) and all styles |
| `src/api/client.ts` | `api()` fetch helper: adds the sign-in token, turns errors into `ApiError` |
| `src/api/types.ts` | Shapes of the data the backend sends |
| `src/auth/AuthContext.tsx` | Signed-in user, sign in / sign up / sign out |
| `src/auth/RequireRole.tsx` | Sends people to sign in, or to their own home page if the page is not for their role |
| `src/components/MemberLayout.tsx` | Member top bar (logo, Messages bell, photo) and bottom tabs |
| `src/components/DashboardLayout.tsx` | Admin and manager sidebar |
| `src/components/MessagesPopup.tsx` | Messages bell with unread count and pop-up |
| `src/components/VideoPlayer.tsx` | YouTube card: plays in the app, or opens YouTube if the video can't play here |
| `src/components/ConfirmDelete.tsx` | Delete button with "Are you sure?" |
| `src/components/Avatar.tsx`, `Icons.tsx` | Profile picture / initials, icons |
| `src/lib/geolocation.ts` | Gets the phone's GPS position |
| `src/lib/speak.ts` | "Listen" button: reads the message aloud |
| `src/pages/public/` | Welcome, Sign in, Create account |
| `src/pages/member/` | Home (big Present button), Videos, My Sundays, Profile |
| `src/pages/admin/` | Service videos, Announcements, Today's attendance (Members page is shared with the manager) |
| `src/pages/manager/` | Overview, Activity, Attendance report, Members & roles, Church settings, Deleted items |
| `src/**/*.test.tsx`, `src/test/` | Tests and test helpers |

## Run it

```bash
cd frontend
cp .env.example .env      # VITE_API_URL = address of the backend
npm install
npm run dev               # http://localhost:5173
```

The backend must be running (see `../backend/README.md`).

## Test and build

```bash
npm test                  # Vitest, all page and component tests
npm run build             # type-check, then build into dist/
```

## Deploy

`npm run build` makes static files in `dist/`. Host them on any static host with HTTPS,
and send every unknown path to `index.html` so addresses like `/manager/report` work on refresh.
Set `VITE_API_URL` to the backend's HTTPS address before building.
