<#
 SCIMS environment check (Windows 11, ordinary PowerShell; no execution-policy changes needed if you run:
   powershell -ExecutionPolicy Bypass -File .\check-environment.ps1     (applies to this one process only)
#>
param([switch]$InitDatabase)   # setup.ps1 -InitDatabase passes this through: the PostgreSQL client (psql) then becomes required
$ErrorActionPreference = 'Continue'
$script:problems = 0

function Test-Tool($name, $cmd, $versionArgs, $hint, [switch]$Optional) {
    $c = Get-Command $cmd -ErrorAction SilentlyContinue
    if (-not $c) {
        if ($Optional) { Write-Host "[SKIP]   $name not found (optional)  -> $hint" -ForegroundColor Yellow; return $null }
        Write-Host "[MISSING] $name  -> $hint" -ForegroundColor Red; $script:problems++; return $null
    }
    $v = (& $cmd $versionArgs 2>&1 | Select-Object -First 1)
    Write-Host "[ OK ]   $name : $v" -ForegroundColor Green
    return $v
}

Write-Host "SCIMS environment check" -ForegroundColor Cyan
Test-Tool 'Java (17+)'  'java'    '-version' 'Install Temurin JDK 17 or 21: https://adoptium.net'  | Out-Null
Test-Tool 'Maven'       'mvn.cmd' '-v'       'Install Apache Maven 3.9+ and add it to PATH: https://maven.apache.org' | Out-Null
Test-Tool 'Node.js'     'node'    '--version' 'Install Node.js 20 or 22 LTS: https://nodejs.org' | Out-Null
Test-Tool 'npm'         'npm.cmd' '--version' 'Comes with Node.js' | Out-Null
# psql is only needed for setup.ps1 -InitDatabase, backup.ps1 and restore.ps1; otherwise a missing client is not a problem.
if ($InitDatabase) {
    Test-Tool 'PostgreSQL client (psql)' 'psql' '--version' 'Install PostgreSQL 16 (https://www.postgresql.org/download/windows/) and add its bin folder to PATH (required for -InitDatabase)' | Out-Null
} else {
    Test-Tool 'PostgreSQL client (psql) (optional)' 'psql' '--version' 'Needed for -InitDatabase, backup.ps1 and restore.ps1' -Optional | Out-Null
}

$javaOut = (& java -version 2>&1 | Out-String)
if ($javaOut -match 'version "(\d+)') {
    if ([int]$Matches[1] -lt 17) { Write-Host "[WARN]   Java $($Matches[1]) found; 17 or newer is required." -ForegroundColor Yellow; $script:problems++ }
}
foreach ($port in 8080, 3000) {
    $busy = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    if ($busy) { Write-Host "[WARN]   Port $port is already in use (PID $($busy[0].OwningProcess))." -ForegroundColor Yellow }
}
if (Test-Path "$PSScriptRoot\.env") { Write-Host "[ OK ]   .env present" -ForegroundColor Green }
else { Write-Host "[INFO]   .env not found; run .\setup.ps1 to create it." -ForegroundColor Yellow }

if ($script:problems -eq 0) { Write-Host "`nEverything required is installed." -ForegroundColor Green; exit 0 }
Write-Host "`n$($script:problems) problem(s) found. See docs/INSTALLATION.md." -ForegroundColor Red; exit 1
