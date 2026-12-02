param([ValidateRange(2,4)][int]$Sessions = 4)

$ErrorActionPreference = 'Stop'
$wt = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\wt.exe'
if (-not (Test-Path $wt)) { throw 'Windows Terminal is not installed.' }

# Create or reuse one named Window Terminal window, then build a pane grid.
& $wt -w SimplyLucy new-tab -p 'SimplyLucy Pi (PowerShell)'
Start-Sleep -Seconds 2
& $wt -w SimplyLucy split-pane -H -p 'SimplyLucy Pi (Git Bash)'
if ($Sessions -ge 3) {
  & $wt -w SimplyLucy move-focus left
  & $wt -w SimplyLucy split-pane -V -p 'SimplyLucy Pi (PowerShell)'
}
if ($Sessions -ge 4) {
  & $wt -w SimplyLucy move-focus right
  & $wt -w SimplyLucy split-pane -V -p 'SimplyLucy Pi (Git Bash)'
}
