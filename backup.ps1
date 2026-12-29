<#
 Backs up the PostgreSQL database to backups\scims-<timestamp>.dump (custom format, compressed).
 Uses the connection in .env. The password is passed through the environment, never on the command line.
 Uploaded evidence files are in backend\uploads (copy that folder too).
#>
param([string]$OutDir = "$PSScriptRoot\backups")
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path .env)) { throw '.env not found.' }
$cfg = @{}; Get-Content .env | ForEach-Object { $l = $_.TrimStart([char]0xFEFF); if ($l -match '^([^#=]+)=(.*)$') { $cfg[$Matches[1].Trim()] = $Matches[2] } }
if ($cfg.DB_URL -notmatch '^jdbc:postgresql://([^:/]+)(?::(\d+))?/(\w+)') { throw 'DB_URL in .env is not a PostgreSQL URL.' }
$h = $Matches[1]; $port = if ($Matches[2]) { $Matches[2] } else { '5432' }; $db = $Matches[3]
New-Item -ItemType Directory -Force $OutDir | Out-Null
$file = Join-Path $OutDir ("scims-{0}.dump" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
$env:PGPASSWORD = $cfg.DB_PASSWORD
try { & pg_dump -h $h -p $port -U $cfg.DB_USERNAME -d $db -Fc -f $file } finally { Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue }
if ($LASTEXITCODE -ne 0) { throw 'pg_dump failed.' }
Write-Host "Backup written: $file" -ForegroundColor Green
Write-Host 'Test it regularly with restore.ps1 into an EMPTY scratch database.'
