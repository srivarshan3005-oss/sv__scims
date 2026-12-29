# Architecture
```
Browser (React SPA) --JWT--> Spring Boot REST (/api) --JPA/Flyway--> PostgreSQL
   GitHub Pages (static)        controllers -> services -> repositories
```
* **Roles:** `ROLE_CITIZEN`, `ROLE_SUB_ADMIN` (scoped to one department), `ROLE_ADMIN`. URL rules in `SecurityConfig`, ownership/department checks in services.
* **Complaint lifecycle:** `PENDING -> IN_PROGRESS -> RESOLVED -> CLOSED`, plus `REJECTED`; allowed transitions in `ComplaintLifecycle`. Citizens can reopen (14 days), confirm and rate.
* **SLA:** `SlaService` resolves a policy (department, else global, else built-in hours) and sets `sla_due_at` on creation. `SlaScheduler` runs `SlaProcessingService` every 5 minutes: warns, escalates to level 1 at the deadline and level 2 after 24 h. State changes are conditional UPDATEs so multiple instances cannot double-process.
* **Notifications:** persistent rows in `notifications`, created by `NotificationService`; the UI polls the unread count every 60 s while visible.
* **Audit:** `AuditService` writes append-only `audit_logs` (entity is `@Immutable`, repository exposes save and search only). Secrets are redacted.
* **Evidence:** files live under `uploads/` and are served only by `EvidenceController` after an access check; content type is verified by magic bytes.
* **Duplicates:** rule-based Jaccard text overlap + GPS distance (`TextSimilarity`); flags, never blocks.
* **Rate limiting:** in-memory per-IP fixed windows (`RateLimitFilter`). With several instances each keeps its own counters.

## Added by the final upgrade
* **Location pipeline.** `LocationPicker` (browser) records a reading plus its provenance (`GPS`, `MANUAL`, `GPS_ADJUSTED`), reported accuracy and capture time. `GeoValidator` (server) re-validates everything; the database stores `latitude`, `longitude`, `gps_accuracy`, `location_source`, `location_captured_at`, `landmark`. Nothing is ever substituted: no coordinates means no marker.
* **One map component.** `ComplaintMap` renders every map in the app (OpenStreetMap tiles through Leaflet/React-Leaflet). Clustering is a small grid algorithm in `utils/geo.js` (no extra dependency). `StaffMapExplorer` adds filters and saved filters; `ComplaintLocationCard` is the single-complaint view; `PublicAreaSummary` shows aggregated cells only.
* **Filtering.** `ComplaintFilter` + `ComplaintSpecs` (JPA Criteria) back both the lists and the map so they always agree; the department of a Sub Admin is forced from the token.
* **Privacy-safe aggregates.** `AreaAggregator` buckets coordinates into ~1 km cells; the public endpoint drops cells and categories below a threshold (default 5) and caches for 5 minutes.
* **Community modules.** Announcements, surveys (anonymous aggregated results), saved filters, dashboard layout, bulk status updates, archival (`archived_at`; hidden from lists and maps, never deleted).
* **Concurrency.** `Complaint.version` (`@Version`): concurrent edits raise a 409 instead of overwriting. Bulk updates apply each complaint in its own transaction.
* **Auth hardening.** Deactivated accounts' tokens are rejected immediately; tokens carry an issuer; the JWT secret is validated at start-up; failed sign-ins are throttled per account as well as per IP.
