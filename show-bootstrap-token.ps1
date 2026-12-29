<#
 Shows the one-time first-Admin setup token that the backend prints ONCE to .run\backend.log
 while the database has no active Admin. Open http://localhost:3000/admin/enroll, switch on "First Admin setup"
 and paste the token. The token exists only in the running server's memory and stops working after use or restart.
 Treat it like a password: do not share the log file.
#>
Set-Location $PSScriptRoot
$log = '.run\backend.log'
if (-not (Test-Path $log)) { throw 'No backend log yet. Start SCIMS with .\run.ps1 first.' }
$lines = Get-Content $log
$idx = ($lines | Select-String -Pattern 'First-Admin bootstrap token' | Select-Object -Last 1)
if (-not $idx) { Write-Host 'No bootstrap token is active: an Admin already exists (use the Admin sign-in), or the server has not finished starting.' -ForegroundColor Yellow; exit 0 }
$token = $lines[$idx.LineNumber].Trim() -replace '^.*WARN[^:]*:\s*', ''
Write-Host "Setup token: $token" -ForegroundColor Green
Write-Host 'Open http://localhost:3000/admin/enroll and use "First Admin setup".'
