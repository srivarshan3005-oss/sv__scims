# Testing

Current results and what is NOT yet verified: **docs/VERIFICATION_REPORT.md**. Per-feature status: **docs/FEATURE_REGISTER_100.md**.

| What | Command (PowerShell, project folder) | Needs |
|---|---|---|
| Everything on your machine | `.\test.ps1` | Java 21, Maven, Node |
| Backend only | `cd backend; mvn.cmd -B clean verify` | Java 21, Maven |
| Flyway + Hibernate validation on real PostgreSQL | set `SCIMS_PG_URL`, `SCIMS_PG_USER`, `SCIMS_PG_PASSWORD` (empty scratch database), then `.\test.ps1 -Postgres` | PostgreSQL 16 |
| Frontend unit tests | `cd frontend; npm test -- --watchAll=false` | Node |
| Frontend build | `cd frontend; npm run build` | Node |
| Browser tests and accessibility scan (frontend only) | see `e2e/README.md` | Python + Playwright |
| Same checks on GitHub for free | push the project to GitHub; `.github/workflows/ci.yml` runs frontend, backend, PostgreSQL and browser jobs | GitHub account |

Rules this project follows: a feature is VERIFIED only after a test of that feature actually ran; emulated geolocation, the stand-in API and mocks are always
named as such; anything that could not run is listed as NOT run.
