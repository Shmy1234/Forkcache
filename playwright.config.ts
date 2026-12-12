import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./web/e2e",
  outputDir: "artifacts/browser",
  workers: 1,
  retries: 0,
  reporter: [
    ["list"],
    ["junit", { outputFile: "artifacts/browser-results.xml" }],
  ],
  use: {
    baseURL: process.env.FORKCACHE_TEST_URL || "http://127.0.0.1:4173",
    channel: process.env.FORKCACHE_BROWSER_CHANNEL || undefined,
    launchOptions: {
      executablePath: process.env.FORKCACHE_BROWSER_EXECUTABLE || undefined,
    },
    viewport: { width: 1440, height: 1050 },
    trace: "retain-on-failure",
  },
});
