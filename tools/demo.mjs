import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { run } from "./process.mjs";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
try {
  const { values } = parseArgs({
    options: {
      "no-open": { type: "boolean" },
      bundled: { type: "boolean" },
      python: { type: "string" },
    },
  });
  if (!existsSync("node_modules/vite")) {
    run(process.platform === "win32" ? "npm.cmd" : "npm", ["ci"], {
      stdio: "inherit",
      shell: process.platform === "win32",
    });
  }
  if (values.bundled) {
    if (!existsSync("public/demo/dataset.json"))
      throw new Error(
        "Bundled results are missing. Run npm run demo to regenerate them.",
      );
    console.log(
      "Opening bundled modeled results. Run npm run demo to regenerate evidence.",
    );
  } else {
    run("cmake", ["-S", ".", "-B", "build", "-DCMAKE_BUILD_TYPE=Release"], {
      stdio: "inherit",
    });
    run(
      "cmake",
      ["--build", "build", "--config", "Release", "--parallel", "2"],
      {
        stdio: "inherit",
      },
    );
    run(
      "ctest",
      ["--test-dir", "build", "-C", "Release", "--output-on-failure"],
      { stdio: "inherit" },
    );
    run(
      process.execPath,
      [
        "tools/generate-demo.mjs",
        ...(values.python ? ["--python", values.python] : []),
      ],
      { stdio: "inherit" },
    );
  }
  const { createServer } = await import("vite");
  const server = await createServer({
    server: { host: "127.0.0.1", open: !values["no-open"] },
    root: resolve("."),
  });
  await server.listen();
  console.log(`Forkcache lab ready at ${server.resolvedUrls.local[0]}`);
} catch (problem) {
  console.error(`Demo stopped: ${problem.message}`);
  process.exitCode = 1;
}
