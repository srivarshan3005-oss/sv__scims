# MySQL to PostgreSQL migration

**Your MySQL database is never modified.** The importer only runs SELECT statements. Keep MySQL until you have checked the result.

## What changed in Flyway
* `backend/src/main/resources/db/migration/V1..V4` (MySQL) are unchanged (checksums: docs/MYSQL_MIGRATION_CHECKSUMS.txt) and no longer executed.
* PostgreSQL has its own history in `db/postgresql/` (`V1` baseline = final MySQL schema, `V2` new tables/columns). A fresh PostgreSQL database therefore starts at its own version 1; it is a new database, not an upgrade of MySQL's `flyway_schema_history`.

## Steps (Windows PowerShell, in the project folder)
1. Install PostgreSQL 16 and make sure `psql` works. Install nothing else.
2. `.\setup.ps1 -InitDatabase` creates `.env`, the role and the **empty** database `scims_db`.
3. Back up first: `mysqldump -u root -p scims_db > backups\mysql-manual.sql` (the migration script also tries this).
4. `.\migrate-mysql-to-postgres.ps1` (asks for the MySQL password). It builds the schema with Flyway, copies these tables in dependency order: roles, departments, users, categories, complaints, complaint_images, status_history, notifications, audit_logs, sla_policies, escalation_events, announcements, surveys and their questions/responses/answers, saved_filters, user_preferences. Primary keys are kept, sequences reset, BCrypt hashes copied unchanged.
5. Everything happens in **one PostgreSQL transaction**. It is committed only if all checks pass: row counts per table, identical password hash for every user, users per role, complaints per status, complaints with coordinates. Otherwise PostgreSQL is rolled back and left empty.
6. Read `backend\migration-report.txt`. Lines starting `ADJUSTED` or `NOTE` are things changed or not copied (for example a complaint whose stored coordinates were invalid is kept but without a map location; e-mails are lower-cased; refresh tokens are not copied, so everyone signs in again).
7. Attachments: uploaded files stay on disk; copy `backend\uploads` unchanged. Only their paths are in the database.
8. `.\run.ps1`, sign in with an existing account on the matching portal, open a few complaints and compare with the old system.

## Rollback
Nothing to roll back in MySQL. To redo: drop and recreate the empty PostgreSQL database and run the script again, or use `-ClearTarget` to replace the contents of the target.

## Not verified
The importer was written and its SQL parts tested on PostgreSQL, but it was **not run against a real MySQL database** in the authoring environment.
