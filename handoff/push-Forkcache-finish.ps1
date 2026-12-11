$ErrorActionPreference = 'Stop'
$repository = 'C:\dev\portfolio\Forkcache'
$body = 'C:\dev\portfolio\.factory\state\Forkcache-finish-pr-body.md'
$branch = 'agent/v01-base'

function Invoke-Checked {
  param([string]$Executable, [string[]]$Arguments)
  & $Executable @Arguments
  if ($LASTEXITCODE -ne 0) { throw "$Executable failed with exit code $LASTEXITCODE" }
}

$account = gh api user --jq .login
if ($LASTEXITCODE -ne 0 -or $account.Trim() -ne 'Shmy1234') {
  throw 'ABORT: active gh account is not Shmy1234'
}
Set-Location -LiteralPath $repository
$currentBranch = git branch --show-current
if ($LASTEXITCODE -ne 0 -or $currentBranch.Trim() -ne $branch) {
  throw 'ABORT: expected agent/v01-base'
}
$dirty = git status --porcelain
if ($LASTEXITCODE -ne 0 -or $dirty) { throw 'ABORT: working tree must be clean' }
if (-not (Test-Path -LiteralPath $body)) {
  $body = Join-Path $PSScriptRoot 'Forkcache-finish-pr-body.md'
}
if (-not (Test-Path -LiteralPath $body)) { throw 'ABORT: PR body is missing' }
Invoke-Checked 'git' @('push', '-u', 'origin', $branch)
$existing = gh pr list --repo Shmy1234/Forkcache --head $branch --state open --json number --jq '.[0].number // empty'
if ($LASTEXITCODE -ne 0) { throw 'ABORT: could not inspect existing PRs' }
if ($existing) {
  Invoke-Checked 'gh' @('pr', 'edit', $existing, '--repo', 'Shmy1234/Forkcache', '--title', 'v1: finish and polish', '--body-file', $body)
} else {
  Invoke-Checked 'gh' @('pr', 'create', '--repo', 'Shmy1234/Forkcache', '--base', 'main', '--head', $branch, '--title', 'v1: finish and polish', '--body-file', $body)
}
$number = gh pr view $branch --repo Shmy1234/Forkcache --json number --jq .number
if ($LASTEXITCODE -ne 0 -or -not $number) { throw 'ABORT: could not find PR number' }
Invoke-Checked 'gh' @('pr', 'edit', $number, '--repo', 'Shmy1234/Forkcache', '--add-label', 'protected-change')
Invoke-Checked 'gh' @('pr', 'view', $number, '--repo', 'Shmy1234/Forkcache', '--json', 'url', '--jq', '.url')