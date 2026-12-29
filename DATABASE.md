# Database (PostgreSQL 16)

* PostgreSQL is the only application database. Schema changes are Flyway scripts in `backend/src/main/resources/db/postgresql/`:
  `V1` baseline (equal to the final state of the old MySQL scripts), `V2` accounts / enrollment / sessions / preferences / drafts / service areas,
  `V3` subcategories. Hibernate runs with `ddl-auto=validate`; it never changes the schema.
* `backend/src/main/resources/db/migration/` holds the historical MySQL scripts V1-V4. They are kept unchanged (checksums in
  `docs/MYSQL_MIGRATION_CHECKSUMS.txt`) and are never executed: Flyway reads only `db/postgresql`.
* Coordinates are `DOUBLE PRECISION` columns with CHECK constraints (latitude -90..90, longitude -180..180, both or neither) and an index;
  map queries use bounding boxes. PostGIS is not required.
* E-mail addresses are unique case-insensitively (unique index on `LOWER(email)`).
* Status, priority and rating values are restricted by CHECK constraints. Single-use tokens (password reset, e-mail change, invitations,
  refresh tokens) are stored only as SHA-256 hashes.
* Backup and restore: docs/BACKUP_RESTORE.md. Data from the old MySQL database: docs/MIGRATION_MYSQL_TO_POSTGRESQL.md.
* Schema overview: users, roles, departments, categories, subcategories, complaints, complaint_images, status_history, notifications,
  audit_logs (append-only), sla_policies, escalation_events, announcements, surveys (+ questions, responses, answers), saved_filters,
  user_preferences, refresh_tokens, account_tokens, enrollment_invitations, complaint_drafts, department_service_areas.
