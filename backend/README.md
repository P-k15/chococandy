# CHOCOCANDY Backend API

Django REST Framework backend foundation for the **CHOCOCANDY** storefront (`backend/`), intentionally decoupled from the React + Vite frontend under the repository root.

---

## Architecture & Planned App Boundaries

```
backend/
├── manage.py
├── requirements.txt
├── .env.example
├── .gitignore
├── config/
│   ├── settings/
│   │   ├── base.py      # Shared settings, PostgreSQL config, DRF, CORS, Logging
│   │   ├── dev.py       # Local development defaults (DEBUG=True, Vite CORS origins)
│   │   └── prod.py      # Production enforcement (SECRET_KEY, ALLOWED_HOSTS, security headers)
│   ├── api_views.py     # Foundation GET /api/ and GET /api/health/ views
│   ├── exceptions.py    # Standard JSON exception handler and 404/500 handlers
│   ├── tests.py         # Non-database foundation tests (SimpleTestCase + APIClient)
│   ├── urls.py
│   ├── asgi.py
│   └── wsgi.py
└── apps/                # Planned domain boundaries (business models deferred beyond Phase 6)
    ├── accounts/
    ├── products/
    ├── categories/
    ├── stores/
    ├── cart/
    ├── wishlist/
    ├── orders/
    └── events/
```

---

## Prerequisites

- **Python:** 3.11+ (verified with `Python 3.11.0`)
- **PostgreSQL:** 14+ (local host has PostgreSQL 18 at `127.0.0.1:5432`)

---

## Setup Instructions

### 1. Create and Activate Virtual Environment

From `backend/`:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

On macOS/Linux:

```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 2. Install Dependencies

```bash
pip install -r requirements.txt
```

Installed core packages:
- `Django==5.2.19`
- `djangorestframework==3.18.3`
- `django-cors-headers==4.9.0`
- `python-dotenv==1.2.4`
- `psycopg[binary]==3.3.8`

### 3. Configure Environment Variables

Copy `.env.example` to `.env` inside `backend/` (`.env` is gitignored and must never be committed):

```powershell
Copy-Item .env.example .env
```

Edit `backend/.env` with your local values:

| Variable | Purpose | Default / Example |
| :--- | :--- | :--- |
| `DJANGO_SETTINGS_MODULE` | Settings profile (`config.settings.dev` or `config.settings.prod`) | `config.settings.dev` |
| `SECRET_KEY` | Cryptographic signing key (required in `prod.py`) | Random secret string |
| `DEBUG` | Enable debug mode (`True` in local dev, `False` in prod) | `True` |
| `ALLOWED_HOSTS` | Comma-separated hostnames | `localhost,127.0.0.1` |
| `CORS_ALLOWED_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:5173,http://127.0.0.1:5173` |
| `DATABASE_NAME` | PostgreSQL database name | `cocodly_db` |
| `DATABASE_USER` | PostgreSQL role/username | `cocodly_user` |
| `DATABASE_PASSWORD` | PostgreSQL password | *(your secret password)* |
| `DATABASE_HOST` | PostgreSQL host | `127.0.0.1` |
| `DATABASE_PORT` | PostgreSQL TCP port | `5432` |
| `LOG_LEVEL` | Console log threshold (`DEBUG`, `INFO`, `WARNING`, `ERROR`) | `INFO` |

> `prod.py` refuses to start if `SECRET_KEY` is missing or uses a placeholder/`django-insecure-` prefix, or if `ALLOWED_HOSTS` is empty.

---

## PostgreSQL Setup & Migrations

This project is strictly configured to use **PostgreSQL** (`django.db.backends.postgresql`) with **no SQLite fallback**.

1. Connect to PostgreSQL as your superuser (`psql -h 127.0.0.1 -U postgres`) and create the application role and database:

```sql
CREATE USER cocodly_user WITH PASSWORD 'your_strong_password';
CREATE DATABASE cocodly_db OWNER cocodly_user;
GRANT ALL PRIVILEGES ON DATABASE cocodly_db TO cocodly_user;
```

2. Ensure `backend/.env` matches `DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_HOST`, and `DATABASE_PORT`.
3. Verify connectivity and apply Django's initial core migrations:

```bash
python manage.py check --database default
python manage.py migrate
```

---

## Running the Development Server

From `backend/` (with `.venv` activated):

```bash
python manage.py runserver 127.0.0.1:8000
```

The Vite frontend can continue running independently on `http://localhost:5173` or `http://127.0.0.1:5173`. Both origins are permitted in development CORS configuration.

---

## Phase 6 API Endpoints

### `GET /api/health/`
Returns `200 OK`:

```json
{
  "status": "ok",
  "application": "CHOCOCANDY API"
}
```

### `GET /api/`
Returns `200 OK` with basic API metadata:

```json
{
  "application": "CHOCOCANDY API",
  "status": "ok",
  "version": "0.1.0",
  "phase": "Phase 6 - Backend Foundation",
  "endpoints": {
    "root": "/api/",
    "health": "/api/health/"
  }
}
```

### Error Format
API errors (`404`, `405`, validation errors, unhandled exceptions) return a consistent JSON structure:

```json
{
  "success": false,
  "error": {
    "code": "not_found",
    "message": "Endpoint \"/api/unknown/\" was not found.",
    "status_code": 404
  }
}
```

---

## Verification & Testing Commands

```bash
# Validate Django configuration & settings
python manage.py check

# Confirm no pending uncreated model migrations exist in Phase 6
python manage.py makemigrations --check --dry-run

# Run foundation API, CORS, and error-handling tests (no database required)
python manage.py test config.tests --verbosity=2
```
