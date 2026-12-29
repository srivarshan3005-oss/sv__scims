# API (base path `/api`, JSON, `Authorization: Bearer <jwt>`)
All responses use `{ success, message, data }`. Status codes: `400` validation, `401` not signed in / expired / deactivated, `403` signed in but not allowed (role), `404` not found **or not yours** (ids cannot be probed), `409` changed by someone else, `429` rate limited. Page size is clamped to 1-100.

| Area | Endpoint | Role |
|------|----------|------|
| Auth | `POST /auth/login` (returns `token`, `refreshToken`, `expiresInSeconds`), `POST /auth/register`, `POST /auth/refresh` and `POST /auth/logout` (body `{refreshToken}`) | public (rate limited; 8 failed sign-ins per account per 15 min -> 429) |
| Citizen | `GET/POST /citizen/complaints`, `GET /citizen/complaints/{id}`, `PATCH /{id}/reopen`, `PATCH /{id}/confirm`, `POST /{id}/feedback`, `POST /citizen/complaints/similar` | citizen |
| Sub Admin | `GET /subadmin/complaints`, `GET /{id}`, `PATCH /{id}/status`, `PATCH /{id}/assign`, `GET /{id}/similar`, `GET /subadmin/team`, `GET /subadmin/dashboard` | sub admin (own department only) |
| Admin | `/admin/complaints`, `/admin/users`, `/admin/departments`, `/admin/subadmins`, `/categories` | admin |
| Notifications | `GET /notifications`, `GET /notifications/unread-count`, `PATCH /notifications/{id}/read`, `PATCH /notifications/read-all` | any signed-in user (own only) |
| Reports | `GET /admin/reports/summary`, `/admin/reports/complaints.csv`, `/admin/reports/escalations`; `GET /subadmin/reports/summary`, `/subadmin/reports/complaints.csv` | admin / sub admin (department from token) |
| SLA | `GET/PUT /admin/sla-policies`, `DELETE /admin/sla-policies/{id}` | admin |
| Audit | `GET /admin/audit?action&entityType&from&to&page&size` | admin |
| Files | `GET /files/complaints/{imageId}`, `GET /files/profile/{userId}` | authorised viewers only |

## Added by this upgrade
**Complaint submission** (`POST /citizen/complaints`, part `complaint`) now accepts `latitude`, `longitude`, `gpsAccuracy` (metres), `locationSource` (`GPS`, `MANUAL`, `GPS_ADJUSTED`), `locationCapturedAt` (ISO instant), `landmark` (max 150). The server validates: both coordinates or neither; ranges; `0,0` rejected; accuracy 0-100000 and kept only for `GPS`; a GPS fix may not be in the future or older than 24 h; coordinates rounded to 6 decimals. Responses include `locationSource`, `locationCapturedAt`, `landmark`, and (staff only) `archivedAt`.

**List filters** - `GET /admin/complaints` and `GET /subadmin/complaints` accept `status`, `categoryId`, `priority`, `from`, `to` (ISO dates, inclusive), `search` (title/location/landmark, wildcards escaped), `archived` (default false), and for admin `departmentId`. A Sub Admin's department always comes from the token.

