> **Superseded:** the current register is `docs/FEATURE_REGISTER_100.md`. This older file is kept only as history.

# SCIMS Feature Registry

## Follow-up run (8 December 2026) - newer than every section below
* PowerShell 7.7: all four scripts parse. The database-init SQL from `setup.ps1`, run against MySQL 8.0.46: 8/8 awkward passwords log in. With 5.1-style ASCII piping (simulated) non-ASCII passwords fail, so `setup.ps1` now rejects them (new check parsed and its pattern tested; interactive script not run). Windows PowerShell 5.1 itself: not run.
* Chromium with a stand-in API that fails data requests: 39 page visits per language and width (English/Tamil, 1280 and 375 px) with no crash or blank page. Fixed sideways scrolling at 375 px (`index.css`); re-run shows none. Pages filled with real data were not checked.
* Chromium: two tabs with an expired token made one refresh and no reuse; GPS denial showed the fallback and typed coordinates placed a pin.
* Still blocked: Maven build, Spring tests, Flyway engine, Hibernate validation, real API, end-to-end flows. The CI workflow (`.github/workflows/ci.yml`) runs the first four on a pull request.


## Current status (8 December 2026) - this section supersedes older statements below
Statuses: **T** = IMPLEMENTED AND TESTED, **NF** = IMPLEMENTED, NOT FULLY TESTED, **P** = PARTIALLY IMPLEMENTED, **N** = NOT IMPLEMENTED, **B** = BLOCKED BY ENVIRONMENT.

| Feature | Status | Source / endpoints / migration | Tests run and result | Limitation |
|---|---|---|---|---|
| Frontend build and Jest suite | T | `frontend/` | 55/55 pass; `CI=true npm run build` passes | no browser run |
| Browser token refresh | T (fake transport) | `api/index.js` | `api/refresh.test.js` 6/6 | not run against the API; cross-tab lock not exercised |
| Migrations V1-V4 | NF | `db/migration` | applied with the mysql client on MySQL 8.0.46: clean database, and over `sql/schema.sql` tables with one user row (kept); V4 re-run | not run through Flyway; Hibernate validate not run |
| Entity columns vs schema | NF | `entity/` | script: 149 mapped fields, no missing column | names only, not types |
| Pure Java logic (geo, password, area, survey, paging, limiter, seed policy) | T | `util/`, `config/SeedPasswordPolicy` | 39/39 JUnit 5 | |
| Refresh rotation, reuse, logout, logout-all (`/auth/*`, V4) | NF / B | `RefreshToken*`, `AuthController` | none run (needs Spring jars) | `RefreshTokenServiceTest` updated, not run |
| Citizen map (`GET /citizen/complaints/map`) | NF / B | `ComplaintServiceImpl` | code review only | |
| Bulk assign (`PATCH /{admin,subadmin}/complaints/bulk/assign`) | NF / B | `StaffMapController` | code review only | |
| Roles, ownership, department isolation | NF / B | `SecurityConfig`, services | code review of the paths above and evidence files | not a full endpoint audit |
| Dashboards, notifications, announcements, surveys, reports, saved filters, retention | NF / B | see sections below | not re-reviewed or run in this pass | |
| English / Tamil | T (key parity) | `i18n/` | `keys.test.js` | Tamil needs native review |
| Backend compile (`mvn clean verify`) | B | | all Java files parse; Maven Central unreachable | **compile errors may remain** |
| Windows scripts, end-to-end flows | B | `*.ps1` | not run | |
| Project LICENSE | N | | | owner decision |

### Fixed in this pass
1. Production build failed (`import/first` in `i18n/translations.js`).
2. Two failing tests: empty `role="alert"` in `LocationPicker`.
3. Browser refresh: logout-all with an expired token did not reach the server; a network/5xx error signed the user out; tabs could spend the same single-use token; a refresh finishing after sign-out restored tokens.
4. Server: logged-out / revoke-all tokens were treated as theft when presented again; detected reuse left access tokens valid. (Not compiled or run.)
5. Local dev server served the app under `/sv__scims` while `run.ps1` opens `/` (`frontend/.env.development`).


Every feature appears once, in exactly one of four groups.

* **A. Already implemented and retained** - existed before this upgrade and was preserved. The "earlier status" is what the previous registry said; it was **not re-run** here unless a verification note says so. Some retained features were modified for security or i18n; those changes are listed in group B.
* **B. Newly implemented** - written in this upgrade. Each row says what was actually **executed** offline and what is **NOT TESTED**.
* **C. Implemented but not tested** - the NOT TESTED summary: code is written, but nothing about it has been run beyond syntax parsing. Every group B row not marked "Executed (unit)" belongs here too.
* **D. Still incomplete** - not built, partly built, or needing a decision.

