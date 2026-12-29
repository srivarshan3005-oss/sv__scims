# Security

**Known limitation:** access and refresh tokens are kept in `localStorage`, so any script injected into the page (XSS) can read them. HttpOnly cookies with CSRF protection are not implemented.

## Reporting
Open a private security advisory on GitHub (Security tab) rather than a public issue.

## Credentials: compromised-credential notice
Earlier revisions committed a default Super Admin password and sample-account passwords (in `DataSeeder.java`, `sql/schema.sql`, `sql/migration_001_departments.sql`, `backend/.../db/*.sql` and the login page). **They are removed from the current files, but they still exist in Git history** (commits `e14e7f0`, `cf00ca6`). History has *not* been rewritten, because the repository is shared and rewriting would break clones and forks.

You must:
1. Treat every account that used those passwords as compromised; change them, or deactivate those accounts, on every deployment that ever ran them.
2. Rotate `JWT_SECRET` (this signs everyone out) and the database password.
3. Optionally purge history with `git filter-repo` (back up first, force-push, and have collaborators re-clone). Until you do, do not claim the old values are gone.

## Controls implemented
BCrypt hashing; stateless JWT; role + department checks; evidence behind authenticated, ownership-checked endpoints with 404 on denial (no id probing); magic-byte image validation; safe generated filenames and path-traversal guard; per-IP rate limiting on login/register/writes; security headers (nosniff, frame deny, no-referrer, HSTS, CSP `default-src 'none'` for the API); CORS allow-list from `CORS_ORIGINS`; no stack traces or messages in error bodies; append-only audit log with secret redaction; CSV formula-injection neutralisation.

## Known limits
Rate-limit counters are per instance. The JWT is kept in `localStorage` (XSS would expose it; there is no user-generated HTML rendering). Passwords are validated for length/complexity only. Nothing here has had an external penetration test.

## Sub Admin provisioning
There is no shared Sub Admin password. Each seeded Sub Admin needs its own `SEED_SUBADMIN_<KEY>_PASSWORD` (12+ characters, unique among the accounts, different from the Super Admin seed password, not containing the account's email name); otherwise that account is not created and the reason is logged (never the password). Accounts created by earlier versions with the shared password keep it until changed: rotate them from the Super Admin screen.

## Credentials that must be rotated
Passwords that were ever committed (see above) remain in Git history. Rotate every one of them on any deployment that used them, and generate a new `JWT_SECRET`.

## Changes in the final upgrade
* **Passwords** created through the app (citizen registration, Sub Admin creation/reset): 10-64 characters, upper + lower + digit, not on a short common-password list, no repeated-character patterns, must not contain the email name, and at most 72 bytes (BCrypt ignores anything longer). Existing passwords keep working until changed. Seeded accounts still need 12+.
* **Deactivated accounts** are locked out immediately: a still-valid token is now rejected.
* **Authorization answers:** `403` for role violations (previously `401`, which made the app sign users out); another user's / another department's complaint returns `404`, so ids cannot be probed.
* **JWT:** the application refuses to start with a missing, short (<32 bytes) or placeholder secret; tokens carry issuer `scims`. **Tokens issued before this upgrade lack the issuer, so everyone signs in again once.** Access tokens last 1 h (`JWT_EXPIRATION_MS`) and carry a `tv` (token version) claim; single-use refresh tokens (`JWT_REFRESH_DAYS`, default 7) are stored only as SHA-256 hashes and rotated on every refresh; presenting a used token after a 10 s grace window revokes all of that user's refresh tokens. `POST /auth/logout` revokes one refresh token, `POST /auth/logout-all` and a Sub Admin password reset bump `users.token_version`, which invalidates every outstanding access token. **Implemented but NOT TESTED against a running server or MySQL** (unit tests with mocks only, not executed here). Tokens issued before V4 have no `tv` claim and count as version 0, so they keep working until they expire.
* **Brute force:** after 8 failed sign-ins for an account in 15 minutes further attempts get `429` regardless of IP. Side effect: someone can deliberately lock a victim out for up to 15 minutes.
* **Client IP:** `FORWARD_HEADERS_STRATEGY` defaults to `none`; with the old `framework` setting any client could forge `X-Forwarded-For` to dodge rate limits and spoof audit IPs. Enable it only behind a proxy you control.
* **Input:** coordinates validated server-side; page size clamped to 100; list search escapes `%`/`_`; saved-filter JSON restricted to short scalar values; CORS allows only `Authorization`, `Content-Type`, `Accept`; malformed requests return a fixed message.
* **Concurrency:** optimistic locking on complaints (409).
* **Public endpoints:** only privacy-safe aggregates (see PRIVACY.md), rate limited per IP.

## Known limitations
* The access and refresh tokens live in `localStorage` (XSS would expose it; user text is rendered through React's escaping and never as HTML).
* Rate limiting is per client IP and in memory (single instance); the per-account failure counter is also in memory and resets on restart.
* The audit log is immutable at the JPA layer only (see DATABASE.md for the optional database trigger).
* Registration reveals whether an email is already registered.
* No external penetration test, dependency vulnerability scan or browser security-header scan was possible in the authoring environment: **NOT TESTED**. Run `mvn org.owasp:dependency-check-maven:check` and `npm audit` yourself.
* CSRF: the API is stateless and authenticated with a bearer header (not cookies), so classic CSRF does not apply; if you ever move the token into a cookie, add CSRF protection first.

## Credential rotation checklist
Rotate: every account that ever used a committed password (see above), `JWT_SECRET`, `DB_PASSWORD`, any `SEED_*` values still in `.env`. After rotating `JWT_SECRET` all users sign in again.


---
## Upgrade security notes (accounts, enrollment, maps)
* Roles are never taken from a request. Public registration creates Citizens only; Admin and Sub Admin accounts come from a Super Admin's invitation (role and department stored server-side) or the one-time first-Admin token that exists only in server memory and the startup log while no Admin exists.
* Reset, verification and invitation tokens: 256-bit random, only the SHA-256 hash is stored, single use (atomic update), short expiry. Reset answers are identical for known and unknown addresses; 3 e-mails per address per hour; login-style rate limit on all token endpoints.
* A password change, reset or e-mail change ends every session. E-mail comparison is case-insensitive.
* The geocoding/routing proxy needs a signed-in user, validates coordinates, rate-limits per user, caches and never invents values. Position is read by the browser only after permission and is not stored by Directions.
* Not done here: dependency vulnerability scan, penetration test, automatic alerting on security events. The new backend code has not been compiled or run by the author (see docs/VERIFICATION_REPORT.md).
