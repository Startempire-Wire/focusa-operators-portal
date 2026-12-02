$ErrorActionPreference='Stop'
$root=Join-Path $env:USERPROFILE 'SimplyLucy'
$exe=Join-Path $root 'bin\uiai-engine.exe'
$config=Join-Path $root 'config\uiai-local.yaml'
if(-not(Test-Path $exe)){throw "UIAI Engine is not installed at $exe"}
if(-not(Test-Path $config)){throw "Local UIAI configuration is missing at $config"}
try {
  $health=Invoke-RestMethod 'http://127.0.0.1:7456/health' -TimeoutSec 3
  if($health.status -eq 'healthy'){return}
} catch {}
Start-Process $exe -ArgumentList @('-config',$config) -WorkingDirectory $root -RedirectStandardOutput (Join-Path $root 'logs\uiai.stdout.log') -RedirectStandardError (Join-Path $root 'logs\uiai.stderr.log') -WindowStyle Hidden