"Executed (unit)" = a unit test of the pure logic ran in a stand-in harness (see TESTING.md). It never means the screen, API, database or a browser was exercised.

## A. Already implemented and retained
| ID | Feature | Earlier status |
|----|---------|----------------|
| UI-001 | 10 color themes via CSS variables | Verified |
| UI-002 | Light/dark/system appearance, persisted | Verified |
| UI-003 | Custom accent with auto-contrast text | Verified |
| UI-004 | 8 layout presets changing sidebar/spacing | Written |
| UI-005 | Glass surfaces with reduced-motion and no-blur fallbacks | Written |
| UI-006 | Settings: density, text size, motion, language | Written |
| UI-007 | Skeleton loaders, empty states, floating top bar | Written |
| I18N-001 | English/Tamil: homepage, nav, auth, notifications, reports, SLA, audit, help, settings | Verified |
| HP-001 | Redesigned homepage | Verified |
| AUTH-001 | Login/register redesign, no demo credentials, translated | Written |
| SEC-001 | Credentials from environment; no default passwords; no seeded users in SQL | Written |
| SEC-002 | Per-IP rate limiting (login/register/writes), configurable | Written (logic Verified) |
| SEC-003 | Security headers (nosniff, frame deny, HSTS, CSP, referrer) | Written |
| SEC-004 | Authenticated evidence access with ownership/department check, magic-byte validation, path-traversal guard | Written (logic Verified) |
| NOT-001 | Persistent notifications: submitted, assigned, status, resolved, reopened, SLA warning, escalated | Written |
| NOT-002 | Bell with unread count, list, mark read/all read | Written |
| AUD-001 | Append-only audit log with redaction; login success/failure, complaint lifecycle, evidence views, SLA, exports | Written |
| AUD-002 | Audit log viewer with filter and paging | Written |
| SLA-001 | Configurable SLA policies (global and per department, per priority) | Written |
| SLA-002 | Due-date calculation on creation and reopen | Written |
| SLA-003 | Scheduled warning and two-level escalation, multi-instance safe | Written |
| WF-001 | Lifecycle transition validation | Written (logic Verified) |
| WF-002 | Assign complaint to a department Sub Admin | Written |
| WF-003 | Citizen reopen (14 days), confirm, 1-5 rating + comment | feedback cols |
| WF-004 | Reference numbers (`SCIMS-YYYY-NNNNNN`) | Written (logic Verified) |
| INT-001 | Duplicate detection: flag at >=0.75, citizen hints >=0.5 (no titles), staff view with titles | Written (logic Verified) |
| REP-001 | Summary report: status, priority, category, department, avg resolution, SLA %, overdue, escalated | ReportCalculatorTest |
| REP-002 | CSV export with formula-injection protection, audit-logged | Written (logic Verified) |
| REP-003 | Reports page with date/department filters | Written |
| DB-001 | Flyway migrations V1 (idempotent baseline) + V2 | Written |
| OPS-001 | Windows scripts: check-environment, setup, run, stop | Written |
| OPS-002 | GitHub Actions CI + Pages deploy | Written |
| HELP-001 | Help centre (Tamil/English) | Written |
| CORE-* | Complaint submit/track, categories, departments, users, GPS map, status history, role dashboards | Existing |

