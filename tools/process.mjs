import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

export function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    timeout: 300_000,
    maxBuffer: 32 * 1024 ** 2,
    ...options,
  });
  if (result.error) throw new Error(`${command}: ${result.error.message}`);
  if (result.status !== 0)
    throw new Error(
      `${command} exited ${result.status}: ${result.stderr ?? ""}`,
    );
  return result.stdout ?? "";
}

export function findPython(explicit) {
  const candidates = explicit
    ? [explicit]
    : [
        resolve(".venv/Scripts/python.exe"),
        resolve(".venv/bin/python"),
        "python3",
        "python",
      ];
  for (const command of candidates) {
    const result = spawnSync(
      command,
      ["-c", "import sys; sys.exit(sys.version_info < (3, 11))"],
      { encoding: "utf8", timeout: 10_000 },
    );
    if (result.status === 0) return command;
  }
  throw new Error(
    "Python 3.11+ is required. Install it or pass --python PATH.",
  );
}

export function findSimulator(explicit) {
  if (explicit) return resolve(explicit);
  const candidate = [
    "build/forkcache_sim",
    "build/forkcache_sim.exe",
    "build/Release/forkcache_sim.exe",
  ].find(existsSync);
  if (!candidate)
    throw new Error("Simulator missing. Run npm run demo to build it first.");
  return resolve(candidate);
}
