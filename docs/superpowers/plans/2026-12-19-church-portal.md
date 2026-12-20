# HOP Church Portal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the House of Power Ministry International portal: member check-in with a server-checked geofence, service videos (YouTube), announcements, and admin and manager dashboards with attendance split by gender.

**Architecture:** Two independent folders in one repo, `hop-portal/`. `backend/` is a FastAPI JSON API (SQLAlchemy, SQLite in dev, Postgres in prod, JWT auth, role checks per route). `frontend/` is a React + Vite + TypeScript single-page app with one URL per page (React Router) that only talks to the API over HTTP.

**Tech Stack:** Python 3.13, FastAPI, SQLAlchemy 2, Pydantic 2, pydantic-settings, PyJWT, bcrypt, Pillow, python-multipart, pytest + httpx. Node 22, React 18, Vite, TypeScript, React Router, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-19-church-portal-design.md` (prototype: https://claude.ai/artifact/WpMaahk8cKvyYs4LBqiSJs)

## Global Constraints

- Roles: `member`, `admin` (= elders/heads), `manager`. Everyone signs up as `member`; only `manager` changes roles.
- Admin may delete: members, videos, announcements. Manager may delete anything, including admins. Nobody deletes themselves or the last manager.
- Deletes are soft (`deleted_at`); manager can restore within 30 days; reads exclude deleted rows.
- Sign-in: Ghana phone number + 4-digit PIN; 5 wrong PINs → locked 15 minutes. Admin/manager can reset a member's PIN.
- Check-in: Sundays only, in Africa/Accra time, inside the manager's hours (default 08:00–13:00); server computes distance (haversine) to the church point; accept if ≤ radius (default 150 m); reject if GPS accuracy > 100 m; one check-in per member per Sunday; every rejected attempt is logged.
- A check-in stores time, distance in metres and the member's gender at that moment.
- Videos: YouTube links only (`youtube.com/watch?v=`, `youtu.be/`, `youtube.com/live/`, `youtube.com/shorts/`); store the 11-character id.
- Colours: navy `#1B2A4A`, teal `#0F766E`, yellow `#F5B800`, ground `#F5F6FA`; font Plus Jakarta Sans; logo and welcome photo from the prototype.
- Motto copy: "Heaven Oo!!! Ɛho ɛna Yɛpɛ". Church name: "House of Power Ministry International".
- Every page has its own URL; tabs and menu items are links, not in-page tab switches.
- Touch targets ≥ 48 px on member pages.

## Review Focus

1. A check-in exactly on the radius edge, and a GPS accuracy of exactly 100 m: both accepted (≤), 100.1 m rejected. Pinned in Task 4.
2. A Sunday check-in at 07:59 or 13:00 Accra time is refused with a clear reason, and a Saturday one too. Pinned in Task 4.
3. Phone numbers typed as `024 123 4567`, `0241234567` or `+233241234567` are the same account. Pinned in Task 2.
4. An admin tries to delete or demote an admin or the manager: 403. A manager tries to delete the last manager: 400. Pinned in Task 3.
5. A YouTube video that refuses embedding: the player falls back to opening YouTube instead of a black box. Pinned in Task 9.

---

## File Structure

```
hop-portal/
  README.md                      how to run both halves
  backend/
    requirements.txt  .env.example  README.md  pytest.ini
    app/
      main.py        FastAPI app, CORS, routers, static /uploads
      config.py      Settings (pydantic-settings)
      db.py          engine, SessionLocal, Base, get_db
      models.py      User, Setting, Checkin, BlockedCheckin, Video, Announcement, AnnouncementRead, Activity
      schemas.py     Pydantic request/response models
      security.py    hash_pin, verify_pin, create_token, decode_token
      deps.py        get_current_user, require_role(*roles)
      phone.py       normalize_phone
      geo.py         haversine_m
      youtube.py     parse_youtube_id
      activity.py    log_activity
      seed.py        create first manager from env (CLI)
      routers/  auth.py users.py checkins.py videos.py announcements.py reports.py settings.py
    tests/  conftest.py test_*.py (one per router + unit modules)
  frontend/
    package.json  vite.config.ts  tsconfig.json  index.html  .env.example  README.md
    public/  logo.jpg  welcome.jpg
    src/
      main.tsx  App.tsx (routes)  theme.css
      api/client.ts      fetch wrapper, token storage
      auth/AuthContext.tsx  RequireRole.tsx
      components/  MemberLayout.tsx  DashboardLayout.tsx  Icons.tsx  ConfirmDelete.tsx  VideoPlayer.tsx  MessagesPopup.tsx  Avatar.tsx
      pages/public/   Welcome.tsx  SignIn.tsx  SignUp.tsx
      pages/member/   Home.tsx  Videos.tsx  MySundays.tsx  Profile.tsx
      pages/admin/    AdminVideos.tsx  AdminAnnouncements.tsx  AdminAttendance.tsx
      pages/manager/  Overview.tsx  Activity.tsx  Report.tsx  Members.tsx  Settings.tsx  Deleted.tsx
      lib/  speak.ts  geolocation.ts
    src/**/*.test.tsx
```

