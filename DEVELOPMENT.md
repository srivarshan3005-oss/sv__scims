# Development
* Backend: `backend/` Spring Boot 3.2, Java 17, JPA, Spring Security (JWT), Flyway. `mvn verify` runs the tests (H2, Flyway disabled).
* Frontend: `frontend/` React 18 (CRA). `npm start`, `npm test`, `npm run build`.
* Design system: `frontend/src/theme/` (themes, layouts, `ThemeContext`, `theme.css`). Never hardcode colors; use CSS variables (`--accent`, `--surface`, `--fg`, ...).
* Translations: `frontend/src/i18n/translations.js`. Every English key needs a Tamil key (a test enforces this). Use `const { t } = useI18n()`.
* New DB changes: add `V4__...sql` (V3 is the latest) (never edit applied migrations). Keep them idempotent when practical.
* Run the backend without a database: not supported; use a local PostgreSQL 16 (setup.ps1 -InitDatabase creates it). Unit tests use H2; `.\\test.ps1 -Postgres` uses real PostgreSQL.
* Map code: `frontend/src/utils/geo.js` (pure, tested), `components/common/ComplaintMap.js` (the only map renderer), `components/map/*` (picker, staff explorer, location card, icons, config). Use these; do not add a second map.
* Hooks and lint: ESLint warnings fail CI, so include `t` in `useEffect`/`useCallback` dependency arrays when the callback uses it.
* New user-visible text: add the key to English and Tamil (`i18n/translations.js` / `translations.extra.js`); `i18n/keys.test.js` fails on missing keys and on hard-coded English in pages.
* Backend: filtering goes through `ComplaintFilter` + `ComplaintSpecs`; pagination through `Paging`; validation of coordinates through `GeoValidator`. Authorization failures use `ResourceNotFoundException` when the existence of a record must not leak.
