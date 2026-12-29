<# Stops the processes started by run.ps1 (including child java/node processes). #>
Set-Location $PSScriptRoot
foreach ($name in 'backend', 'frontend') {
    $f = ".run\$name.pid"
    if (Test-Path $f) {
        $procId = [int](Get-Content $f)
        if (Get-Process -Id $procId -ErrorAction SilentlyContinue) {
            & taskkill.exe /PID $procId /T /F | Out-Null
            Write-Host "Stopped $name (PID $procId)" -ForegroundColor Green
        } else { Write-Host "$name was not running." }
        Remove-Item $f -Force
    } else { Write-Host "No PID file for $name." }
}