## API contract (shared by back-end and front-end tasks)

All JSON; auth via `Authorization: Bearer <jwt>`. Errors: `{"detail": "<message>"}`.

| Method & path | Role | Body / query → response |
|---|---|---|
| POST `/auth/signup` | public | `{full_name, phone, gender: "male"|"female", pin}` → `{token, user}` |
| POST `/auth/login` | public | `{phone, pin}` → `{token, user}`; 401 wrong PIN, 423 locked |
| GET `/auth/me` | any | → `user` |
| POST `/users/me/photo` | any | multipart `file` → `user` |
| GET `/users?q=&role=` | admin, manager | → `[user + attended_8wk]` |
| PATCH `/users/{id}/role` | manager | `{role}` → `user` |
| POST `/users/{id}/reset-pin` | admin, manager | `{pin}` → 204 |
| DELETE `/users/{id}` | admin (members only), manager | → 204 |
| GET `/settings` · PUT `/settings` | any · manager | `{church_lat, church_lng, radius_m, start_time "HH:MM", end_time "HH:MM"}` |
| POST `/checkins` | member+ | `{lat, lng, accuracy_m}` → 201 `{status:"present", checked_in_at, distance_m}` / 200 `{status:"already", …}` / 422 `{detail:{code, message, distance_m?}}` with code in `not_sunday`, `outside_hours`, `poor_accuracy`, `too_far` |
| GET `/checkins/me` | member+ | → `{attended, total, weeks:[{date, present}]}` (last 8 Sundays) |
| GET `/checkins/today` | admin, manager | → `{males:[…], females:[…], male_count, female_count, total}` |
| GET/POST `/videos` · DELETE `/videos/{id}` | any · admin+ · admin+ | `{title, service_date, preacher, url}` → `video{id,…,youtube_id,thumbnail_url}` |
| GET/POST `/announcements` · DELETE `/announcements/{id}` | any · admin+ · admin+ | `{title, body}` → `announcement{id,…,read}` |
| POST `/announcements/read` | member+ | marks all read → 204; GET `/announcements/unread-count` → `{count}` |
| GET `/reports/overview` | manager | → `{members:{total,male,female}, last_sunday:{total,male,female}, blocked_last_sunday, weeks:[{date,male,female,total}]}` |
| GET `/reports/attendance?weeks=8` · `/reports/attendance.csv` | manager | → `{weeks:[…], totals, averages}` · CSV |
| GET `/reports/activity?kind=` | manager | → `[{kind, text, created_at}]` |
| GET `/deleted` · POST `/deleted/{kind}/{id}/restore` | manager | kind in `user`,`video`,`announcement` |

`user` = `{id, full_name, phone, gender, role, photo_url|null, created_at}`.

---

### Task 1: Backend skeleton, config, database, models

**Files:** Create everything under `backend/` listed for `config.py`, `db.py`, `models.py`, `main.py`, `requirements.txt`, `.env.example`, `pytest.ini`, `tests/conftest.py`, `tests/test_health.py`. Also `hop-portal/README.md`, `.gitignore`, `git init`.

**Interfaces — Produces:** `Settings` fields `database_url="sqlite:///./hop.db"`, `jwt_secret`, `jwt_minutes=10080`, `cors_origins="http://localhost:5173"`, `uploads_dir="uploads"`, `timezone="Africa/Accra"`, `manager_phone`, `manager_pin`, `manager_name`. `get_db()` dependency. Models with soft-delete `deleted_at: datetime|None` on User, Video, Announcement. `Checkin(user_id, sunday: date, checked_in_at, distance_m, gender)` unique on `(user_id, sunday)`. `BlockedCheckin(user_id, at, code, distance_m)`. `Setting` single row (id=1) with defaults lat/lng 0, radius 150, 08:00–13:00. `conftest.py` fixtures `client`, `db`, `make_user(role="member", gender="female", phone=…, pin="1234") -> (user, token)`, all on an in-memory SQLite DB with `StaticPool`.

