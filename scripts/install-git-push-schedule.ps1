$ErrorActionPreference='Stop'
$script=Join-Path $env:USERPROFILE 'SimplyLucy\scripts\push-reviewed-commits.ps1'
if(-not(Test-Path $script)){throw "Push script not found: $script"}
$taskCommand="powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$script`""
& schtasks.exe /Create /TN 'SimplyLucy-GitPush' /TR $taskCommand /SC MINUTE /MO 30 /F|Out-Null
if($LASTEXITCODE -ne 0){throw 'Failed to register the 30-minute Git push task.'}
$startup=[Environment]::GetFolderPath('Startup')
$link=Join-Path $startup 'SimplyLucy Git Push.lnk'
$shell=New-Object -ComObject WScript.Shell
$shortcut=$shell.CreateShortcut($link)
$shortcut.TargetPath='powershell.exe'
$shortcut.Arguments="-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$script`""
$shortcut.WorkingDirectory=Join-Path $env:USERPROFILE 'SimplyLucy'
$shortcut.Save()
& schtasks.exe /Run /TN 'SimplyLucy-GitPush'|Out-Null
if($LASTEXITCODE -ne 0){throw 'Failed to start the Git push task.'}
Start-Sleep 5
Get-ScheduledTask -TaskName 'SimplyLucy-GitPush'|Select TaskName,State
[pscustomobject]@{StartupShortcut=$link;Exists=(Test-Path $link)}
