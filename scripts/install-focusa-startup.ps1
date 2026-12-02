$ErrorActionPreference='Stop'
$script=Join-Path $env:USERPROFILE 'SimplyLucy\scripts\start-focusa.ps1'
if(-not(Test-Path $script)){throw "Focusa startup script not found: $script"}
$startup=[Environment]::GetFolderPath('Startup')
$link=Join-Path $startup 'SimplyLucy Focusa.lnk'
$shell=New-Object -ComObject WScript.Shell
$shortcut=$shell.CreateShortcut($link)
$shortcut.TargetPath='powershell.exe'
$shortcut.Arguments="-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$script`""
$shortcut.WorkingDirectory=Join-Path $env:USERPROFILE 'SimplyLucy'
$shortcut.Save()
& powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $script
Start-Sleep 3
$health=Invoke-RestMethod 'http://127.0.0.1:8787/v1/health' -TimeoutSec 10
[pscustomobject]@{StartupShortcut=$link;Exists=(Test-Path $link);Health=$health.status;Version=$health.version}
