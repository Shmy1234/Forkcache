# Windows offline replay

Tested with CPython 3.11.9, Zig 0.13.0 and Ninja on Windows x64. The
producer needs build tools and wheel build dependencies. The recipient
needs Python with pip and venv and a trusted binary for the target OS.

## Build in PowerShell

Follow the [Release build](../README.md#run-from-a-checkout) with a fresh
build directory (here `artifacts/25-release`). Run from the checkout with
`setup.py` present. Each build uses a fresh temporary directory, separate
from GoogleTest archives in `build/lib`. The bundler rejects .a and .lib
entries. To test repeated wheel builds with both file types present, run
`python scripts/test_wheel.py` with pip and access to build dependencies.

```powershell
$root = Join-Path $env:TEMP ("Forkcache proof " + [guid]::NewGuid())
python -m pip wheel . --no-deps -w "$root/wheel"
python scripts/package_bundle.py --simulator artifacts/25-release/forkcache_sim.exe --wheel "$root/wheel/forkcache-0.1.0-py3-none-any.whl" --out "$root/forkcache-win64.zip"
Get-FileHash "$root/forkcache-win64.zip","$root/wheel/*.whl",artifacts/25-release/forkcache_sim.exe
```

Local SHA-256 values for 90ec4a2 with the packaging guard. Compare transfers
with your producer's hashes. Timestamps and toolchains can change rebuilds.
No archive was published.

| File | SHA-256 |
| --- | --- |
| ZIP | 430d35c792bd8d7a43d1490e08e787cbe0d0c0957133c3134601f5dbcad6a62a |
| Wheel | 184251b1e629e2e437076f0a1ba58ca84dc6d5ecc08dd552e06450fc79c19cb2 |
| Simulator | 85639648097ff4adb6a2a0b26aa1f8133d2f97cda8d2836e4563fa8cbc245f3f |

## Install offline

In a disposable PowerShell session, set `$root` to the ZIP's directory.
The restricted PATH lasts until that shell closes.

```powershell
Expand-Archive "$root/forkcache-win64.zip" "$root/Offline Replay"
Set-Location "$root/Offline Replay/forkcache-portable"
Get-FileHash wheel/*.whl,bin/*.exe
python -m venv .venv
.venv\Scripts\python -m pip install --no-index wheel\forkcache-0.1.0-py3-none-any.whl
Copy-Item bin\forkcache_sim.exe .venv\Scripts\
Remove-Item Env:FORKCACHE_SIM,Env:PYTHONPATH -ErrorAction SilentlyContinue
$env:PATH = "$env:SystemRoot\System32"
$cli = '.venv\Scripts\forkcache.exe'
$trace = 'examples/seed-1234.trace'
& $cli validate --trace $trace
& $cli benchmark --config configs/demo-pressure.conf --seeds 3 --seed-base 1234 --agents 3
foreach ($profile in 'pressure','roomy') {
    $config = "configs/demo-$profile.conf"
    & $cli replay --trace $trace --config $config --json
    foreach ($policy in 'lru','lifecycle') {
        .\bin\forkcache_sim.exe --trace $trace --config $config --policy $policy
    }
}
```

Complete policy objects matched direct native JSON including timelines.
LRU minus lifecycle recomputation was 57,104 tokens under pressure and
zero with room. Generating each seed separately (`generate --seed 1234
--agents 3 --out 1234.trace` and likewise 1235 and 1236) and running each
native policy matched all six metrics in all 12 `benchmark --json` rows
including prefix and heuristic.

For each profile, replay a file containing only `invalid` and retry the
original trace. Then temporarily rename the sibling in `.venv\Scripts`
and replay the good trace. Restore it with the copy command and repeat.
Both failures returned 1 with a JSON error on stderr and empty stdout.
Each retry matched the original direct results. Check `$LASTEXITCODE`
before consuming output. An older file does not establish success.

## Explorer check

Using the [local setup](../README.md#web-explorer) with PostgreSQL 18,
Node 26.13.1 and an empty provider key, migration and seed produced 12
runs. With Chromium installed and port 3237 free, `npm run build` then
`npm run e2e -- --grep "guest demo|guest AI"` passed both guest tests,
including offline answers and concurrent daily-limit rejection. Use a
fresh database since guest usage persists. No live service was tested.

## CPU cross-check

The [published experiment](cpu-kv.md) measured median pass times of 70.600 ms
for lifecycle and 77.892 ms for LRU. Lifecycle lost rounds 2, 4, 7 and 9.
An independent local rerun measured 94.651 versus 90.480 ms and lost
rounds 2, 4, 6, 7 and 9. Both passed the uncached oracle on 243 requests.
Reuse stayed at 96 versus 32 tokens per pass with exact future knowledge.

The [in-process cache](../experiments/cpu_kv/inference.py) trusts the
model's layer structure. Its digest checks token identity and ordered
tensor shapes, dtypes and bytes. Regrouping the same tensors into malformed
layers can preserve the digest and raise `ValueError` during unpacking.
Such input is outside the contract. Never load untrusted tensor state.
