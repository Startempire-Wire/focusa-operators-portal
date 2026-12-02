[CmdletBinding()]
param(
    [string]$Repo = "WPUIAI/uiai-engine",
    [int[]]$ReadinessIssues = @(106, 133),
    [string]$Root,
    [switch]$ApplyRulesWhenReady
)

$ErrorActionPreference = "Stop"

# Reason for this scheduled check:
# EPWA/Evidence PWA is the desired durable browser/UI verification path for SimplyLucy,
# but the upstream UIAI Engine readiness issues are still open. This check keeps the
# local agent rules from drifting: while upstream is not ready, AGENTS.md points agents
# to interim UIAI browser captures/diagnostics; once upstream readiness closes, the
# task can promote AGENTS.md to the preferred EPWA verification rule for human review.

if (-not $Root) {
    $scriptDir = if ($PSScriptRoot) { $PSScriptRoot } else { Split-Path -Parent $MyInvocation.MyCommand.Path }
    $Root = (Resolve-Path (Join-Path $scriptDir "..")).Path
}

$logDir = Join-Path $Root "logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logPath = Join-Path $logDir "epwa-readiness.log"

function Write-Log {
    param([string]$Message)
    $stamp = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
    $line = "$stamp $Message"
    Write-Output $line
    Add-Content -Path $logPath -Value $line -Encoding UTF8
}

$ghCommand = Get-Command gh -ErrorAction SilentlyContinue
$ghPath = if ($ghCommand) {
    $ghCommand.Source
} else {
    Join-Path $env:ProgramFiles "GitHub CLI\gh.exe"
}

function Get-GhIssueState {
    param([int]$Number)
    $json = & $ghPath issue view $Number --repo $Repo --json number,title,state,url,updatedAt 2>$null
    if (-not $json) { throw "No response for $Repo#$Number" }
    return ($json | ConvertFrom-Json)
}

try {
    if (-not (Test-Path $ghPath)) {
        throw "GitHub CLI 'gh' is not installed or discoverable."
    }

    & $ghPath auth status 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw "GitHub CLI is not authenticated."
    }

    $issues = foreach ($n in $ReadinessIssues) { Get-GhIssueState -Number $n }
    $summary = ($issues | ForEach-Object { "#$($_.number)=$($_.state)" }) -join "; "
    $ready = -not ($issues | Where-Object { $_.state -ne "CLOSED" })

    if ($ready) {
        Write-Log "EPWA READY in $Repo ($summary)."

        if ($ApplyRulesWhenReady) {
            $agentsPath = Join-Path $Root "AGENTS.md"
            $old = "When browser/UI verification is useful, use EPWA/Evidence PWA through UIAI Engine where available; until EPWA is fully shipped, use UIAI Engine browser captures/diagnostics as interim evidence and record the evidence summary without committing generated evidence artifacts or sensitive content."
            $new = "When browser/UI verification is useful, use EPWA/Evidence PWA through UIAI Engine as the preferred verification path and record the evidence summary without committing generated evidence artifacts or sensitive content."

            $content = Get-Content -Raw -Path $agentsPath
            if ($content.Contains($old)) {
                $content = $content.Replace($old, $new)
                Set-Content -Path $agentsPath -Value $content -NoNewline
                Write-Log "Updated AGENTS.md EPWA verification rule to ready-state wording. Review, br sync, commit, and push."
            } elseif ($content.Contains($new)) {
                Write-Log "AGENTS.md already contains ready-state EPWA verification rule."
            } else {
                Write-Log "AGENTS.md EPWA rule text not found; manual review required."
                exit 2
            }
        }
    } else {
        Write-Log "EPWA not ready in $Repo ($summary)."
    }
} catch {
    Write-Log "ERROR: $($_.Exception.Message)"
    exit 1
}
