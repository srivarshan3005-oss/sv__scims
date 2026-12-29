# SCIMS 100-feature completion register (this upgrade)

Honest status. Nothing here is marked "verified" unless a test was actually executed in the authoring environment.

| Status | Meaning |
|---|---|
| FE-TESTED | Frontend code with automated tests that were run and passed. Backend half (if any) was **not** run. |
| UNVERIFIED | Implemented, but not executed here: the backend was never compiled or run (no Maven/Central access), or it needs a real device, provider or SMTP server. |
| PRE-EXISTING | Already in the uploaded project; not re-verified here. |
| PARTIAL | Only part of the feature exists; the gap is stated. |
| NOT DONE | Not implemented. |

Totals: FE-TESTED: 19, PARTIAL: 2, PRE-EXISTING: 53, UNVERIFIED: 26. NOT DONE: 0.

Features 1-100 are your numbering. A feature that "FE-TESTED" still needs the Windows verification in docs/VERIFICATION_REPORT.md.

| # | Feature | Status | Evidence | Notes |
|---|---|---|---|---|
| 1 | Citizen self-registration | UNVERIFIED | AuthController /auth/register; pages/RegisterPage.js (language field added, e-mail lower-cased); AccountEndpointAccessTest | Pre-existing, extended |
| 2 | Dedicated Citizen login | UNVERIFIED | pages/LoginPage.js portal=CITIZEN at /citizen/login; AuthServiceImpl.portalMatches; AuthPortalTest |  |
| 3 | Dedicated Admin login | UNVERIFIED | /admin/login; same portal check |  |
| 4 | Dedicated Sub Admin login | UNVERIFIED | /subadmin/login; same portal check |  |
| 5 | Secure Admin enrollment | FE-TESTED | EnrollmentService (invitation + one-time bootstrap token); pages/auth/EnrollPage.js; Auth.test.js (7 passing tests); backend unrun | Role fixed by invitation; first Admin via log token |
| 6 | Department-based Sub Admin enrollment | FE-TESTED | enrollment_invitations CHECK (role vs department) verified on real PostgreSQL; EnrollPage tests; backend unrun |  |
| 7 | Forgot-password workflow | FE-TESTED | AccountService.forgotPassword (neutral answer, 3/hour/address); ForgotPasswordPage test; backend unrun | E-mail needs SMTP or MAIL_LOG_LINKS=true |
| 8 | Secure password reset | FE-TESTED | hashed single-use token, atomic consume; ResetPasswordPage tests; backend unrun |  |
| 9 | Profile and e-mail management | UNVERIFIED | AccountController, AccountService, pages/AccountPage.js (builds; no page test) |  |
| 10 | Session and device-session management | UNVERIFIED | refresh_tokens user_agent/ip/last_used; /account/sessions; AccountPage |  |
| 11 | Interactive real map | PRE-EXISTING | Leaflet + OpenStreetMap tiles (components/common/ComplaintMap.js) |  |
| 12 | Automatic GPS location detection | FE-TESTED | LocationPicker autoDetect on form open; LocationPicker.auto.test.js (mocked geolocation) | Real device GPS NOT tested |
| 13 | Optional live location updates | FE-TESTED | "Follow my position" switch, off by default; test with mocked watchPosition | Real device NOT tested |
| 14 | Address and locality search | FE-TESTED | GeoService.search (Nominatim) + LocationPicker search box; tested with mocked geocoder | Real Nominatim NOT tested |
| 15 | Reverse geocoding | FE-TESTED | GeoService.reverse + LocationPicker; tested with mocked geocoder; GeoServiceTest (unrun) | Real Nominatim NOT tested |
| 16 | Draggable location marker | PRE-EXISTING | LocationPicker (existing) |  |
| 17 | Exact coordinate display | PRE-EXISTING | LocationPicker/ComplaintLocationCard (existing) |  |
| 18 | Actual GPS accuracy display | FE-TESTED | accuracy shown only from device reading; asserted in LocationPicker.auto.test.js |  |
| 19 | Automatic complaint location attachment | UNVERIFIED | ComplaintForm passes coordinates, source, accuracy, locality, postal code to POST /citizen/complaints; build only |  |
| 20 | Google Maps navigation | FE-TESTED | utils/navLinks.js; navLinks.test.js (URL formats, invalid coords rejected) |  |
| 21 | Apple Maps navigation where supported | FE-TESTED | driving/walking only (Apple has no cycling flag); navLinks.test.js |  |
| 22 | Real routing integration | UNVERIFIED | GeoService.route -> OSRM (routing.openstreetmap.de); DirectionsPanel; provider NOT contacted here |  |
| 23 | Walking, driving, cycling directions | UNVERIFIED | three profile endpoints configurable in application.properties; turn text from provider maneuvers (routeFormat tests pass) |  |
| 24 | Department-wise complaint map | PRE-EXISTING | StaffMapExplorer with department filter (existing) |  |
| 25 | Marker clustering and filters | PRE-EXISTING | existing clustering + filters |  |
| 26 | Unique complaint tracking number | PRE-EXISTING | existing code (see docs/FEATURE_REGISTRY.md of the uploaded project) | Status vocabulary kept: PENDING, IN_PROGRESS, RESOLVED, REJECTED, CLOSED; subcategories not added |
| 27 | Complaint lifecycle timeline | PRE-EXISTING | existing code (see docs/FEATURE_REGISTRY.md of the uploaded project) |  |
| 28 | Complaint assignment history | PRE-EXISTING | existing code (see docs/FEATURE_REGISTRY.md of the uploaded project) |  |
| 29 | Evidence image upload | PRE-EXISTING | existing code (see docs/FEATURE_REGISTRY.md of the uploaded project) |  |
| 30 | Multiple attachment support | PRE-EXISTING | existing code (see docs/FEATURE_REGISTRY.md of the uploaded project) |  |
| 31 | Complaint reopening | PRE-EXISTING | existing code (see docs/FEATURE_REGISTRY.md of the uploaded project) |  |
| 32 | Duplicate complaint assistance | PRE-EXISTING | existing code (see docs/FEATURE_REGISTRY.md of the uploaded project) |  |
| 33 | Department routing | PRE-EXISTING | existing code (see docs/FEATURE_REGISTRY.md of the uploaded project) |  |
| 34 | Priority management | PRE-EXISTING | existing code (see docs/FEATURE_REGISTRY.md of the uploaded project) |  |
| 35 | Complaint escalation | PRE-EXISTING | existing code (see docs/FEATURE_REGISTRY.md of the uploaded project) |  |
| 36 | Citizen-visible action history | PRE-EXISTING | existing code (see docs/FEATURE_REGISTRY.md of the uploaded project) |  |
| 37 | Resolution evidence | PRE-EXISTING | existing code (see docs/FEATURE_REGISTRY.md of the uploaded project) |  |
| 38 | Complaint search | PRE-EXISTING | existing code (see docs/FEATURE_REGISTRY.md of the uploaded project) |  |
| 39 | Advanced filtering | PRE-EXISTING | existing code (see docs/FEATURE_REGISTRY.md of the uploaded project) |  |
| 40 | Complaint export | PRE-EXISTING | existing code (see docs/FEATURE_REGISTRY.md of the uploaded project) |  |
| 41 | Department management | PRE-EXISTING | existing |  |
| 42 | Department dashboards | PRE-EXISTING | existing |  |
| 43 | Staff assignment management | PRE-EXISTING | existing |  |
| 44 | Staff workload view | UNVERIFIED | StaffInsightService + /admin/staff/workload; pages/admin/StaffPages.js (builds) |  |
| 45 | Department service-area configuration | UNVERIFIED | department_service_areas (CHECK verified on real PostgreSQL); DraftAndAreaService; AdminServiceAreas page; DraftAndAreaServiceTest unrun |  |
| 46 | Department complaint queues | PRE-EXISTING | existing |  |
| 47 | Department performance reports | PRE-EXISTING | existing |  |
| 48 | Restricted staff permissions | PRE-EXISTING | existing SecurityConfig + service checks |  |
| 49 | Staff activity history | UNVERIFIED | audit_logs by actor: /admin/staff/{id}/activity, /subadmin/my-activity |  |
| 50 | Department-level configuration | PRE-EXISTING | per-department SLA policies (existing) + service areas (new) |  |
| 51 | In-app notifications | PRE-EXISTING | NotificationService (existing) |  |
| 52 | Complaint submission notifications | PRE-EXISTING | NotificationService (existing) |  |
| 53 | Assignment notifications | PRE-EXISTING | NotificationService (existing) |  |
| 54 | Status-change notifications | PRE-EXISTING | NotificationService (existing) |  |
| 55 | Resolution notifications | PRE-EXISTING | NotificationService (existing) |  |
| 56 | Escalation notifications | PRE-EXISTING | NotificationService (existing) |  |
| 57 | Notification preferences | UNVERIFIED | user_preferences notify_* columns; NotificationService.allowed(); AccountPage toggles; NotificationPreferenceTest unrun |  |
| 58 | Read/unread notifications | PRE-EXISTING | existing |  |
| 59 | Notification history | PRE-EXISTING | existing |  |
| 60 | Optional e-mail notification integration | UNVERIFIED | MailService + preference "also send e-mail"; sends only if SMTP configured |  |
| 61 | Actual complaint count dashboard | PRE-EXISTING | existing |  |
| 62 | Pending complaint report | FE-TESTED | Pending complaint report page (/admin/reports/pending, /subadmin/reports/pending): status, date range, department filters, paging, CSV and PDF export. StatusReportPage.test.js (3 tests). Rows come from the existing complaint list endpoints (backend half not run) |  |
| 63 | Resolved complaint report | FE-TESTED | Resolved complaint report page (RESOLVED / CLOSED), same page component and tests as 62 |  |
| 64 | Department performance report | PRE-EXISTING | existing |  |
| 65 | Category-wise complaint report | PRE-EXISTING | existing |  |
| 66 | Locality-wise complaint report | UNVERIFIED | ReportExtras + /admin|subadmin/reports/extras; ReportsPage table; ReportExtrasTest unrun | Needs complaints created after upgrade (locality comes from the geocoder) |
| 67 | SLA compliance report | PRE-EXISTING | existing |  |
| 68 | Complaint ageing report | UNVERIFIED | ReportExtras ageing buckets; ReportsPage; ReportExtrasTest unrun |  |
| 69 | Date-range reporting | PRE-EXISTING | existing |  |
| 70 | CSV/PDF export | FE-TESTED | CSV: client export with spreadsheet-formula neutralising (csv.test.js) plus the existing server CSV. PDF: real PDF files built in the browser with jsPDF (pdfExport.test.js checks the %PDF header and %%EOF). Limit: built-in PDF fonts are Latin-1, so Tamil text shows as "?" in PDF (the file says so); use CSV for exact text |  |
| 71 | Tamil interface | FE-TESTED | i18n key-parity test passes (939 keys each); Tamil wording machine-authored, needs native review |  |
| 72 | English interface | FE-TESTED | same |  |
| 73 | Persistent language preference | UNVERIFIED | localStorage (existing) + users.preferred_language synced at login/profile |  |
| 74 | Accessible forms | FE-TESTED | Real Chromium + axe-core (WCAG 2.0/2.1 A and AA including colour contrast): 0 violations on 32 pages in 5 configurations (light/dark, English/Tamil, desktop/phone width), after fixing 8 real violations it found (contrast in light and dark mode, unnamed buttons/selects/map marker). Keyboard use and screen readers were NOT tested by hand |  |
| 75 | Mobile-responsive complaint submission | FE-TESTED | Real Chromium at 390 px (emulated phone): complaint form flow passes and no horizontal scrolling on 32 pages. Emulated viewport, not a physical phone |  |
| 76 | Draft complaint saving | UNVERIFIED | complaint_drafts + /citizen/complaint-draft; ComplaintForm autosave; build only |  |
| 77 | Attachment preview | PRE-EXISTING | existing |  |
| 78 | Citizen complaint history | PRE-EXISTING | existing |  |
| 79 | Complaint feedback | PRE-EXISTING | existing |  |
| 80 | Complaint reopening with a reason | PRE-EXISTING | existing |  |
| 81 | Backend-enforced RBAC | PRE-EXISTING | SecurityConfig; AccountEndpointAccessTest added (unrun) |  |
| 82 | Department-level data isolation | PRE-EXISTING | existing service checks |  |
| 83 | Audit logging | PRE-EXISTING | existing; many new account/enrollment events added |  |
| 84 | Login rate limiting | PRE-EXISTING | RateLimitFilter now also covers forgot/reset/enroll/bootstrap/verify |  |
| 85 | Secure password storage | PRE-EXISTING | BCrypt (existing); hashes preserved by the importer |  |
| 86 | Secure token lifecycle | UNVERIFIED | SHA-256-hashed single-use tokens, atomic consume, expiry; TokenHasherTest unrun |  |
| 87 | Input validation | PRE-EXISTING | existing + validation on new request records |  |
| 88 | File upload security | PRE-EXISTING | existing |  |
| 89 | Personal data access controls | PRE-EXISTING | existing |  |
| 90 | Security event monitoring | UNVERIFIED | Events are recorded and filterable (Admin > Audit log). NEW: SecurityAlertService raises an in-app SECURITY_ALERT to every Super Admin when one account shows 5+ failed / blocked / wrong-portal sign-ins in 15 minutes (cool-down 60 min). SecurityAlertServiceTest written; backend not run |  |
| 91 | Database backup and restore documentation | UNVERIFIED | docs/BACKUP_RESTORE.md, backup.ps1, restore.ps1 (scripts not run: Windows) |  |
| 92 | Database health monitoring | UNVERIFIED | /public/health + Admin > System health |  |
| 93 | Application health endpoint | UNVERIFIED | HealthController |  |
| 94 | Centralized error handling | PRE-EXISTING | GlobalExceptionHandler (existing) |  |
| 95 | Structured application logs | UNVERIFIED | key=value pattern with request id (RequestIdFilter) |  |
| 96 | API documentation | UNVERIFIED | API_DOCUMENTATION.md updated with new endpoints |  |
| 97 | Automated database migration checks | PARTIAL | PostgresFlywayMigrationTest written (needs Maven + PostgreSQL). V1+V2 SQL was applied and constraint-tested on a real PostgreSQL 16.2 here, but not through the Flyway engine |  |
| 98 | Automated frontend and backend tests | PARTIAL | Frontend 76/76 pass. Backend: existing 82 + about 30 new tests written, NOT run here |  |
| 99 | Responsive accessibility improvements | FE-TESTED | see 74 and 75 (automated checks only) |  |
| 100 | Complete installation and deployment documentation | UNVERIFIED | docs/INSTALLATION_WINDOWS.md and related docs; instructions not executed on Windows |  |