| Area | Endpoint | Role |
|------|----------|------|
| Staff map | `GET /admin/map/complaints`, `GET /subadmin/map/complaints` with the filters above (+ `limit`, max 2000) -> `{points, limit, truncated}`. Points carry reference, title, status, priority, category, department, location, landmark, coordinates, accuracy, source, overdue flag. No reporter identity or description. | admin / sub admin (own department) |
| Area analytics | `GET /admin/analytics/areas`, `GET /subadmin/analytics/areas` (`from`, `to`, max 366 days; ~1 km cells, exact counts) | admin / sub admin |
| Auth (signed in) | `POST /auth/logout-all` | revokes every session of the caller |
| Citizen map | `GET /citizen/complaints/map?limit=500` | own complaints with coordinates only (owner taken from the token) |
| Bulk assign | `PATCH /admin/complaints/bulk/assign`, `PATCH /subadmin/complaints/bulk/assign` body `{ids (max 100), assigneeId}` -> per-complaint result; each id uses the normal permission-checked assignment (same-department Sub Admin only) | ADMIN / SUB_ADMIN |
| Bulk | `PATCH /admin/complaints/bulk/status`, `PATCH /subadmin/complaints/bulk/status` body `{ids (max 100), status, remarks}` -> per-complaint result; each id goes through the normal permission and transition checks | admin / sub admin |
| Announcements | `GET/POST /admin/announcements`, `PUT /{id}`, `PATCH /{id}/publish?published=`, `DELETE /{id}`; `GET /announcements/active` (audience by role) | admin / any signed-in |
| Surveys | admin: `GET/POST /admin/surveys`, `PATCH /{id}/status`, `GET /{id}/results`, `DELETE /{id}` (drafts only); citizen: `GET /citizen/surveys`, `GET /citizen/surveys/{id}`, `POST /citizen/surveys/{id}/responses` (one response per citizen) | admin / citizen |
| Saved filters | `GET /me/filters?scope=`, `POST /me/filters`, `DELETE /me/filters/{id}` (own only, 20 per scope) | any signed-in |
| Dashboard layout | `GET/PUT/DELETE /me/dashboard-layout` `{order, hidden}` | any signed-in |
| Retention | `GET /admin/retention/preview?olderThanDays=`, `POST /admin/retention/archive {olderThanDays, confirm:true}`, `POST /admin/retention/restore/{id}` (min 90 days; closed and rejected only; nothing deleted) | admin |
| Public (no login, rate limited 60/min/IP) | `GET /public/area-summary`, `GET /public/announcements` | anyone |

Report parameters: `from`, `to` (ISO dates, max 366 days), `departmentId` (admin only). Errors never include stack traces.

---
## Added in the PostgreSQL / accounts / maps upgrade
(Responses use the existing `ApiResponse` envelope.)

| Method and path | Who | Purpose |
|---|---|---|
| POST /auth/login | public | now accepts optional `portal` (CITIZEN, ADMIN, SUB_ADMIN); a mismatch returns 400 after the password was verified |
| POST /auth/forgot-password `{email}` | public | always the same answer; mails a one-time link if the account exists (3 per hour per address) |
| POST /auth/reset-password `{token,newPassword}` | public | single-use token; ends all sessions |
| POST /auth/verify-email `{token}` | public | confirms e-mail verification or an e-mail change |
| GET /auth/enroll/check?token= | public | role and department of a valid invitation |
| POST /auth/enroll `{token,fullName,email,password,phone,portal}` | public | creates the invited Admin/Sub Admin; role and department come only from the invitation |
| GET /auth/bootstrap-status, POST /auth/bootstrap-admin | public | first-Admin setup, only while no active Admin exists and with the one-time log token |
| GET/PUT /account/profile; PUT /account/password; POST /account/email/change; POST /account/email/verify-request | any signed-in role | self-service |
| GET /account/sessions; DELETE /account/sessions/{id} | any signed-in role | device sessions |
| GET/PUT /account/notification-preferences; POST /account/deactivate | any signed-in role | preferences, deactivation |
| GET/POST /admin/invitations; DELETE /admin/invitations/{id} | Admin | invitations (link returned once) |
| GET/POST /admin/departments/{id}/service-areas; PUT/DELETE /admin/service-areas/{id}; GET /admin/service-areas/suggest | Admin | service areas |
| GET /admin/staff/workload; GET /admin/staff/{id}/activity; GET /subadmin/my-activity | Admin / own Sub Admin | workload and activity |
| GET /admin/reports/extras; GET /subadmin/reports/extras | Admin / own department | locality and ageing |
| GET/PUT/DELETE /citizen/complaint-draft | Citizen | one saved draft |
| GET /geo/reverse, /geo/search, /geo/route | signed-in | geocoding and routing through the server (30 requests per minute per user) |
| GET /public/health | public | application, database and schema version |
| GET /categories/subcategories?categoryId= | any signed-in user | active subcategories of one category (complaint form) |
| GET/POST /categories/{id}/subcategories | Super Admin | list all / create a subcategory (`{name}`) |
| PUT /categories/subcategories/{subId} `{name?, active?}` | Super Admin | rename or (de)activate |
| `ComplaintRequest.subcategoryId` (optional) | citizen | must belong to the chosen category and be active, otherwise 400 |

Security alerts: no endpoint. `SecurityAlertService` runs every 5 minutes and sends an in-app notification of type `SECURITY_ALERT` to every Super Admin (see `app.security.*` in application.properties).
