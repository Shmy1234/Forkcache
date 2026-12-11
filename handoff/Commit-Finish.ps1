$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath 'C:\dev\portfolio\Forkcache'
$branch = git branch --show-current
if ($LASTEXITCODE -ne 0 -or $branch.Trim() -ne 'agent/v01-base') { throw 'Expected agent/v01-base' }
$staged = git diff --cached --name-only
if ($LASTEXITCODE -ne 0 -or $staged) { throw 'The index must be empty before creating finish commits' }
$portableCmake = Join-Path $PWD 'artifacts\tools\python\Lib\site-packages\cmake\data\bin'
if (Test-Path -LiteralPath $portableCmake) {
  $env:PATH = "$portableCmake;$PWD\artifacts\tools\python\Scripts;$env:PATH"
  $env:ZIG_GLOBAL_CACHE_DIR = "$PWD\artifacts\zig-global"
  $env:ZIG_LOCAL_CACHE_DIR = "$PWD\artifacts\zig-local"
}
if (Test-Path -LiteralPath 'artifacts\browsers') { $env:PLAYWRIGHT_BROWSERS_PATH = "$PWD\artifacts\browsers" }
$env:CMAKE_BUILD_PARALLEL_LEVEL = '2'
$env:npm_config_cache = "$PWD\artifacts\npm-cache"
$changes = @(
  @{ Message = 'Validate finite cost inputs and accept Windows traces'; Files = @('src/cost_model.cpp', 'src/trace.cpp', 'tests/cpp/cost_model_test.cpp', 'tests/cpp/trace_test.cpp') },
  @{ Message = 'Export modeled branch phases and block occupancy'; Files = @('include/forkcache/metrics.hpp', 'include/forkcache/simulator.hpp', 'src/metrics.cpp', 'src/simulator.cpp', 'tests/cpp/simulator_test.cpp') },
  @{ Message = 'Add locked frontend and browser verification dependencies'; Files = @('package.json', 'package-lock.json') },
  @{ Message = 'Generate reproducible multi-budget showcase datasets'; Files = @('tools/data-contract.mjs', 'tools/data-contract.test.mjs', 'tools/process.mjs', 'tools/demo.mjs', 'tools/generate-demo.mjs', 'configs/demo-pressure.conf', 'configs/demo-roomy.conf', 'public/demo', 'docs/results.md') },
  @{ Message = 'Build an accessible policy and trace exploration lab'; Files = @('web', 'index.html', 'tsconfig.json', 'vite.config.ts', 'eslint.config.js', 'playwright.config.ts', 'tools/browser-tests.mjs') },
  @{ Message = 'Document the showcase workflow and evidence limits'; Files = @('README.md', 'docs/architecture.md', 'docs/spec.md', 'docs/showcase.md', 'docs/adr/0001-showcase-results-boundary.md', 'docs/images/dashboard.png') },
  @{ Message = 'Record verification and prepare the finish handoff'; Files = @('PROGRESS.md', 'handoff') }
)
foreach ($change in $changes) {
  & 'C:\Program Files\Git\bin\sh.exe' ./verify --fast
  if ($LASTEXITCODE -ne 0) { throw 'Verification failed; no commit made' }
  git add -- $change.Files
  if ($LASTEXITCODE -ne 0) { throw 'Staging failed' }
  $pending = git diff --cached --name-only
  if ($pending) {
    git commit -m $change.Message
    if ($LASTEXITCODE -ne 0) { throw 'Commit failed' }
  }
}
git status --short