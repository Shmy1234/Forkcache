import { spawn } from "node:child_process";
import { preview } from "vite";

const server = await preview({
  preview: { host: "127.0.0.1", port: 4173, strictPort: true },
});
try {
  const code = await new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        "node_modules/@playwright/test/cli.js",
        "test",
        ...process.argv.slice(2),
      ],
      { stdio: "inherit" },
    );
    child.once("error", reject);
    child.once("exit", resolve);
  });
  process.exitCode = code ?? 1;
} finally {
  server.httpServer.closeAllConnections();
  await server.close();
}
