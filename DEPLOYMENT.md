# Deployment

* **Local / office server (Windows 11):** native PostgreSQL 16 + `run.ps1` (docs/INSTALLATION_WINDOWS.md). No Docker needed.
* **Optional containers:** `docker-compose.yml` starts PostgreSQL 16 and the backend (Java 21). Copy `.env.example` to `.env`, set DB_PASSWORD
  and JWT_SECRET, then `docker compose up --build`. Not exercised in the authoring environment.
* **Frontend:** `npm run build` in `frontend/` produces static files; serve them from any static host. The API address is set with `REACT_APP_API_URL`.
  GitHub Pages can show the public pages only, because it cannot run the backend.
* **Settings:** every secret comes from environment variables / `.env` (never committed): `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`
  (32+ bytes), optional `MAIL_*`, `GEO_*`, `APP_PUBLIC_URL`, `CORS_ALLOWED_ORIGINS`. See `.env.example`.
* **Before going live:** set up backups (backup.ps1), HTTPS in front of both parts, your own geocoding/routing endpoints instead of the public
  OpenStreetMap servers (fair use only), real SMTP if e-mail is wanted, and change nothing in `application.properties` that disables validation.