## B. Newly implemented in this upgrade
| ID | Feature | Where | Executed offline | NOT TESTED |
|----|---------|-------|------------------|------------|
| MAP-001 | High-accuracy GPS capture: best reading over ~12 s, reported accuracy in metres, capture timestamp, retry, permission-denied / unavailable / timeout / insecure-context messages, accuracy bands (good/fair/poor) with an honest limitations note | `components/map/LocationPicker.js`, `utils/geo.js` | Executed (unit): `geo.test.js` (bands, best-reading choice, error kinds) | Behaviour with a real device/browser; `LocationPicker.test.js` written, not run |
| MAP-002 | Manual pin: click to place, draggable marker, typed latitude/longitude fallback (keyboard/screen reader), clear label for GPS / manual / GPS adjusted by hand; the empty map is only a view (never stored, never a marker) | `LocationPicker.js`, `mapConfig.js` | Executed (unit): coordinate validation incl. boundaries and `0,0` | Dragging and clicking in a browser |
| MAP-003 | Server-side coordinate validation: pairing, ranges, `0,0`, NaN/Infinity, accuracy limits, stale/future GPS timestamps, rounding to 6 decimals, provenance rules | `GeoValidator`, `ComplaintServiceImpl.createComplaint` | Executed (unit): `GeoValidatorTest` 10/10 | Through the real API |
| MAP-004 | Location provenance stored: `location_source`, `location_captured_at`, `landmark`; existing coordinates labelled `GPS` | migration V3, `Complaint`, DTOs | - | V3 on MySQL; Hibernate validate |
| MAP-005 | One shared map: bundled SVG pins (colour = status, size/ring/"!" = priority, dashed = SLA overdue), grid clustering without a new dependency, cluster click zooms or lists complaints, accuracy circle only for genuine GPS, legend, reset, full-screen, loading / empty / error states, tile-failure banner with retry, accessible table alternative; no third-party icon CDN; OpenStreetMap attribution kept | `components/common/ComplaintMap.js`, `components/map/*` | Executed (unit): clustering, 5000-point timing, HTML escaping | Rendering, interaction, performance in a browser; `ComplaintMap.test.js` written, not run |
| MAP-006 | Staff map explorer: filters by status, priority, category, department (Super Admin), dates, search; saved filters; area-density overlay; truncation notice; stale-response guard | `StaffMapExplorer.js`, `/admin|subadmin/map/complaints` | Executed (unit): filter parsing logic is in `ComplaintFilterTest` (written, not run) | Endpoints, department isolation on the map, UI |
| MAP-007 | Area analytics (~1 km cells, exact counts for staff, by department for Sub Admin) | `AreaAggregator`, `AreaAnalyticsService` | Executed (unit): `AreaAggregatorTest` 5/5 | Endpoints, SQL on MySQL |
| MAP-008 | Map integrated in: citizen complaint form, citizen tracking (shows "no location recorded" when none), Super Admin dashboard (compact) and map page and complaint detail, Sub Admin dashboard (compact), map page and complaint detail, public area summary | pages listed | - | all screens |
| COM-001 | Public, privacy-safe area summary (k-threshold 5, minimum 3, rounded cell centres, 90-day window, 5-minute cache, per-IP rate limit) | `PublicController`, `PublicAreaSummary.js` | Executed (unit): suppression rules | Endpoint, page, rate limit |
| COM-002 | Community announcements with Super Admin draft/publish/unpublish/edit/delete, severity, audience (everyone/citizens/staff), schedule window; banner for signed-in users; public list | `AnnouncementService`, `AdminAnnouncements.js`, `AnnouncementBanner.js` | - | all |
| COM-003 | Citizen surveys: rating / single choice / free text, draft-open-closed lifecycle, one response per citizen (DB unique), anonymous aggregated results | `SurveyService`, `AdminSurveys.js`, `CitizenSurveys.js` | Executed (unit): `SurveyValidatorTest` 4/4 | all else |
| COM-004 | Saved complaint filters stored per user (admin and sub-admin lists, map), validated flat JSON, 20 per scope | `PreferenceService`, `SavedFilters.js` | - | all |
| COM-005 | Customisable dashboard widgets: show/hide and reorder on all three dashboards, persisted per user in the database | `DashboardWidgets.js`, dashboards | - | all |
| COM-006 | Bulk status update with per-complaint permission and transition checks and a per-item result (max 100) | `StaffMapController`, `BulkBar.js` | - | all |
| COM-007 | Data retention: preview, confirmed archival of closed/rejected complaints older than N days (min 90), restore, optional nightly auto-archive, "show archived" filter; nothing deleted | `RetentionService`, `AdminRetention.js` | - | all |
| COM-008 | Keyboard shortcuts (`g` then `d/c/n/m/r/s/h`, `/`, `?`, `Esc`) with a discoverable help dialog and top-bar button | `Layout.js`, `ShortcutsHelp.js` | - | browser use |
| FILT-001 | Complaint lists and the map share one filter model (status, category, department, priority, dates, escaped text search, archived) | `ComplaintFilter`, `ComplaintSpecs` | - (`ComplaintFilterTest` written, not run) | queries on MySQL |
| INT-002 | Duplicate hints now shown on the citizen complaint form (references and status only); the API existed but was not wired to the form | `ComplaintForm.js` | - | UI |
| I18N-002 | Complete English and Tamil interface: all legacy pages, shared components, map, community screens, validation and error messages; locale-aware dates; status/priority/role labels | `i18n/*`, all pages | Executed: 718 keys in both languages, placeholder parity, no hard-coded English text found by the scan | Reading it on screen; **Tamil wording was written by the assistant and needs native review** |
| SEC-005 | Deactivated accounts' tokens rejected immediately | `JwtAuthenticationFilter` | - | all |
| SEC-006 | Role violations return 403 (previously 401, which logged people out); cross-user/department access returns 404 | `GlobalExceptionHandler`, `ComplaintServiceImpl` | - | all |
| SEC-007 | Password policy 10-64 chars, upper/lower/digit, common-password and email-name checks, 72-byte BCrypt limit; mirrored in the UI; Sub Admin passwords covered; blank password on Sub Admin update no longer rejected | `PasswordPolicy`, `passwordPolicy.js` | Executed (unit): 4 Java + 3 JS tests | API path |
| SEC-008 | JWT secret validated at start-up, issuer claim, configurable lifetime | `JwtUtils` | - | start-up |
| SEC-009 | Per-account failed-login throttle (429), audit entries `LOGIN_BLOCKED` | `AuthServiceImpl` | Executed (unit): limiter 2/2 | integration |
| SEC-010 | Forwarded-header trust defaults to none; CORS headers allow-listed; per-IP limit on public reads; clamped paging; fixed message for malformed requests | config, filters | - | all |
| SEC-011 | Optimistic locking on complaints, 409 on conflict | `Complaint.version`, handler | - | concurrency |
| DB-002 | Migration V3 (columns, indexes, 7 tables, back-fill) | `V3__location_community_retention.sql` | - | **never executed**; MySQL CI job written |
| OPS-003 | Windows `.env` written without a byte-order mark and tolerated if present; timezone pin for new installs | `setup.ps1`, `run.ps1` | - | Windows |
| OPS-004 | CI: MySQL 8 service job running the Flyway migration test; `--passWithNoTests` removed | `ci.yml` | - | GitHub run |
| DOC-001 | All documentation updated; NOTICE.md (attribution, tile policy, licence notes); feature-request template | repo root | - | - |

