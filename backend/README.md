# Backend: FastAPI API

## Files

| File | What it does |
|---|---|
| `app/main.py` | Starts the API, CORS, serves `/uploads`, plugs in the routers |
| `app/config.py` | Settings (read from `.env`) |
| `app/db.py` | Database connection |
| `app/models.py` | Database tables |
| `app/schemas.py` | Shapes of requests and responses |
| `app/security.py` | PIN hashing and sign-in tokens |
| `app/deps.py` | "Who is signed in" and role checks |
| `app/phone.py` | Ghana phone number clean-up |
| `app/geo.py` | Distance between two GPS points |
| `app/timeutil.py` | Ghana time and "last N Sundays" |
| `app/youtube.py` | Reads the video id from a YouTube link |
| `app/activity.py` | Writes to the manager's activity feed |
| `app/seed.py` | Creates the first manager |
| `app/routers/auth.py` | Sign up, sign in, me |
| `app/routers/users.py` | Photo, member list, roles, PIN reset, delete |
| `app/routers/deleted.py` | Restore deleted items (30 days) |
| `app/routers/settings.py` | Church location, radius, hours |
| `app/routers/checkins.py` | Sunday check-in, my Sundays, today's attendance |
| `app/routers/videos.py` | Service videos |
| `app/routers/announcements.py` | Announcements / messages |
| `app/routers/reports.py` | Manager overview, attendance report, CSV, activity |
| `tests/` | Automated tests, one file per area |

## Run it

```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # then edit JWT_SECRET, MANAGER_PHONE, MANAGER_PIN
python -m app.seed          # creates the first manager account
uvicorn app.main:app --reload --port 8000
```

Interactive API docs: http://localhost:8000/docs

## Test it

```bash
cd backend && python -m pytest -q
```

## Production notes

- Set `DATABASE_URL` to PostgreSQL, e.g. `postgresql+psycopg://user:pass@host:5432/hop`.
- Set a long random `JWT_SECRET`.
- Set `CORS_ORIGINS` to the frontend's web address.
- Serve over HTTPS: phones only share GPS location with secure (https) sites.
- After the first sign-in, the manager sets the church location in Church settings. Until then check-in answers "not_configured".
