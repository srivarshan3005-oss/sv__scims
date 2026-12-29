<# Stops and starts SCIMS again. #>
Set-Location $PSScriptRoot
& "$PSScriptRoot\stop.ps1"
Start-Sleep -Seconds 2
& "$PSScriptRoot\run.ps1"