## C. Implemented but not tested
Everything in group B marked "NOT TESTED" above, in particular: **V3 on MySQL/Flyway, the whole Spring application context with the new beans, every new REST endpoint, every new and changed screen in a browser, real GPS, and the Windows scripts.** Retained features that were modified (complaint list/detail pages, dashboards, auth, security filter chain) also have not been re-run end to end.

## D. Still incomplete
| ID | Gap | Why |
|----|-----|-----|
| GAP-001 | Refresh/revocation (V4, `RefreshTokenService`, `/auth/refresh|logout|logout-all`) is written but has never run: no MySQL, server or browser here. Tokens stay in `localStorage` (XSS exposure), not HttpOnly cookies | needs `mvn verify` + a live API test |
| GAP-002 | Audit log immutability only at JPA level; DB trigger is documented, not applied | needs DB privileges |
| GAP-003 | No address search / reverse geocoding | deliberate: public Nominatim forbids autocomplete/heavy use and would send user input to a third party; address and landmark are typed text |
| GAP-004 | Citizen "my complaints" map (`GET /citizen/complaints/map`, `/citizen/map`) written, NOT TESTED in a browser or against a database | needs live test |
| GAP-005 | Retention archives only; no automatic deletion or anonymisation of personal data | policy must be set by the organisation |
| GAP-006 | Bulk assign written (`/{admin,subadmin}/complaints/bulk/assign`, `BulkBar`), NOT TESTED; no bulk priority change | needs live test |
| GAP-007 | Dashboard widgets can be shown/hidden and reordered, not resized | not built |
| GAP-008 | Legacy tables/forms use the shared design system and new shared components but were not individually re-laid-out or visually reviewed; no WCAG audit or screen-reader pass | no browser available |
| GAP-009 | Tamil translations unreviewed by a native speaker | see I18N-002 |
| GAP-010 | End-to-end workflows 1-15, MySQL upgrade/restore drill, Windows scripts, load behaviour of 2000-point maps | no MySQL/Windows/browser available |
| GAP-011 | Public OpenStreetMap tiles are not suitable for heavy production traffic | policy; configure your own tile server |
| GAP-012 | Dependency licence review (React-Leaflet's licence in particular) and a project `LICENSE` file | owner decision, see NOTICE.md |
| GAP-013 | Dashboards/reports count archived complaints; lists, maps and area analytics hide them | design choice; revisit if archived data should be excluded from KPIs |

## E. Offline verification pass (latest session) - evidence only, no feature changes
Environment: JDK 21 runtime, Node 22, esbuild. **No Maven, no MySQL, no network, no browser, no Windows.** Nothing below was run against a database, a running server or a browser.

| Check | Result |
|-------|--------|
| Java syntax of all 152 backend files (JDK compiler, no dependencies on classpath) | Executed: no syntax errors; the only non-symbol error is the JUnit/Mockito static import that needs the missing jars. **Not** a compile or `mvn verify` result. |
| JSX/JS parse of every file under `frontend/src` (esbuild) | Executed: 0 failures. Not `npm run build`, not `npm test`. |
| i18n: English vs Tamil keys, empty values, placeholder parity, keys used in code | Executed: 718/718 keys, 0 missing, 0 extra, 0 empty, 0 placeholder mismatches, 588 literal keys used in code all defined (`status.*`/`priority.*` are dynamic and all enum values exist). Tamil wording still needs native review (GAP-009). |
| V3 migration read-through: referenced columns (`priority`, `created_at`, `latitude`, `longitude`) exist in V1/V2; new FKs target `users(id)` BIGINT | Executed (manual review). **V3 has still never been run on MySQL.** |
| Entity table names vs migration tables | Executed: every entity table is created by V1-V3. Column-by-column Hibernate validation NOT TESTED (`DDL_AUTO=validate` on a real MySQL is the check). |
| Security config read-through: `/admin/**` ADMIN, `/subadmin/**` SUB_ADMIN, `/citizen/**` CITIZEN, `/public/**` GET only, deactivated-account tokens rejected in `JwtAuthenticationFilter` | Executed (manual review). Behaviour NOT TESTED. |
| Secrets scan; archive has no `.env`, `node_modules`, `target`, logs | Executed: none found. `.env.example` has only the placeholder `change-me`, which `JwtUtils` rejects for the JWT secret. |
| PowerShell scripts: ASCII only, no BOM, no personal paths | Executed. PowerShell itself NOT available, so the scripts were **not parsed or run**. |
| **Fix:** `setup.ps1 -InitDatabase` now escapes backslashes as well as quotes in the DB password inside `CREATE USER` | Written; NOT TESTED (needs Windows + MySQL) |

Not run in this session: `mvn clean verify`, `npm test`, `npm run build`, MySQL/Flyway, any security/IDOR test against a live API, GPS, mobile layout, end-to-end flows. The status of those items in groups B and C is therefore unchanged. Groups A-D above are not re-classified: **no item moved to "verified" in this session.**

## F. Defect found and fixed by compiling (latest session)
`GlobalExceptionHandler` declared `handleResourceNotFound`, `handleBadRequest`, `handleUnauthorized`, `handleConflict` and `handleMalformed` twice. Duplicate method signatures are a compile error, so **the previous archive could not have built with `mvn`**, in spite of the earlier syntax-only check. The duplicates were removed, keeping the variant that returns `GeoValidator`'s user-safe messages. Found by re-running the JDK compiler with the error cap lifted and filtering out dependency noise.
Limit: without Spring/Lombok jars a full compile is impossible here, so other compile errors (types, Lombok-generated members, generics) can still exist. **`mvn clean verify` has still not been run by anyone.**

## G. Features written in the latest session (all NOT TESTED)
| ID | Feature | Files | Evidence |
|----|---------|-------|----------|
| AUTH-R1 | Refresh-token rotation, reuse detection, logout, logout-all, token-version revocation, Sub Admin password reset revokes sessions | `V4__token_refresh_revocation.sql`, `RefreshToken*`, `RefreshTokenService`, `JwtUtils`, `JwtAuthenticationFilter`, `AuthController`, `api/index.js`, `AuthContext.js`, `SettingsPage.js` | JSX parses; `RefreshTokenServiceTest` (Mockito, **not run**) |
| MAP-C1 | Citizen "my complaints" map | `CitizenComplaintController`, `ComplaintServiceImpl.citizenMapPoints`, `CitizenMap.js`, route `/citizen/map` | JSX parses; no Java test |
| BULK-A1 | Bulk assignment | `StaffMapController`, `BulkBar.js` | JSX parses; no Java test |
| I18N-N | 11 new keys, English and Tamil | `translations.extra.js` | parity executed: 729/729 |

Behaviour change: the default access-token lifetime is now 1 hour (was 24 h). Existing sessions keep working until their old token expires, then the browser has no refresh token and the user signs in once.
