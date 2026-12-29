# Installation on Windows 11 (PostgreSQL edition)

1. Install: Java 21, Maven, Node.js (LTS), PostgreSQL 16 (add its `bin` folder to PATH).
2. PowerShell in the project folder: `.\check-environment.ps1 -InitDatabase`
3. `.\setup.ps1 -InitDatabase` (creates `.env`, role, database; installs dependencies). No admin password is stored anywhere.
4. `.\run.ps1`, then open http://localhost:3000
5. First Admin: `.\show-bootstrap-token.ps1`, open http://localhost:3000/admin/enroll, switch on "First Admin setup", paste the token, create the account, sign in at /admin/login. The token is printed once in `.run\backend.log` and only works while no Admin exists.
6. Staff: Admin > Invitations creates a one-time link for an Admin or a department Sub Admin. The role and department cannot be chosen by the person enrolling.
7. Manual checks to run yourself (this was not possible in the authoring sandbox): register a citizen; open "New complaint" on a phone and allow location (marker, coordinates, accuracy and address should appear without typing); submit; open the complaint and press "Get directions"; sign in as Admin, assign; sign in as Sub Admin of that department, add evidence and resolve; as the citizen check status and give feedback; try the forgot-password flow (set `MAIL_LOG_LINKS=true` to read the link in `.run\backend.log`); sign in to the wrong portal and confirm it is refused; check Admin > System health.
8. Tests: `.\test.ps1` (backend + frontend) and `.\test.ps1 -Postgres` (also the PostgreSQL migration test against an empty `scims_it` database).
9. Stop/restart: `.\stop.ps1`, `.\restart.ps1`. Backups: see docs/BACKUP_RESTORE.md. Migration from MySQL: docs/MIGRATION_MYSQL_TO_POSTGRESQL.md.

E-mail is optional (MAIL_* in `.env`). Address search and directions use free OpenStreetMap services (fair use). Google Maps and Apple Maps are only opened through links; no API key or billing is involved.