## Additions beyond the numbered list (this round)
| Addition | Status | Evidence |
|---|---|---|
| Subcategories (complaint form select, Admin > Categories manager, shown on complaint details) | FE-TESTED for the form flow; backend UNVERIFIED | V3 migration applied on real PostgreSQL 16.2 (case-insensitive uniqueness proven); ComplaintForm.flow.test.js submits subcategoryId 11; SubcategoryService / controller not compiled |
| Complaint form end-to-end flow with mocked APIs and mocked GPS | FE-TESTED | ComplaintForm.flow.test.js: automatic GPS, address, category, subcategory, submit payload with real coordinates; and GPS refused -> no invented location |
| Optional Docker files (Java 21 Dockerfile, docker-compose.yml with PostgreSQL 16) | UNVERIFIED | not built (no Docker) |

## Real-browser evidence (e2e/, 18 checks, all passed; frontend only)
Headless Chromium drove the built app against a stand-in API (`e2e/stub-api.js`). **The stand-in is not the backend**, and geolocation was **emulated** by Playwright (fixed coordinates 11.0168, 76.9558, accuracy 12 m), so these checks support the *frontend* half of items 1-10, 11-25, 26-40, 71-80 and do not turn any backend item into VERIFIED.
What was seen: three separate sign-in pages and public registration only for citizens; citizen register + sign in; wrong-portal refusal; Admin / Sub Admin sign in; forgot / reset password; invitation enrollment; Leaflet marker, coordinates, accuracy and address appearing with no click; submission storing GPS coordinates with source GPS, locality and subcategory; Google and Apple Maps links with the coordinates; route line and the distance/time exactly as returned; permission denied gives no marker and a working address-search fallback; Tamil switch persisting after reload; phone layout; accessibility.
A real defect was found and fixed by this run: the address-search box inside the complaint form was a nested `<form>`, so pressing Enter or Search could submit the complaint (now a div with a button; regression test added).
