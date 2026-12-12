# Desktop feasibility

Decision: do not add a desktop shell now. The browser lab already covers the desktop
workflows this project needs, and a shell would add a new runtime, new dependencies and a
second release path without enabling anything a user cannot already do.

## Existing stack

- Simulator: C++20 library `forkcache_core` with the `forkcache_sim` CLI and CTest suite,
  built with CMake. It reads seeded trace files and writes JSON reports.
- Trace and report tooling: Python 3.11 package (ruff, strict mypy, pytest).
- Lab: React 19 and Vite 8 static site. `tools/generate-demo.mjs` turns simulator output
  into `public/demo/dataset.json` (about 0.7 MB for 3 workloads, 2 seeds and 4 policies).
  The browser parses it with `tools/data-contract.mjs`, imports other datasets through a
  file input, and exports the current dataset as JSON.
- There is no server, no account, no network call after load and no native client.
- CI: one Ubuntu job that runs `./verify --full`. Nothing builds or signs installers.

## Does a desktop shell help?

| Need from the brief | Status in the browser | Gain from a shell |
|---|---|---|
| Local files | File input import and JSON download work offline. Data stays in the tab. | Native dialogs and recent files. Small. |
| Large trace imports | The bundled dataset is 0.7 MB. The CLI writes reports far below browser limits. | None until a real trace exceeds what a tab can parse. No such trace exists. |
| Long sessions | Every view state is in the URL (`workload`, `policy`, `seed`, `cursor`, `time_us`, `view`), so a session survives reloads and can be bookmarked. | Window and panel layout persistence. Small. |
| Dense inspection | The 1440 px layout already shows the memory chart, replay, branch tracks and inspector together. | Multiple windows. Not needed for one run at a time. |
| Offline compute | Simulation runs in the CLI. The lab only replays exported results. | A shell could launch `forkcache_sim`, but that needs allowlisted process IPC and per-platform binaries for a feature nobody has asked for. |

The honest gain is native dialogs and remembered window state. That does not justify a
second runtime for a research prototype whose results are modeled, not measured.

## Tauri vs Electron for this repo

| Factor | Tauri 2 | Electron |
|---|---|---|
| Toolchain fit | Needs Rust and cargo, which this repo does not use. `verify` would gain a Rust step and CI a Rust setup. | Fits the existing Node toolchain. |
| Size | Uses the system webview. Installers of a few MB. | Bundles Chromium and Node. Installers near 100 MB. |
| Security model | Capability allowlist per command, no Node in the renderer by default. | Secure only with `contextIsolation`, `sandbox`, no `nodeIntegration` and a narrow preload bridge, all of which must be kept that way. |
| Rendering parity | WebView2 on Windows, WebKit on macOS and Linux. The Playwright suite only covers Chromium. | Same Chromium as the tests. |
| Maintenance | New language and release train. | Frequent Chromium security releases to track. |

If a shell becomes justified, Tauri is the better fit on size and default security, but only
after Rust is accepted into the toolchain. Electron is the lower-friction option if the
team wants to stay on Node only.

## What would change the decision

- A recorded trace large enough that browser parsing or memory becomes a measured problem.
- A request to run the simulator from the lab instead of the CLI.
- Owner approval for new dependencies and a protected change to the lockfile and CI.

Until one of those holds, the work goes into the web lab: keyboard flow, the recorded
replay and the 320 px layout. No desktop shell, package or lockfile change was made.
