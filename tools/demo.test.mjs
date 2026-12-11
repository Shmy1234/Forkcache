import assert from "node:assert/strict";
import { spawn } from "node:child_process";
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
      assert.ok(dataset.scenarios.length > 0);
    } finally {
      child.kill();
      await stopped;
    }
  },
);
