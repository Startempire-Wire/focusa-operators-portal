$ErrorActionPreference='Stop'
$script=Join-Path $env:USERPROFILE 'SimplyLucy\scripts\start-uiai.ps1'
if(-not(Test-Path $script)){throw "UIAI startup script not found: $script"}
$startup=[Environment]::GetFolderPath('Startup')
$link=Join-Path $startup 'SimplyLucy UIAI.lnk'
$shell=New-Object -ComObject WScript.Shell
$shortcut=$shell.CreateShortcut($link)
$shortcut.TargetPath='powershell.exe'
$shortcut.Arguments="-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$script`""
$shortcut.WorkingDirectory=Join-Path $env:USERPROFILE 'SimplyLucy'
$shortcut.Save()
& powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $script
Start-Sleep 5
$health=Invoke-RestMethod 'http://127.0.0.1:7456/health' -TimeoutSec 15
[pscustomobject]@{StartupShortcut=$link;Exists=(Test-Path $link);Health=$health.status;Service=$health.service}
