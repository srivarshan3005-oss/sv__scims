# Privacy
Collected: name, email, optional phone/address, complaint text, optional photos, and optional location (coordinates, how they were captured, the device-reported accuracy, capture time, optional landmark). Visible to: the citizen, the department handling the complaint, Super Admins. Photos need authentication; staff viewing someone else's evidence is audit-logged. Passwords are stored only as BCrypt hashes; audit entries never contain passwords or tokens. Settings (theme, language) are stored in the browser; saved filters and dashboard layout are stored in the database against the signed-in user only. Reports aggregate counts; CSV exports contain complaint titles and are audit-logged. SCIMS does not send data to third parties, **except** that your browser requests map tiles from the configured tile server (by default the public OpenStreetMap server), which necessarily reveals the map area being viewed and the browser's IP address to that server.

## What is public
Only two things are available without signing in: published announcements addressed to everyone/citizens, and the **area summary**: complaint counts per ~1 km cell for the last 90 days. A cell, and any category inside a cell, with fewer than 5 reports (configurable, never below 3) is not shown; cell centres are rounded, not report positions. No titles, descriptions, reference numbers, timestamps, reporters or exact coordinates are exposed. Small counts can still allow inference in very sparse areas; raise `PUBLIC_MIN_CELL_COUNT` for a small community.

## Location precision
GPS accuracy is what the device reports; the real error can be larger. Citizens can choose not to share a location at all.

## Surveys
Survey results are aggregated and anonymous to administrators (free-text answers are listed without names), but the database stores which citizen answered, solely to enforce one response each.

## Retention
Closed/rejected complaints can be archived (hidden, not deleted). SCIMS has no automatic deletion or anonymisation; your organisation must define and apply its own retention period for personal data and backups.
