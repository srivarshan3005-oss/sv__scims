<# Starts the PostgreSQL-backed backend (port 8080) and the React dev server (port 3000). Stop with .\stop.ps1 #>
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path .env)) { throw '.env not found. Run .\setup.ps1 first.' }
New-Item -ItemType Directory -Force .run | Out-Null

# Load .env into the environment of the child processes only
Get-Content .env | ForEach-Object {
    $line = $_.TrimStart([char]0xFEFF)   # tolerate a BOM written by older versions of setup.ps1
    if ($line -match '^\s*([^#=\s][^=]*)=(.*)$') { [Environment]::SetEnvironmentVariable($Matches[1].Trim(), $Matches[2], 'Process') }
}
if ($env:SEED_ADMIN_PASSWORD) { Write-Host 'Reminder: remove SEED_* lines from .env; accounts live in the database and need no password in .env.' -ForegroundColor Yellow }

foreach ($port in 8080, 3000) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "Port $port is in use. Run .\stop.ps1 or free the port." }
}

$be = Start-Process -FilePath mvn.cmd -ArgumentList 'spring-boot:run' -WorkingDirectory "$PSScriptRoot\backend" `
      -RedirectStandardOutput "$PSScriptRoot\.run\backend.log" -RedirectStandardError "$PSScriptRoot\.run\backend.err.log" -PassThru -WindowStyle Hidden
$be.Id | Set-Content .run\backend.pid
Write-Host "Backend starting (PID $($be.Id)); waiting for http://localhost:8080/api ..." -ForegroundColor Cyan
$ok = $false
for ($i = 0; $i -lt 90; $i++) {
    Start-Sleep -Seconds 2
    if ($be.HasExited) { break }
    try { Invoke-WebRequest -Uri 'http://localhost:8080/api/categories/active' -UseBasicParsing -TimeoutSec 2 | Out-Null; $ok = $true; break }
    catch { if ($_.Exception.Response) { $ok = $true; break } }   # any HTTP answer (e.g. 401) means it is up
}
if (-not $ok) { Write-Host "Backend did not start. See .run\backend.log and .run\backend.err.log (or .\check-environment.ps1)." -ForegroundColor Red; exit 1 }

$env:BROWSER = 'none'
$fe = Start-Process -FilePath npm.cmd -ArgumentList 'start' -WorkingDirectory "$PSScriptRoot\frontend" `
      -RedirectStandardOutput "$PSScriptRoot\.run\frontend.log" -RedirectStandardError "$PSScriptRoot\.run\frontend.err.log" -PassThru -WindowStyle Hidden
$fe.Id | Set-Content .run\frontend.pid
Write-Host "SCIMS is starting: http://localhost:3000   (API: http://localhost:8080/api)" -ForegroundColor Green
Write-Host "Logs: .run\*.log   Stop: .\stop.ps1"
Start-Process 'http://localhost:3000'
