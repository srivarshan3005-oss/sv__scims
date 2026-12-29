# Contributing
1. Branch from `main` (`feature/...`), keep changes focused.
2. Frontend: `npm test` and `CI=true npm run build` must pass. Backend: `mvn verify`.
3. Add a migration for schema changes; never edit applied ones.
4. Add English *and* Tamil strings; use theme variables, not hex colors.
5. Never commit secrets. `.env` is ignored.
6. Update `docs/FEATURE_REGISTRY.md` honestly: only mark a feature implemented when it works.
7. Do not add paid or key-based services (maps, geocoding, analytics). Use official repositories as dependency references and record licences in `NOTICE.md`.
8. Mark anything you could not run as NOT TESTED in `docs/FEATURE_REGISTRY.md` and `TESTING.md`.
