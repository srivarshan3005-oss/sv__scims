# Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Backend stops at start with a Flyway or "schema validation" error | The database is not the PostgreSQL database created by `setup.ps1 -InitDatabase`, or a migration was edited. Do not edit applied scripts; send the exact message. |
| `password authentication failed` | DB_USERNAME / DB_PASSWORD in `.env` do not match the PostgreSQL role. Re-run `.\setup.ps1 -InitDatabase`. |
| "JWT secret" error at start | JWT_SECRET is missing, shorter than 32 bytes or a placeholder. Put a long random value in `.env`. |
| No Admin can sign in | Run `.\show-bootstrap-token.ps1` and use /admin/enroll (First Admin setup), or ask an existing Admin for an invitation. |
| Password-reset mail never arrives | E-mail is optional. Set MAIL_* in `.env`, or MAIL_LOG_LINKS=true (development only) to read the link in the backend log. |
| Location is not detected | The browser needs HTTPS or localhost, location permission for the site, and a device with GPS or network location. Use address search or the map as the fallback. |
| Address search or directions say "unavailable" | The server could not reach the free OpenStreetMap services (offline, firewall, or fair-use limit). Nothing is invented; try later or set GEO_* to another provider. |
| "Too many requests" | Sign-in, reset and lookup endpoints are rate limited; wait a minute. |
| PDF shows "?" instead of Tamil text | The built-in PDF font is Latin-1 only. Use the CSV export for exact Tamil text. |
