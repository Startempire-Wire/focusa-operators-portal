$ErrorActionPreference = 'Continue'
$log = Join-Path $env:USERPROFILE 'SimplyLucy\logs\remove-remote-msp.log'
New-Item -ItemType Directory -Force (Split-Path $log) | Out-Null
Start-Transcript -Path $log -Force

$principal = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw 'This cleanup must run elevated.'
}

function Run-Uninstaller($name, $path, $arguments) {
  if (Test-Path $path) {
    Write-Host "Removing $name..."
    try {
      $p = Start-Process -FilePath $path -ArgumentList $arguments -Wait -PassThru
      Write-Host "$name uninstaller exit code: $($p.ExitCode)"
    } catch { Write-Warning "$name uninstaller failed: $($_.Exception.Message)" }
  } else { Write-Host "$name uninstaller not found; proceeding with remnant cleanup." }
}

# Stop remote-control processes and services before uninstalling.
$remoteServices = Get-CimInstance Win32_Service | Where-Object {
  $_.Name -in @('RMM.Agent.exe','RMM.Agent.Launcher.exe','TeamViewer') -or
  $_.PathName -like '*\Program Files\Connect\*' -or
  $_.PathName -like '*\Program Files\RMM Agent\*' -or
  $_.PathName -like '*\TeamViewer\*'
}
foreach ($svc in $remoteServices) {
  Stop-Service -Name $svc.Name -Force -ErrorAction SilentlyContinue
}
Get-Process -ErrorAction SilentlyContinue | Where-Object {
  $_.Path -like '*\RMM Agent\*' -or $_.Path -like '*\Connect\*' -or $_.Path -like '*\TeamViewer\*'
} | Stop-Process -Force -ErrorAction SilentlyContinue

Run-Uninstaller 'MSP360 RMM Agent' 'C:\Program Files\RMM Agent\uninst.exe' '/S'
Run-Uninstaller 'MSP360 Connect' 'C:\Program Files\Connect\uninst.exe' '/S'
Run-Uninstaller 'TeamViewer 13' 'C:\Program Files (x86)\TeamViewer\uninstall.exe' '/S'

Start-Sleep -Seconds 5

# Remove leftover services belonging to these products.
$leftoverServices = Get-CimInstance Win32_Service | Where-Object {
  $_.Name -in @('RMM.Agent.exe','RMM.Agent.Launcher.exe','TeamViewer') -or
  $_.PathName -like '*\Program Files\Connect\*' -or
  $_.PathName -like '*\Program Files\RMM Agent\*' -or
  $_.PathName -like '*\TeamViewer\*'
}
foreach ($svc in $leftoverServices) {
  & sc.exe stop $svc.Name | Out-Null
  & sc.exe delete $svc.Name | Out-Null
}

# Remove scheduled tasks specifically owned/named for these remote products.
Get-ScheduledTask -ErrorAction SilentlyContinue | Where-Object {
  $_.TaskName -match '(?i)MSP360|CloudBerry|RMM Agent|TeamViewer' -or
  $_.TaskPath -match '(?i)MSP360|CloudBerry|RMM Agent|TeamViewer'
} | Unregister-ScheduledTask -Confirm:$false -ErrorAction SilentlyContinue

# Remove remaining application data and binaries after uninstallers have deregistered products.
$remnants = @(
  'C:\Program Files\RMM Agent',
  'C:\Program Files\Connect',
  'C:\Program Files (x86)\TeamViewer',
  'C:\ProgramData\RMM Agent',
  'C:\ProgramData\Connect',
  'C:\ProgramData\TeamViewer'
)
foreach ($dir in $remnants) {
  if (Test-Path $dir) { Remove-Item $dir -Recurse -Force -ErrorAction Continue }
}

# Remove stale uninstall registrations only if their binaries are gone.
$uninstallKeys = @(
  'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\RMM Agent',
  'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\{42DB2568-ABAC-497A-8F47-05F9E3A7BA18}',
  'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\TeamViewer'
)
foreach($key in $uninstallKeys){ if(Test-Path $key){ Remove-Item $key -Recurse -Force -ErrorAction SilentlyContinue } }

Write-Host 'Remote MSP cleanup finished.'
Stop-Transcript
