# Verification report (exact, as run in the authoring sandbox)

The sandbox had Java 21 (runtime only, no Maven), Node/npm, PyPI and an embedded PostgreSQL 16.2. It had **no Maven, no Maven Central access, no Windows, no browser with GPS, and no access to Nominatim, OSRM or an SMTP server.** That is why every backend item below is "written, not run".

## Passed (actually executed in the sandbox)
| Check | Result |
|---|---|
| Frontend tests (`react-scripts test`) | **16 suites, 94 tests, 0 failed, 0 skipped** |
| Frontend production build | **Compiled successfully** (no lint warnings) |
| English/Tamil key parity | all keys present in both languages (part of the tests) |
| Real-browser suite (`e2e/run_all.sh`: headless Chromium, built app, stand-in API, emulated geolocation) | **18 of 18 passed** (see e2e/E2E_RESULTS.md) |
| Real-browser accessibility (axe-core WCAG 2.0/2.1 A+AA incl. colour contrast, `e2e/axe_matrix.sh`) | **0 violations** on 32 pages x 5 configurations (light/dark, English/Tamil, desktop/390 px). The first scan found 8 real problems (low contrast in light and dark mode, unnamed buttons/selects/map marker); all fixed |
| Defect found by the browser run | address search inside the complaint form was a nested form that could submit the complaint; fixed, regression test added |
| Automated accessibility (axe-core) on 5 forms in jsdom | 0 violations |
| Complaint form flow with mocked GPS and APIs | passed: automatic GPS marker, address, category + subcategory, submit payload with the real coordinates; GPS refused sends no coordinates |
| Pending / resolved report page, CSV (formula guard) and real PDF generation | passed |
| PostgreSQL migrations V1, V2, V3 applied with psql on a real PostgreSQL 16.2 | all applied; 24 tables; 3 roles, 8 categories, 4 SLA policies seeded |
| PostgreSQL constraints exercised on that database | rejected: e-mail duplicate differing only by case, latitude 95, longitude 181, one coordinate without the other, invalid status, rating 9, Sub Admin invitation without department, Admin invitation with department, inverted service area, subcategory duplicate differing only by case |
| Importer SQL (TRUNCATE ... RESTART IDENTITY CASCADE, sequence reset) on real PostgreSQL | worked; next generated id continued after imported ids |
| Entity-to-schema check (names and coarse types, V1+V2) | 0 missing columns |
| Java sources and tests parsed with javac | 0 syntax errors (a full semantic compile is impossible without the libraries); one real defect (a lambda capturing a reassigned variable in EnrollmentService) was found by review and fixed |
| Original MySQL migration files V1-V4 | byte-identical to the uploaded zip (SHA-256 in docs/MYSQL_MIGRATION_CHECKSUMS.txt) |
| `npm audit` (production dependencies) | axios, jsPDF (+ dompurify, autotable), follow-redirects upgraded to fixed versions; 85 findings remain, almost all in the react-scripts build toolchain (not shipped to the browser). One shipped library still has advisories: react-router 6.30.6 (fix exists only in major version 7, which this build's test runner cannot load). The app never navigates to user-supplied URLs, so the open-redirect advisory is not reachable |

## NOT run (must be verified on your Windows 11 computer)
| Item | Why | How |
|---|---|---|
| Backend compilation and all backend tests (82 existing + about 40 new: AccountAccessTest, AuthPortalTest, TokenHasherTest, GeoServiceTest, DraftAndAreaServiceTest, NotificationPreferenceTest, SecurityAlertServiceTest, ImporterFixRowTest, ...) | no Maven / Maven Central | `.\test.ps1` |
| Flyway engine on PostgreSQL + Hibernate `ddl-auto=validate` | needs Maven | `.\test.ps1 -Postgres` (PostgresFlywayMigrationTest) |
| MySQL to PostgreSQL data import (the Java importer) | no MySQL here | `.\migrate-mysql-to-postgres.ps1` |
| Real GPS on a phone, real address lookup, real routing | geolocation was only emulated; no network access to the providers | open the complaint form on a phone (HTTPS or localhost) and a PC; use the Directions button |
| E-mail sending | no SMTP | set MAIL_* or MAIL_LOG_LINKS=true |
| Browser end-to-end flows against the REAL backend (your 20 scenarios) | no backend here (the 18 browser checks above use a stand-in API) | checklist in docs/INSTALLATION_WINDOWS.md section 7 |
| PowerShell scripts, Docker files | no Windows, no Docker | run them |
| Physical phone, keyboard-only walk-through, screen reader, pages with real data (the stand-in returns empty lists) | no device or assistive technology | manual |

## Known risks in unrun code
* The backend was written without a compiler. Expect that a few compile errors or Hibernate validation mismatches may appear on the first `mvn` run; they will be reported clearly by Maven. If `ddl-auto=validate` blocks startup, send me the message.
* Flyway 9.22 (managed by Spring Boot 3.2.3) may log a "newer PostgreSQL version" warning for PostgreSQL 16; that is a warning, not an error.
* The public OpenStreetMap Nominatim and routing servers are fair-use only. Replace them for real traffic (GEO_* settings).
* Tamil wording was written without a native-speaker review.
