# Next.js + FastAPI starter

A small full-stack starter with a Next.js App Router frontend, a FastAPI API,
and SQLAlchemy connected to SQLite by default. The home page checks that the
API and its database are reachable.

## Requirements

- Node.js 20.9 or newer
- Python 3.10 or newer

## Start the backend (PowerShell)

From the project root:

```powershell
py -m venv backend\.venv
backend\.venv\Scripts\python -m pip install -r backend\requirements.txt
Set-Location backend
.\.venv\Scripts\python -m uvicorn app.main:app --reload
```

The API is at <http://localhost:8000>, interactive API docs are at
<http://localhost:8000/docs>, and `GET /health` checks the database connection.
SQLite creates `backend\app.db` automatically when the health endpoint is first
called.

## Start the frontend

In a second terminal, from the project root:

```powershell
Set-Location web
Copy-Item .env.local.example .env.local
npm run dev
```

Open <http://localhost:3000>. The page should report that both the API and
database are connected.

## Database configuration

SQLite is the zero-configuration default. To use another SQLAlchemy-supported
database, set `DATABASE_URL` in the backend process environment and install its
database driver. For example, the URL can be supplied before starting Uvicorn:

```powershell
$env:DATABASE_URL = "postgresql+psycopg://user:password@localhost:5432/app"
```

Set `CORS_ORIGINS` to a comma-separated list of allowed frontend origins when
needed. See `backend\.env.example` for the default values; the application reads
environment variables directly and does not load `.env` files.