- [ ] Write `test_health`: GET `/health` → 200 `{"status":"ok"}`.
- [ ] Run `cd backend && pytest -q` → fails (no app).
- [ ] Implement; tables created on startup via lifespan (`Base.metadata.create_all`).
- [ ] `pytest -q` → passes.
- [ ] Commit `backend: skeleton, models, health`.

### Task 2: Phone + PIN accounts and photos

**Files:** Create `app/phone.py`, `app/security.py`, `app/deps.py`, `app/schemas.py` (user parts), `app/routers/auth.py`, `app/routers/users.py` (photo only here), `app/activity.py`; tests `test_phone.py`, `test_auth.py`.

**Interfaces — Produces:** `normalize_phone(raw: str) -> str` (returns `+233XXXXXXXXX`, raises `ValueError`); `hash_pin(pin) -> str`, `verify_pin(pin, hashed) -> bool`; `create_token(user_id: int) -> str`; `get_current_user` (401 on bad/expired token or deleted user); `require_role(*roles)`; `log_activity(db, kind: str, text: str)`. User gains `failed_pins: int`, `locked_until: datetime|None`.

- [ ] Tests: `normalize_phone` maps `"024 123 4567"`, `"0241234567"`, `"+233241234567"`, `"233241234567"` → `"+233241234567"`; `"12345"` raises.
- [ ] Tests: signup returns token, role `member`; duplicate phone (different formatting) → 409; PIN not 4 digits → 422; gender missing → 422; login OK; 5 wrong PINs → 6th attempt even with correct PIN → 423; after `locked_until` passes (monkeypatch time) → login works and counter resets; `/auth/me` without token → 401; photo upload of a PNG → `photo_url` set and file resized to max 512 px; non-image upload → 400; signup logs activity `new_member`.
- [ ] Run tests → fail. Implement. Run → pass. Commit `backend: accounts, PIN lockout, photos`.

### Task 3: Roles, member list, PIN reset, deletes and restore

**Files:** Modify `app/routers/users.py`; create `app/routers/deleted.py` (mounted at `/deleted`); test `test_users.py`.

**Interfaces — Consumes:** `require_role`, `log_activity`. **Produces:** endpoints in the contract table; `soft_delete(obj)` helper in `app/models.py`.

- [ ] Tests: member GET `/users` → 403; admin GET `/users?q=ama` filters by name; manager promotes member → admin; admin PATCH role → 403; admin DELETE member → 204 and user can no longer log in; admin DELETE admin → 403; admin DELETE manager → 403; manager DELETE self when only manager → 400; DELETE self → 400; manager restores deleted user within 30 days → user can log in again; restore after 31 days → 410; admin resets member PIN → old PIN fails, new works.
- [ ] Fail → implement → pass. Commit `backend: roles, deletes, restore`.

### Task 4: Settings and geofenced check-in

**Files:** Create `app/geo.py`, `app/routers/settings.py`, `app/routers/checkins.py`; tests `test_geo.py`, `test_checkins.py`.

**Interfaces — Produces:** `haversine_m(lat1, lng1, lat2, lng2) -> float`; `now_local() -> datetime` in `app/routers/checkins.py` (monkeypatchable in tests); `last_sundays(n: int, today: date) -> list[date]` (newest first).

- [ ] Tests (church at 5.6037, -0.1870, radius 150): Sunday 09:00 at 0 m → 201 `present` with gender stored; second press → 200 `already`; point 151 m away → 422 `too_far` with `distance_m` and a `BlockedCheckin` row; exactly 150 m (computed point) → 201; accuracy 100 → allowed, 100.1 → `poor_accuracy`; Saturday → `not_sunday`; Sunday 07:59 and 13:00 → `outside_hours`, 12:59 → allowed; `/checkins/me` returns 8 weeks with present flags; `/checkins/today` splits males/females with counts and total, latest first, includes distance; member GET `/checkins/today` → 403; manager PUT `/settings` validates radius 20–2000 and start < end; admin PUT → 403.
- [ ] Fail → implement → pass. Commit `backend: settings and check-in`.

