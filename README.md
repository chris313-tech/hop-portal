# House of Power Ministry International — Church Portal

Members press **Present** on Sundays (only works at the church), watch service videos and read announcements.
Elders (admins) post videos and announcements and see today's attendance by males and females.
The manager sees everything: overview, activity, attendance report, members and roles, church settings, deleted items.

Two separate apps, each in its own folder:

| Folder | What | Details |
|---|---|---|
| `backend/` | FastAPI JSON API (Python) | `backend/README.md` |
| `frontend/` | React + Vite web app (TypeScript) | `frontend/README.md` |

## Quick start (two terminals)

```bash
# 1. backend  → http://localhost:8000  (API docs at /docs)
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # set MANAGER_PHONE and MANAGER_PIN
python -m app.seed              # creates the first manager
uvicorn app.main:app --reload --port 8000

# 2. frontend → http://localhost:5173
cd frontend
cp .env.example .env
npm install
npm run dev
```

## First steps after installing

1. Sign in as the manager (the phone and PIN from `.env`).
2. Open **Church settings**, stand inside the church, press **Use my location**, then **Save settings**.
   Set the check-in distance (default 150 m) and Sunday hours (default 08:00–13:00).
3. In **Members & roles**, make the elders `admin`.

## Tests

```bash
cd backend && pytest
cd frontend && npm test
```

## Going live

- Use PostgreSQL (`DATABASE_URL`), a long random `JWT_SECRET`, and set `CORS_ORIGINS` to the frontend address.
- Serve both over **HTTPS**: phones only share GPS location with secure sites.
- Times use Africa/Accra.
