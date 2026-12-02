$ErrorActionPreference='Stop'
$version='0.5.7'
$expected='9e7227635159f90047901620088d237a09cf4374d3e305bf3c6f02ccc6e25ed9'
$gh=Join-Path $env:ProgramFiles 'GitHub CLI\gh.exe'
$tmp=Join-Path $env:TEMP "br-$version"
Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
New-Item $tmp -ItemType Directory -Force|Out-Null
& $gh release download "v$version" -R Dicklesworthstone/beads_rust -p "br-$version-windows_amd64.zip" -D $tmp
if($LASTEXITCODE -ne 0){throw 'Beads Rust release download failed.'}
$zip=Join-Path $tmp "br-$version-windows_amd64.zip"
$actual=(Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant()
if($actual -ne $expected){throw 'Beads Rust checksum mismatch.'}
Expand-Archive $zip -DestinationPath $tmp -Force
$destDir=Join-Path $env:USERPROFILE '.local\bin'
New-Item $destDir -ItemType Directory -Force|Out-Null
Copy-Item (Join-Path $tmp 'br.exe') (Join-Path $destDir 'br.exe') -Force
Unblock-File (Join-Path $destDir 'br.exe')
& (Join-Path $destDir 'br.exe') --version
Remove-Item $tmp -Recurse -Force
