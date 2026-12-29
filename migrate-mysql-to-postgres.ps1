<#
 Copies an existing SCIMS MySQL database into PostgreSQL. The MySQL database is only READ (SELECT); it is never changed or dropped.
 Steps this script performs:
   1. optional safety dump of MySQL with mysqldump (if installed)
   2. starts the backend ONCE in import mode: Flyway builds the PostgreSQL schema, then every table is copied in one
      transaction, sequences are reset and the result is verified (row counts, BCrypt hashes, roles, statuses, coordinates)
   3. writes backend\migration-report.txt. Nothing is committed to PostgreSQL unless every check passes.
 Prerequisites: PostgreSQL database created (setup.ps1 -InitDatabase) and EMPTY, .env present, MySQL running.
#>
param([string]$MysqlUrl = 'jdbc:mysql://localhost:3306/scims_db?useSSL=false&serverTimezone=UTC&allowPublicKeyRetrieval=true',
      [string]$MysqlUser = 'root', [switch]$ClearTarget)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path .env)) { throw '.env not found. Run .\setup.ps1 first.' }
function Read-Plain($prompt) { $s = Read-Host $prompt -AsSecureString; $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s); try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) } }
Get-Content .env | ForEach-Object { $l = $_.TrimStart([char]0xFEFF); if ($l -match '^\s*([^#=\s][^=]*)=(.*)$') { [Environment]::SetEnvironmentVariable($Matches[1].Trim(), $Matches[2], 'Process') } }
$mysqlPw = Read-Plain "MySQL password for user '$MysqlUser' (read-only use)"

if (Get-Command mysqldump -ErrorAction SilentlyContinue) {
    New-Item -ItemType Directory -Force backups | Out-Null
    $dump = "backups\mysql-before-migration-$(Get-Date -Format 'yyyyMMdd-HHmmss').sql"
    $env:MYSQL_PWD = $mysqlPw
    try { & mysqldump -u $MysqlUser --single-transaction --routines scims_db | Out-File -Encoding utf8 $dump } finally { Remove-Item Env:\MYSQL_PWD -ErrorAction SilentlyContinue }
    if ($LASTEXITCODE -eq 0) { Write-Host "Safety dump of MySQL written: $dump" -ForegroundColor Green } else { Write-Host 'mysqldump failed; continuing (MySQL is only read).' -ForegroundColor Yellow }
} else { Write-Host 'mysqldump not found; skipping the safety dump (MySQL is only read).' -ForegroundColor Yellow }

# Nothing secret on the command line: connection details go through the process environment.
$env:IMPORT_MYSQL_URL = $MysqlUrl; $env:IMPORT_MYSQL_USER = $MysqlUser; $env:IMPORT_MYSQL_PASSWORD = $mysqlPw
$env:IMPORT_MYSQL_CLEAR_TARGET = if ($ClearTarget) { 'true' } else { 'false' }
$env:SEED_ADMIN_EMAIL = ''; $env:SEED_ADMIN_PASSWORD = ''     # do not seed accounts into the database being filled
$env:ENROLL_BOOTSTRAP_ENABLED = 'false'
try {
    Push-Location backend
    & mvn.cmd -B -q -Pmysql-import spring-boot:run "-Dspring-boot.run.profiles=mysql-import" "-Dspring-boot.run.arguments=--spring.main.web-application-type=none --server.port=0"
    $rc = $LASTEXITCODE; Pop-Location
} finally { Remove-Item Env:\IMPORT_MYSQL_PASSWORD, Env:\IMPORT_MYSQL_URL, Env:\IMPORT_MYSQL_USER, Env:\IMPORT_MYSQL_CLEAR_TARGET -ErrorAction SilentlyContinue }
if (Test-Path backend\migration-report.txt) { Get-Content backend\migration-report.txt }
if ($rc -ne 0) { Write-Host 'Migration FAILED: PostgreSQL was left unchanged. Read the report above.' -ForegroundColor Red; exit 1 }
Write-Host 'Migration verified and committed. Start SCIMS with .\run.ps1 and compare a few records in the application.' -ForegroundColor Green
