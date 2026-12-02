[CmdletBinding()]
param(
    [string]$TaskName = "SimplyLucy EPWA Readiness Check",
    [string]$Root,
    [int]$IntervalHours = 6
)

$ErrorActionPreference = "Stop"

if (-not $Root) {
    $scriptDir = if ($PSScriptRoot) { $PSScriptRoot } else { Split-Path -Parent $MyInvocation.MyCommand.Path }
    $Root = (Resolve-Path (Join-Path $scriptDir "..")).Path
}

$scriptPath = Join-Path $Root "scripts\check-epwa-readiness.ps1"
if (-not (Test-Path $scriptPath)) {
    throw "Missing readiness script: $scriptPath"
}

$pwsh = (Get-Command pwsh -ErrorAction SilentlyContinue)
if ($pwsh) {
    $exe = $pwsh.Source
} else {
    $exe = (Get-Command powershell.exe -ErrorAction Stop).Source
}

$argument = "-NoProfile -ExecutionPolicy Bypass -File `"$scriptPath`""
$action = New-ScheduledTaskAction -Execute $exe -Argument $argument -WorkingDirectory $Root
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) -RepetitionInterval (New-TimeSpan -Hours $IntervalHours) -RepetitionDuration (New-TimeSpan -Days 3650)
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew
$principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null

Write-Host "Installed scheduled EPWA readiness check: $TaskName"
Write-Host "Runs every $IntervalHours hour(s); logs to: $(Join-Path $Root 'logs\epwa-readiness.log')"
Write-Host "When WPUIAI/uiai-engine issues #106 and #133 are both closed, it logs readiness for a reviewed manual AGENTS.md update."
