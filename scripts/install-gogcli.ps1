$ErrorActionPreference='Stop'
$version='0.38.1'
$expected='5523764e142d36a460b8c51779fe79b1e34ffcdcb960addd7901542d206e927d'
$gh=Join-Path $env:ProgramFiles 'GitHub CLI\gh.exe'
$tmp=Join-Path $env:TEMP "gogcli-$version"
$destDir=Join-Path $env:LOCALAPPDATA 'Programs\gog'
Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
New-Item $tmp -ItemType Directory -Force|Out-Null
& $gh release download "v$version" -R openclaw/gogcli -p "gogcli_${version}_windows_amd64.zip" -D $tmp
if($LASTEXITCODE -ne 0){throw 'Gog CLI release download failed.'}
$zip=Join-Path $tmp "gogcli_${version}_windows_amd64.zip"
$actual=(Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant()
if($actual -ne $expected){throw 'Gog CLI checksum mismatch.'}
Expand-Archive $zip -DestinationPath $tmp -Force
New-Item $destDir -ItemType Directory -Force|Out-Null
Copy-Item (Join-Path $tmp 'gog.exe') (Join-Path $destDir 'gog.exe') -Force
Unblock-File (Join-Path $destDir 'gog.exe')
$userPath=[Environment]::GetEnvironmentVariable('Path','User')
if(($userPath -split ';') -notcontains $destDir){
  [Environment]::SetEnvironmentVariable('Path',(($userPath.TrimEnd(';')+';'+$destDir).Trim(';')),'User')
}
$env:Path="$destDir;$env:Path"
& (Join-Path $destDir 'gog.exe') --version
Remove-Item $tmp -Recurse -Force
