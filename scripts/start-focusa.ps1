$ErrorActionPreference='Stop'
$root=Join-Path $env:USERPROFILE 'SimplyLucy'
$exe=Join-Path $root 'bin\focusa-daemon.exe'
if(-not(Test-Path $exe)){throw "Focusa daemon is not installed at $exe"}
try {
  $health=Invoke-RestMethod 'http://127.0.0.1:8787/v1/health' -TimeoutSec 3
  if($health.status -eq 'ok'){return}
} catch {}
$env:RUST_MIN_STACK='16777216'
$env:FOCUSA_DAEMON_BIN=$exe
$pathParts=@(
  (Join-Path $root 'bin'),
  (Join-Path $env:USERPROFILE '.cargo\bin'),
  (Join-Path $env:ProgramFiles 'GitHub CLI'),
  'C:\Tools\winlibs\mingw64\bin'
)
$env:Path=($pathParts -join ';')+';'+$env:Path
Start-Process $exe -WorkingDirectory $root -RedirectStandardOutput (Join-Path $root 'logs\focusa.stdout.log') -RedirectStandardError (Join-Path $root 'logs\focusa.stderr.log') -WindowStyle Hidden
