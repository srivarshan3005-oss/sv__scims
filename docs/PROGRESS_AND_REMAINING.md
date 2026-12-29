# Progress and remaining work (final state of this ZIP)

See `SCIMS_FINAL_REPORT.md` for the summary, `docs/VERIFICATION_REPORT.md` for exact results and `docs/FEATURE_REGISTER_100.md` for each feature.

## Closed in the last round
* Pending and resolved complaint report pages (status, date, department filters, paging, CSV and real PDF export).
* Subcategories (migration V3, backend, complaint form, admin manager, details pages).
* Security alerts for repeated failed / blocked / wrong-portal sign-ins (in-app notification to Super Admins).
* Real-browser tests and accessibility fixes (18 browser checks; 0 axe violations on 32 pages in 5 configurations).
* Fixed: address-search box nested inside the complaint form could submit the complaint.
* Docker files updated (Java 21, PostgreSQL 16); stale MySQL documentation rewritten; dependency upgrades (axios, jsPDF).

## Still open (needs your computer or outside input)
1. `mvn.cmd -B clean verify`: the backend has never been compiled here. Send the first error output, if any.
2. `.\test.ps1 -Postgres`: Flyway engine + Hibernate `validate` on real PostgreSQL.
3. `.\migrate-mysql-to-postgres.ps1` on your real data (backup first).
4. Real GPS on a phone, real address search and routing, e-mail sending.
5. Browser flows against the real backend (checklist in `docs/INSTALLATION_WINDOWS.md`, section 7).
6. Keyboard-only and screen-reader check; native-speaker review of Tamil text.
7. Decisions not taken: Submitted/Acknowledged/Assigned status names (existing lifecycle kept); mobile-number verification (no free SMS channel); server-side PDF (browser PDF used, Latin-1 only).
8. react-router advisories (fix needs v7) and the react-scripts toolchain advisories.
