# SCIMS final report

**Status: complete as far as this environment allows. It is NOT "fully verified".** The Java backend was written and reviewed but never compiled or run
here (no Maven, no Maven Central), and nothing was tested on a physical phone, with real GPS, or against the real map providers. Those parts are listed
below with the exact commands for your Windows 11 computer. No untested feature is labelled verified.

## What you get
One project (`SCIMS-FINAL`): React frontend, Spring Boot 3.2.3 backend, PostgreSQL 16 migrations, PowerShell scripts, optional Docker files, browser tests,
and the documents listed here.

| Need | Document |
|---|---|
| Install on Windows 11 | `docs/INSTALLATION_WINDOWS.md` (short form: `INSTALLATION.md`) |
| Move your old MySQL data | `docs/MIGRATION_MYSQL_TO_POSTGRESQL.md` |
| Backup and restore | `docs/BACKUP_RESTORE.md` |
| Test results, not-run list, known risks | `docs/VERIFICATION_REPORT.md` |
| Status of each of the 100 features | `docs/FEATURE_REGISTER_100.md` |
| API | `API_DOCUMENTATION.md` |
| Security model | `SECURITY.md` and the enrollment section of `docs/INSTALLATION_WINDOWS.md` |
| Remaining work | `docs/PROGRESS_AND_REMAINING.md` |

## Verified in the sandbox
* Frontend: 16 test suites, 94 tests passed; production build compiles with no warnings.
* Real Chromium against the built app and a stand-in API: 18 of 18 checks passed (emulated geolocation, not a GPS receiver); axe-core WCAG A/AA
  including colour contrast: 0 violations on 32 pages in 5 configurations (light/dark, English/Tamil, desktop/phone width).
* PostgreSQL 16.2: migrations V1-V3 applied by psql; constraints, case-insensitive e-mail uniqueness, coordinate checks, invitation rules and subcategory
  rules proven by deliberately inserting bad data; importer SQL (truncate, sequence reset) worked.
* Defects found by these runs and fixed: nested search form that could submit a complaint; 8 accessibility violations; a lambda capture error in the
  enrollment service; PostgreSQL null-parameter and case-sensitivity differences handled.
* Original MySQL migrations V1-V4 are byte-identical to what you uploaded.

## Not verified (run on your computer)
```powershell
.\check-environment.ps1 -InitDatabase
.\setup.ps1 -InitDatabase
.\test.ps1                      # mvn.cmd -B clean verify + frontend tests (backend never compiled here)
$env:SCIMS_PG_URL = "jdbc:postgresql://localhost:5432/scims_it"   # an EMPTY scratch database
$env:SCIMS_PG_USER = "scims"; $env:SCIMS_PG_PASSWORD = "<your password>"
.\test.ps1 -Postgres            # Flyway + Hibernate validate on real PostgreSQL
.\backup.ps1                    # before touching your MySQL data
.\migrate-mysql-to-postgres.ps1 # MySQL is only read; one transaction; report file
.\run.ps1                       # then follow the manual checklist (docs/INSTALLATION_WINDOWS.md, section 7)
```
Also unverified: real GPS on a phone, real address search and routing (public OpenStreetMap services, fair use only), e-mail sending, PowerShell scripts,
Docker files, keyboard-only and screen-reader use, Tamil wording (needs a native speaker). If you push the project to GitHub, `.github/workflows/ci.yml`
runs the backend build, the PostgreSQL migration test and the browser tests on GitHub's free runners and shows the real results.

## Known limitations (by design or by environment)
* Backend written without a compiler: expect to send me the first Maven or Flyway/Hibernate errors, if any.
* Status model kept as PENDING / IN_PROGRESS / RESOLVED / REJECTED / CLOSED (your list gave the Submitted/Acknowledged/Assigned flow only as an example); exceptional transitions require reasons.
* Mobile-number verification is not implemented: there is no free, reliable SMS channel. E-mail verification is.
* PDF files are generated in the browser with Latin-1 fonts, so Tamil text appears as "?" in PDF (the file says so); CSV keeps the exact text.
* Directions and address search use public OpenStreetMap services: fair-use only, may be unavailable; the app then says so and invents nothing. Google Maps and Apple Maps are links, not embedded (Apple Maps links offer driving and walking only).
* `npm audit`: 85 findings remain, almost all in the react-scripts build toolchain (not shipped). react-router 6.30.6 still has advisories whose fix needs major version 7; the app never navigates to user-supplied URLs.
* Emulated geolocation and the stand-in API prove frontend behaviour only.

## Feature totals (your 100 numbered features)
Totals: FE-TESTED: 19, PARTIAL: 2, PRE-EXISTING: 53, UNVERIFIED: 26. NOT DONE: 0.
FE-TESTED = the frontend part ran in tests and/or a real browser; UNVERIFIED = written but not run; PRE-EXISTING = already in your project and not re-tested.
No item is marked VERIFIED because no backend test has run yet.

## Files changed since the ZIP you first uploaded
103 added, 72 modified, 1 removed (full lists are in the version-control diff; the removed file is the MySQL-only migration test, replaced by `PostgresFlywayMigrationTest`).
