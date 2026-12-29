<#
 Runs the automated tests.
   .\test.ps1                         # backend unit + Spring tests (H2) and frontend tests + production build
   .\test.ps1 -Postgres               # also runs PostgresFlywayMigrationTest against an EMPTY scratch PostgreSQL database
 For -Postgres create a scratch database first:
   psql -U postgres -c "CREATE DATABASE scims_it OWNER scims_user"
#>
param([switch]$Postgres, [string]$PgUrl = 'jdbc:postgresql://localhost:5432/scims_it', [string]$PgUser = 'scims_user')
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if ($Postgres) {
    $s = Read-Host "Password for $PgUser" -AsSecureString
    $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
    try { $env:SCIMS_PG_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
    $env:SCIMS_PG_URL = $PgUrl; $env:SCIMS_PG_USER = $PgUser
}
try {
    Push-Location backend; & mvn.cmd -B clean verify; $be = $LASTEXITCODE; Pop-Location
    if ($be -ne 0) { throw 'Backend tests FAILED.' }
    Push-Location frontend
    $env:CI = 'true'
    & npm.cmd test -- --watchAll=false; $fe = $LASTEXITCODE
    if ($fe -eq 0) { & npm.cmd run build; $fe = $LASTEXITCODE }
    Pop-Location
    if ($fe -ne 0) { throw 'Frontend tests or build FAILED.' }
    Write-Host 'All requested tests passed.' -ForegroundColor Green
} finally { Remove-Item Env:\SCIMS_PG_PASSWORD, Env:\SCIMS_PG_URL, Env:\SCIMS_PG_USER -ErrorAction SilentlyContinue }
