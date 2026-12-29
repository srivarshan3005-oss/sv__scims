# Backup and restore (PostgreSQL)

* Backup: `.\backup.ps1` writes `backups\scims-<time>.dump` (pg_dump custom format). Also copy `backend\uploads`.
* Restore test: create an empty scratch database, then `.\restore.ps1 -File backups\scims-....dump -Database scims_restore_test`. The script refuses to restore into a database that already has tables.
* To restore into production: stop SCIMS (`.\stop.ps1`), create a new empty database, restore into it, change `DB_URL` in `.env`, start. Keep the old database until you are sure.
* Test restores regularly; an untested backup is not a backup. These scripts were not run in the authoring environment.