### Task 5: Videos and announcements (messages)

**Files:** Create `app/youtube.py`, `app/routers/videos.py`, `app/routers/announcements.py`; tests `test_youtube.py`, `test_videos.py`, `test_announcements.py`.

**Interfaces — Produces:** `parse_youtube_id(url: str) -> str` (raises `ValueError`); video `thumbnail_url = f"https://i.ytimg.com/vi/{id}/hqdefault.jpg"`; `AnnouncementRead(user_id, last_read_at)`.

- [ ] Tests: parse ids from the four URL shapes in Global Constraints, with extra query params (`&t=30s`, `?si=…`); non-YouTube URL → ValueError → 422 from POST `/videos`; member POST video → 403; GET `/videos` newest service_date first, excludes deleted; admin DELETE video → gone from list; announcements: post, list newest first with `read` flag per user, unread-count 2 → POST read → 0; new post after reading → 1; admin delete announcement; each create logs activity (`video`, `announcement`).
- [ ] Fail → implement → pass. Commit `backend: videos and announcements`.

### Task 6: Manager reports and seed

**Files:** Create `app/routers/reports.py`, `app/seed.py`; tests `test_reports.py`, `test_seed.py`; finish `backend/README.md`.

**Interfaces — Consumes:** `last_sundays`. **Produces:** contract endpoints; `python -m app.seed` creates the manager from `MANAGER_PHONE/PIN/NAME` if none exists (idempotent).

- [ ] Tests: with check-ins seeded across 3 Sundays, `/reports/attendance?weeks=8` returns 8 weeks newest first, male/female/total each, `totals` and `averages` (rounded to whole numbers); CSV has header `Sunday,Males,Females,Total` and a final `Total` row; overview counts members by gender excluding deleted; `blocked_last_sunday` counts blocked rows; activity `?kind=attendance` filters; admin → 403; seed run twice creates one manager.
- [ ] Fail → implement → pass. Run full `pytest -q` → all pass. Commit `backend: reports, seed, README`.

### Task 7: Frontend skeleton, API client, auth, layouts

**Files:** Scaffold `frontend/` with Vite React TS; create `src/api/client.ts`, `src/auth/AuthContext.tsx`, `src/auth/RequireRole.tsx`, `src/components/MemberLayout.tsx`, `DashboardLayout.tsx`, `Icons.tsx`, `Avatar.tsx`, `ConfirmDelete.tsx`, `src/theme.css`, `src/App.tsx`; copy logo and welcome photo to `public/`; tests `client.test.ts`, `RequireRole.test.tsx`.

**Interfaces — Produces:** `api<T>(path: string, opts?: {method?, body?, form?: FormData}) -> Promise<T>` (reads `VITE_API_URL`, adds token, throws `ApiError{status, detail}`); `useAuth() -> {user, login(phone,pin), signup(data), logout(), refresh()}`; `<RequireRole roles={[...]}>` redirects to `/signin` when signed out and to the user's home (`/home`, `/admin/videos`, `/manager`) when the role does not match; `<ConfirmDelete label onConfirm>` button + "Are you sure?" dialog; `MemberLayout` (top bar with logo, Messages button slot, avatar; bottom tabs as `<NavLink>`s: `/home`, `/videos`, `/sundays`); `DashboardLayout({nav})` (sidebar NavLinks, yellow active item, sign out).

Routes: `/` Welcome, `/signin`, `/signup`, `/home`, `/videos`, `/sundays`, `/profile`, `/admin/videos`, `/admin/announcements`, `/admin/attendance`, `/manager`, `/manager/activity`, `/manager/report`, `/manager/members`, `/manager/settings`, `/manager/deleted`.

- [ ] Tests: `api` attaches bearer token and throws `ApiError` with status 423; `RequireRole` sends a signed-out visitor to `/signin` and a member visiting `/manager` to `/home`.
- [ ] Fail → implement → `npm test` pass; `npm run build` succeeds. Commit `frontend: skeleton, auth, layouts`.

### Task 8: Welcome, sign in, sign up

**Files:** `src/pages/public/Welcome.tsx`, `SignIn.tsx`, `SignUp.tsx`; tests alongside.

