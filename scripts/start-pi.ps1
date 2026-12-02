param(
  [ValidateSet('new','continue','resume')]
  [string]$Mode = 'new',
  [string]$SessionName = ''
)

$ErrorActionPreference = 'Stop'
$workspace = Join-Path $env:USERPROFILE 'SimplyLucy'
$pi = Join-Path $env:LOCALAPPDATA 'pi-node\current\node-v22.23.2-win-x64\pi.cmd'
$toolPaths = @(
  (Join-Path $env:USERPROFILE '.local\bin'),
  (Join-Path $env:USERPROFILE '.cargo\bin'),
  'C:\Program Files\Go\bin',
  'C:\Program Files\GitHub CLI',
  'C:\Program Files\Tailscale',
  'C:\Tools\winlibs\mingw64\bin'
)
$env:Path = (($toolPaths + @($env:Path)) -join ';')
$env:PI_CACHE_RETENTION = 'long'
$env:EDITOR = 'notepad.exe'
$env:VISUAL = 'notepad.exe'
Set-Location $workspace

if (-not (Test-Path $pi)) { throw "Pi launcher not found: $pi" }
$title = if ($SessionName) { "SimplyLucy Pi - $SessionName" } else { 'SimplyLucy Pi' }
$Host.UI.RawUI.WindowTitle = $title

$argsList = @()
switch ($Mode) {
  'continue' { $argsList += '--continue' }
  'resume'   { $argsList += '--resume' }
}
if ($SessionName) { $argsList += @('--name', $SessionName) }
& $pi @argsList
