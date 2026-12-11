import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test(
  "bundled demo serves the lab and modeled evidence without native tools",
  { timeout: 20_000 },
  async () => {
    const child = spawn(
      process.execPath,
      ["tools/demo.mjs", "--bundled", "--no-open"],
      {
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    let output = "";
    const stopped = new Promise((resolve) => child.once("exit", resolve));
    try {
      const url = await new Promise((resolve, reject) => {
        const timeout = setTimeout(
          () => reject(new Error(`Demo did not start: ${output}`)),
          15_000,
        );
        const fail = (error) => {
          clearTimeout(timeout);
          reject(error);
        };
        child.once("error", fail);
        child.once("exit", (code) =>
          fail(new Error(`Demo exited ${code}: ${output}`)),
        );
        child.stderr.on("data", (chunk) => {
          output += chunk;
        });
        child.stdout.on("data", (chunk) => {
          output += chunk;
          const match = output.match(/http:\S+:\d+/);
          if (match) {
            clearTimeout(timeout);
            resolve(match[0]);
          }
        });
      });
      const html = await fetch(url);
      assert.equal(html.status, 200);
      assert.match(await html.text(), /Forkcache - KV Cache Lab/);
      const response = await fetch(new URL("demo/dataset.json", url));
      assert.equal(response.status, 200);
      const dataset = await response.json();
      assert.equal(dataset.evidence, "modeled");
      const bundled = JSON.parse(
        readFileSync("public/demo/dataset.json", "utf8"),
      );
      assert.deepEqual(dataset, bundled);
      for (const { id, report } of dataset.scenarios) {
        const response = await fetch(new URL(`demo/${id}-report.json`, url));
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), report);
      }
    } finally {
      child.kill();
      await stopped;
    }
  },
);

test("reports unsupported demo options before starting the server", () => {
  const result = spawnSync(process.execPath, ["tools/demo.mjs", "--unknown"], {
    encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /^Demo stopped: Unknown option '--unknown'/);
});
