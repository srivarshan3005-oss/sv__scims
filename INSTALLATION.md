# Installation (Windows 11)

The complete, current guide is **docs/INSTALLATION_WINDOWS.md**. Short version (PowerShell, in the project folder):

```powershell
# 1. Install once: Java 21, Maven 3.9+, Node.js LTS, PostgreSQL 16 (add its bin folder to PATH)
.\check-environment.ps1 -InitDatabase     # checks tools; with -InitDatabase also prepares the PostgreSQL role and database
.\setup.ps1 -InitDatabase                # creates .env (no password is ever printed), installs dependencies
.\run.ps1                                # backend :8080 and frontend :3000
.\show-bootstrap-token.ps1               # only if no Admin exists yet: token for first-Admin setup
```
Then open http://localhost:3000. Stop with `.\stop.ps1`, restart with `.\restart.ps1`.
Tests: `.\test.ps1` (and `.\test.ps1 -Postgres` for the PostgreSQL migration test). Backups: docs/BACKUP_RESTORE.md.
Moving data from the old MySQL database: docs/MIGRATION_MYSQL_TO_POSTGRESQL.md.
