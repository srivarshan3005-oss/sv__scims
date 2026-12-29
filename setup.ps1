<#
 One-time setup: creates .env (never committed), installs dependencies, optionally creates the PostgreSQL database.
   .\setup.ps1                       # create .env + install dependencies
   .\setup.ps1 -InitDatabase         # also create the database and its owner role with psql (asks for the 'postgres' password)
 Flyway creates all tables when the backend first starts, so no SQL needs to be imported by hand.
 There is no admin password in .env: the first Admin is created in the browser (see docs/INSTALLATION.md).
#>
param([switch]$InitDatabase)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

& "$PSScriptRoot\check-environment.ps1" -InitDatabase:$InitDatabase
if ($LASTEXITCODE -ne 0) { Write-Host "Fix the problems above, then re-run setup.ps1." -ForegroundColor Red; exit 1 }

function New-Secret([int]$bytes = 48) {
    $b = New-Object byte[] $bytes
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
    [Convert]::ToBase64String($b)
}
function Read-Plain($prompt) {
    $s = Read-Host $prompt -AsSecureString
    $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
    try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }
}

if (-not (Test-Path .env)) {
    Write-Host "`nCreating .env (kept local; it is in .gitignore)" -ForegroundColor Cyan
    $dbUser = Read-Host 'Database user [scims_user]'; if (-not $dbUser) { $dbUser = 'scims_user' }
    if ($dbUser -notmatch '^[A-Za-z0-9_]{1,32}$') { throw 'Database user may contain only letters, digits and underscore (max 32).' }
    $dbPass = Read-Plain 'Database password (choose one; it will be created for you if you use -InitDatabase)'
    if ($dbPass.Length -lt 8) { throw 'Database password must be at least 8 characters.' }
    if ($dbPass -match '[^\x20-\x7E]') { throw 'Use only English letters, digits and symbols for the database password.' }
    $lines = @(
        "DB_URL=jdbc:postgresql://localhost:5432/scims_db",
        "DB_USERNAME=$dbUser", "DB_PASSWORD=$dbPass", "JWT_SECRET=$(New-Secret)",
        "CORS_ORIGINS=http://localhost:3000", "APP_TIMEZONE=Asia/Kolkata",
        "APP_PUBLIC_URL=http://localhost:3000", "MAIL_LOG_LINKS=true",
        "GEO_USER_AGENT=SCIMS/2.0 (replace-with-your-contact-email)")
    # UTF-8 WITHOUT a byte-order mark: Windows PowerShell 5.1's "-Encoding UTF8" adds a BOM that corrupts the first variable name.
    [System.IO.File]::WriteAllLines((Join-Path $PWD ".env"), [string[]]$lines, (New-Object System.Text.UTF8Encoding($false)))
    icacls .env /inheritance:r /grant:r "$($env:USERNAME):(R,W)" | Out-Null   # owner-only access
    Write-Host ".env written. MAIL_LOG_LINKS=true prints password-reset links in the server log (development only; remove it in production)." -ForegroundColor Yellow
    Write-Host "Set GEO_USER_AGENT in .env to include your contact e-mail (required by the OpenStreetMap Nominatim usage policy)." -ForegroundColor Yellow
} else { Write-Host ".env already exists; leaving it unchanged." -ForegroundColor Green }

if ($InitDatabase) {
    $cfg = @{}; Get-Content .env | ForEach-Object { $line = $_.TrimStart([char]0xFEFF); if ($line -match '^([^#=]+)=(.*)$') { $cfg[$Matches[1]] = $Matches[2] } }
    if ($cfg.DB_USERNAME -notmatch '^[A-Za-z0-9_]{1,32}$') { throw 'DB_USERNAME in .env is not a plain identifier.' }
    $su = Read-Plain "Password of the PostgreSQL superuser 'postgres' (used once, not stored)"
    $pw = $cfg.DB_PASSWORD -replace "'", "''"
    $sql = @"
DO `$`$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '$($cfg.DB_USERNAME)') THEN
    CREATE ROLE $($cfg.DB_USERNAME) LOGIN PASSWORD '$pw';
  END IF;
END `$`$;
SELECT 'CREATE DATABASE scims_db OWNER $($cfg.DB_USERNAME) ENCODING ''UTF8''' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'scims_db') \gexec
"@
    $env:PGPASSWORD = $su
    try { $sql | & psql -h localhost -U postgres -v ON_ERROR_STOP=1 -q -f - } finally { Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue }
    if ($LASTEXITCODE -ne 0) { throw 'Database initialisation failed. Check the postgres password and that the PostgreSQL service is running.' }
    Write-Host 'Database scims_db and its owner role are ready.' -ForegroundColor Green
}

Write-Host "`nInstalling backend dependencies..." -ForegroundColor Cyan
Push-Location backend; & mvn.cmd -B -q dependency:go-offline; $mv = $LASTEXITCODE; Pop-Location
if ($mv -ne 0) { throw 'Maven dependency download failed.' }
Write-Host 'Installing frontend dependencies...' -ForegroundColor Cyan
Push-Location frontend; & npm.cmd ci --no-audit --no-fund; $np = $LASTEXITCODE; Pop-Location
if ($np -ne 0) { throw 'npm ci failed.' }
Write-Host "`nSetup complete. Start with .\run.ps1, then create the first Admin: .\show-bootstrap-token.ps1" -ForegroundColor Green
