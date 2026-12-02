$ErrorActionPreference = 'Stop'
$stateDir = Join-Path $env:LOCALAPPDATA 'SimplyLucy'
$sessionFile = Join-Path $stateDir 'bw-session.clixml'
New-Item -ItemType Directory -Force -Path $stateDir | Out-Null
$session = [Console]::In.ReadToEnd().Trim()
if ([string]::IsNullOrWhiteSpace($session)) { throw 'No session received.' }
try {
    ConvertTo-SecureString $session -AsPlainText -Force | Export-Clixml -Path $sessionFile
    icacls $sessionFile /inheritance:r /grant:r "${env:USERNAME}:(R,W)" | Out-Null
} finally {
    $session = $null
}
