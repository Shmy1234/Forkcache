$ErrorActionPreference = 'Stop'
$scripts = 'C:\dev\portfolio\.factory\scripts'
$state = 'C:\dev\portfolio\.factory\state'
New-Item -ItemType Directory -Force -Path $scripts, $state | Out-Null
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'push-Forkcache-finish.ps1') -Destination (Join-Path $scripts 'push-Forkcache-finish.ps1')
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Forkcache-finish-pr-body.md') -Destination (Join-Path $state 'Forkcache-finish-pr-body.md')
$run = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'run.jsonl')).Trim()
$logPath = Join-Path $state 'runs.jsonl'
$existing = if (Test-Path -LiteralPath $logPath) { [IO.File]::ReadAllLines($logPath) } else { @() }
if ($run -notin $existing) {
  [IO.File]::AppendAllText($logPath, $run + [Environment]::NewLine, [Text.UTF8Encoding]::new($false))
}
Write-Output 'Installed Forkcache finish handoff. Nothing pushed or published.'