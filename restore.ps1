<#
 Restores a backup made by backup.ps1 into an EMPTY database (it refuses to overwrite a database that has tables).
   .\restore.ps1 -File backups\scims-20261209-120000.dump -Database scims_restore_test
 Create the empty database first, for example:  psql -U postgres -c "CREATE DATABASE scims_restore_test OWNER scims_user"
#>
param([Parameter(Mandatory)][string]$File, [Parameter(Mandatory)][string]$Database)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path $File)) { throw "Backup file not found: $File" }
if ($Database -notmatch '^[A-Za-z0-9_]{1,63}$') { throw 'Database name must be letters, digits and underscore.' }
$cfg = @{}; Get-Content .env | ForEach-Object { $l = $_.TrimStart([char]0xFEFF); if ($l -match '^([^#=]+)=(.*)$') { $cfg[$Matches[1].Trim()] = $Matches[2] } }
$cfg.DB_URL -match '^jdbc:postgresql://([^:/]+)(?::(\d+))?/' | Out-Null
$h = $Matches[1]; $port = if ($Matches[2]) { $Matches[2] } else { '5432' }
$env:PGPASSWORD = $cfg.DB_PASSWORD
try {
    $tables = & psql -h $h -p $port -U $cfg.DB_USERNAME -d $Database -t -A -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'"
    if ($LASTEXITCODE -ne 0) { throw "Cannot connect to database $Database." }
    if ([int]$tables -gt 0) { throw "Database $Database already contains $tables tables. Restore only into an empty database." }
    & pg_restore -h $h -p $port -U $cfg.DB_USERNAME -d $Database --no-owner --exit-on-error $File
    if ($LASTEXITCODE -ne 0) { throw 'pg_restore failed.' }
} finally { Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue }
Write-Host "Restored $File into $Database." -ForegroundColor Green