- [ ] Tests: SignUp blocks submit until gender chosen (shows "Choose Male or Female"); PIN field accepts digits only, max 4; optional photo picker (camera or gallery, `accept="image/*"`) uploads to `/users/me/photo` right after the account is created; successful sign-up navigates to `/home`; SignIn shows "Too many wrong PINs. Try again in 15 minutes." on 423 and "Wrong phone number or PIN." on 401; Welcome has links to `/signup` and `/signin`.
- [ ] Fail → implement as in the prototype (photo hero, logo, motto) → pass. Commit `frontend: welcome and sign-in pages`.

### Task 9: Member pages

**Files:** `src/pages/member/Home.tsx`, `Videos.tsx`, `MySundays.tsx`, `Profile.tsx`; `src/components/VideoPlayer.tsx`, `MessagesPopup.tsx`; `src/lib/speak.ts`, `src/lib/geolocation.ts`; tests alongside.

**Interfaces — Produces:** `getPosition() -> Promise<{lat, lng, accuracy_m}>` (rejects with `"denied" | "unavailable"`); `speak(text: string)`; `<VideoPlayer youtubeId title>` loads `https://www.youtube-nocookie.com/embed/{id}?enablejsapi=1` via the IFrame API; on player error 2/5/100/101/150 or no `onReady` within 8 s it calls `window.open("https://www.youtube.com/watch?v={id}", "_blank")` and shows "Opening on YouTube…"; always renders a "Watch on YouTube" link.

Home states and copy: idle "PRESENT" + "Press when you are in church"; checking "Checking…"; present / already "YOU ARE PRESENT" + "Thank you! God bless you."; `too_far` "GO TO CHURCH FIRST" + "You are not at church. Come to church, then press Present again."; `not_sunday`/`outside_hours` "NOT OPEN NOW" + "You can press Present on Sunday between {start} and {end}."; `poor_accuracy` "MOVE OUTSIDE" + "Your location is not clear. Step outside or near a door, then try again."; location `denied` "TURN ON LOCATION" + "Allow location for this site, then try again." A Listen button speaks the current message. Messages button in the top bar shows unread count badge and opens `MessagesPopup` (list newest first; opening marks read).

- [ ] Tests: Home maps each API result code above to its heading; Listen calls `speak` with the shown message; Messages badge shows `2` and clears after opening; VideoPlayer opens YouTube when the player reports error 150 (mock `YT.Player`); MySundays renders 8 circles and "7 / 8"; Profile uploads a photo and updates the avatar.
- [ ] Fail → implement with big-button styling from the prototype → pass. Commit `frontend: member pages`.

### Task 10: Admin pages

**Files:** `src/pages/admin/AdminVideos.tsx`, `AdminAnnouncements.tsx`, `AdminAttendance.tsx`; tests alongside.

- [ ] Tests: posting a non-YouTube link shows the API's error; posting a valid video adds it to the list; each video and announcement row has `ConfirmDelete` and disappears after confirming; attendance shows Males, Females, Total tiles and two tables, refreshing every 30 s.
- [ ] Fail → implement → pass. Commit `frontend: admin pages`.

### Task 11: Manager pages

**Files:** `src/pages/manager/Overview.tsx`, `Activity.tsx`, `Report.tsx`, `Members.tsx`, `Settings.tsx`, `Deleted.tsx`; tests alongside. Admin pages also linked from the manager sidebar ("Open admin tools").

- [ ] Tests: Overview renders member/gender tiles and an 8-bar chart with accessible label; Report table rows + total row, "Download as spreadsheet" links to the CSV endpoint with token (fetch → blob); Members: search, role change (member ↔ admin), reset PIN, delete with confirm, rows show photo and gender; Settings "Use my location" fills lat/lng from `getPosition`, save shows validation errors; Deleted lists items with "Restore".
- [ ] Fail → implement → pass. Commit `frontend: manager pages`.

### Task 12: Run both together and finish docs

**Files:** `hop-portal/README.md`, `frontend/README.md`, `backend/README.md`.

- [ ] Start backend (`uvicorn app.main:app --reload --port 8000`) and frontend (`npm run dev`), seed a manager, and walk through in a browser (Playwright, phone and desktop sizes): sign up → check in with a mocked location inside and outside the fence → admin posts video and announcement → member sees messages badge → manager sees report. Fix anything broken.
- [ ] READMEs: setup, env vars, run, test, how to set the church location, deploy notes (Postgres URL, `CORS_ORIGINS`, HTTPS required for GPS on phones).
- [ ] Full test suites pass in both folders. Commit `docs: run instructions`.
