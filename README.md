# SCIMS — Smart Community Issue Management System

## Project Overview

A full-stack web application for community issue reporting and management.

- **Frontend**: React 18 + Bootstrap 5 (CRA)
- **Backend**: Spring Boot 3.2.3 + Spring Security + JWT
- **Database**: PostgreSQL 16 (Flyway migrations; the old MySQL scripts are kept only as history)

---

## What the final upgrade added
Accurate location capture (GPS with reported accuracy and timestamp, manual/draggable pin, typed coordinates, provenance label), one shared OpenStreetMap/Leaflet map used by citizens, Super Admin and Sub Admin (status/priority pins, clustering, filters, full-screen, legend, list alternative, tile-failure handling), privacy-safe public area summary, announcements, surveys, saved filters, customisable dashboards, bulk status updates, archival, keyboard shortcuts, complete English/Tamil interface, and a security pass (see SECURITY.md). Status of each item, including what is **not tested**, is in `docs/FEATURE_REGISTRY.md` and `TESTING.md`. Map data and tile-service notes: `NOTICE.md`.

## Documentation
INSTALLATION, DEVELOPMENT, ARCHITECTURE, DATABASE, API_DOCUMENTATION, SECURITY, DEPLOYMENT, TESTING, TROUBLESHOOTING, PRIVACY, CONTRIBUTING (repo root) and `docs/FEATURE_REGISTRY.md`.
Windows 11: `check-environment.ps1`, `setup.ps1`, `run.ps1`, `stop.ps1`.

## First-run accounts (no default passwords are published)

Set these environment variables before the first backend start (`setup.ps1` writes the Super Admin ones into `.env` for you):

| Variable | Purpose |
|----------|---------|
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Super Admin login (password: 12+ characters) |
| `SEED_SUBADMIN_ROADS_PASSWORD` | `road.admin@scims.com` (Roads Department) |
| `SEED_SUBADMIN_DRAINAGE_PASSWORD` | `drainage.admin@scims.com` (Sanitation Department) |
| `SEED_SUBADMIN_WATERLEAKAGE_PASSWORD` | `waterleakage.admin@scims.com` (Water Department) |
| `SEED_SUBADMIN_STREETLIGHT_PASSWORD` | `streetlight.admin@scims.com` (Electricity Department) |
| `SEED_SUBADMIN_PUBLICSAFETY_PASSWORD` | `publicsafety.admin@scims.com` (Public Safety Department) |

Every Sub Admin has **its own** password (12+ characters). An account is skipped, with a logged reason, if its variable is unset,
too short, equal to another account's password or to the Super Admin password, or contains the account's own email name.
The old single `SEED_SUBADMIN_PASSWORD` variable is ignored. Citizens register through the app, and Sub Admins can also be
created from the Super Admin screen instead of seeding them.

Existing databases: seeding never overwrites an account that already exists. If your Sub Admin accounts were created earlier with
one shared password, change each password from the Super Admin screen (edit Sub Admin, enter a new password).

> **Security note:** earlier revisions of this repository contained a default admin password in
> source and in `sql/` seed scripts. Treat any deployment that used it as compromised and rotate it.

---

## Prerequisites

| Tool    | Version        |
|---------|----------------|
| Java    | 21 (17 also compiles) |
| Maven   | 3.8+ (3.9 recommended) |
| Node.js | 20 or 22 LTS   |
| PostgreSQL | 16 |

---

## Quick Start

Windows 11: follow [INSTALLATION.md](INSTALLATION.md) (`check-environment.ps1`, `setup.ps1`, `run.ps1`).

Any OS, manually:

1. Create an empty database and user (`CREATE DATABASE scims_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`).
   **Do not import `sql/schema.sql`**: the tables are created by Flyway (`backend/src/main/resources/db/migration`) on the first backend start. The `sql/` folder is legacy reference only.
2. Copy `.env.example` to `.env`, fill it in, and export the variables into your shell. The backend reads **all** configuration from environment variables (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `CORS_ORIGINS`, `SEED_*`); there is nothing to edit in `application.properties`.
3. Backend: `cd backend && mvn spring-boot:run`  (API at `http://localhost:8080/api`).
4. Frontend: `cd frontend && npm ci && npm start`  (app at `http://localhost:3000`).

After the first successful start, remove the `SEED_*` variables.

---

## Project Structure

```
scims/
├── backend/                 Spring Boot API (Flyway migrations in src/main/resources/db/migration)
├── frontend/                React app (themes, layouts, English/Tamil)
├── sql/                     Legacy scripts, kept for reference only (superseded by Flyway)
├── docs/FEATURE_REGISTRY.md Feature list and verification status
├── *.ps1                    Windows 11 helper scripts
└── *.md                     INSTALLATION, ARCHITECTURE, DATABASE, API_DOCUMENTATION, SECURITY, TESTING, ...
```

## API

See [API_DOCUMENTATION.md](API_DOCUMENTATION.md) for the current endpoint list by role.

---

## Node.js Version Notes

React Scripts 5.0.1 has a known incompatibility with Node.js 22+ due to the `ajv-keywords` dependency. The `package.json` includes `overrides` to fix this automatically:

```json
"overrides": {
  "ajv": "^6.12.6",
  "ajv-keywords": "^3.5.2"
}
```

If you encounter the `MODULE_NOT_FOUND` error for `ajv-keywords`, run:
```bash
npm install --legacy-peer-deps
```

---

## File Uploads

Uploaded files are stored in the `uploads/` directory relative to the backend working directory:
- Complaint images: `uploads/complaints/{uuid}.jpg`
- Profile photos: `uploads/profiles/{uuid}.jpg`

They are served at: `http://localhost:8080/api/uploads/{path}`

---

## Remaining Runtime-Only Risks

Several things could not be run in the authoring environment (no Maven, no Windows, no GPS device). The exact list, with commands for your
computer, is in `docs/VERIFICATION_REPORT.md`; the per-feature status is in `docs/FEATURE_REGISTER_100.md`; the overall report is `SCIMS_FINAL_REPORT.md`.

## GitHub Pages and the backend (honest limits)

* The React frontend deploys to **GitHub Pages** via `.github/workflows/pages.yml` (base path `/sv__scims`, SPA fallback via `404.html`).
* GitHub Pages cannot run Spring Boot or PostgreSQL. On Pages you get the homepage, themes, layouts, settings and language switching; sign-in and complaints need a reachable backend.
* To connect a separately hosted backend, set the repository variable `SCIMS_API_URL` (for example `https://your-host/api`) and re-run the workflow.
* Full local run (Windows/Linux): PostgreSQL + `mvn spring-boot:run` in `backend/` + `npm start` in `frontend/`.
