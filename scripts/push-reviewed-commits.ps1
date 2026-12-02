$ErrorActionPreference='Stop'
$repo=Join-Path $env:USERPROFILE 'SimplyLucy'
$log=Join-Path $repo 'logs\scheduled-git-push.log'
$gitCandidates=@(
  (Join-Path $env:ProgramFiles 'Git\cmd\git.exe'),
  (Join-Path $env:LOCALAPPDATA 'Programs\Git\cmd\git.exe'),
  (Join-Path $env:USERPROFILE '.pi\agent\win-git-bash\mingw64\bin\git.exe')
)
$git=$gitCandidates|Where-Object{Test-Path $_}|Select-Object -First 1
if(-not $git){$git=(Get-Command git -ErrorAction Stop).Source}
$mutex=[Threading.Mutex]::new($false,'Local\SimplyLucyGitPush')
if(-not $mutex.WaitOne(0)){exit 0}
try {
  try {
    Set-Location $repo
    $branch=(& $git branch --show-current).Trim()
    if([string]::IsNullOrWhiteSpace($branch)){throw 'Repository is not on a branch.'}
    $upstream=& $git rev-parse --abbrev-ref '@{upstream}' 2>$null
    if($LASTEXITCODE -ne 0){throw "Branch $branch has no upstream."}
    $output=& $git push --porcelain 2>&1
    $code=$LASTEXITCODE
    $line="{0} branch={1} exit={2} {3}" -f (Get-Date).ToUniversalTime().ToString('o'),$branch,$code,(($output -join ' ') -replace '\s+',' ')
    Add-Content -Path $log -Value $line
    if($code -ne 0){throw "git push failed with exit code $code"}
  } catch {
    Add-Content -Path $log -Value ("{0} error={1}" -f (Get-Date).ToUniversalTime().ToString('o'),($_.Exception.Message -replace '\s+',' '))
    throw
  }
} finally {
  $mutex.ReleaseMutex()
  $mutex.Dispose()
}
