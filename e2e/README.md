# Browser tests (frontend only)

These tests drive the **built React app** in headless Chromium against `stub-api.js`, a small in-memory stand-in for the API.
They prove how the frontend behaves in a real browser. They prove **nothing** about the Spring Boot backend, PostgreSQL, real GPS hardware
or the real geocoding/routing providers. Geolocation is **emulated** by Playwright with fixed test coordinates.

Windows PowerShell (Python 3 needed once: `pip install playwright` then `playwright install chromium`):
```powershell
cd frontend; npm run build; cd ..\e2e
Start-Process node -ArgumentList "stub-api.js"      # stand-in API + the built app on http://localhost:5055/sv__scims/
python run_e2e.py                                   # 18 checks; writes E2E_RESULTS.md
$env:E2E_MODE="dark"; $env:E2E_LANG="ta"; $env:E2E_W="390"; python axe_all.py   # accessibility scan of 32 pages in another configuration
Get-Process node | Where-Object { $_.CommandLine -like "*stub-api*" } | Stop-Process
```
Linux/macOS: `bash run_all.sh` (starts and stops the stand-in itself) and `bash axe_matrix.sh`.
The accounts in `stub-api.js` exist only in that process and are fake test data.
