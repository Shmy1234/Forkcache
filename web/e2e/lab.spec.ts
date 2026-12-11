import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { numeric } from "../data";
import type { Dataset } from "../types";

const dataset = JSON.parse(
  readFileSync("public/demo/dataset.json", "utf8"),
) as Dataset;

test("switches policies and seeds using real simulator outputs, and exports JSON", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Keep what runs next." }),
  ).toBeVisible();
  await page.getByLabel("Retention policy").selectOption("lru");
  const expected = dataset.scenarios[0].traces[0].results.lru!;
  await expect(page.locator(".primary-stat strong")).toHaveText(
    numeric(expected.modeled_goodput_tokens_per_s),
  );
  await page.getByLabel("Trace seed").selectOption("1235");
  await expect(page).toHaveURL(/seed=1235/);
  await page
    .getByRole("combobox", { name: "Workload", exact: true })
    .selectOption("roomy");
  await expect(page.getByText("16384 MiB KV / 2048 MiB host")).toBeVisible();
  await page.getByRole("slider").focus();
  await page.keyboard.press("ArrowRight");
  await page
    .getByRole("button", { name: "Inspect branch 0", exact: true })
    .click();
  await expect(page.getByText(/Branch 0 \/ root/)).toBeVisible();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export results" }).click();
  const download = await downloading;
  expect(JSON.parse(readFileSync((await download.path())!, "utf8"))).toEqual(
    dataset,
  );
});

for (const theme of ["dark", "light"]) {
  test(`has no automated WCAG AA violations in ${theme} mode`, async ({
    page,
  }) => {
    await page.goto(`/?theme=${theme}&policy=lifecycle&seed=1234`);
    await expect(
      page.getByRole("heading", { name: "Keep what runs next." }),
    ).toBeVisible();
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.screenshot({
      path: `artifacts/${theme}-dashboard.png`,
      fullPage: true,
    });
    await page.getByRole("tab", { name: "Model & evidence" }).click();
    await expect(
      page.getByRole("heading", { name: "Evidence, with its boundaries." }),
    ).toBeVisible();
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
  });
}

test("handles failed loads, invalid imports, and recovery without losing valid data", async ({
  page,
}) => {
  await page.route("**/demo/dataset.json", (route) =>
    route.fulfill({ status: 503, body: "unavailable" }),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText(
    "Could not load results.",
  );
  await page.getByLabel("Import result file").setInputFiles({
    name: "demo.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(dataset)),
  });
  await expect(
    page.getByRole("heading", { name: "Keep what runs next." }),
  ).toBeVisible();
  await page.getByLabel("Retention policy").selectOption("lru");
  await page.getByRole("tab", { name: "Model & evidence" }).click();
  await page.getByLabel("Import result file").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"schema_version":9}'),
  });
  await expect(page.getByRole("alert")).toContainText("schema version");
  await expect(page.getByLabel("Retention policy")).toHaveValue("lru");
  await expect(
    page.getByRole("tab", { name: "Model & evidence" }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("heading", { name: "Keep what runs next." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("shows loading and empty states", async ({ page }) => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/demo/dataset.json", async (route) => {
    await gate;
    await route.fulfill({
      json: { schema_version: 1, evidence: "modeled", scenarios: [] },
    });
  });
  await page.goto("/");
  await expect(
    page.getByRole("status", { name: "Loading results" }),
  ).toContainText("Reading simulator outputs");
  release();
  await expect(
    page.getByRole("heading", { name: "No experiment runs yet." }),
  ).toBeVisible();
});

test("keeps the mobile layout within the viewport and honors deep links", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?workload=balanced&policy=prefix&seed=1235&theme=light");
  await expect(page.getByLabel("Retention policy")).toHaveValue("prefix");
  await expect(page.getByLabel("Trace seed")).toHaveValue("1235");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.screenshot({
    path: "artifacts/mobile-dashboard.png",
    fullPage: true,
  });
});

test("plots host occupancy above the device budget without clipping", async ({
  page,
}) => {
  await page.goto("/?workload=pressure&policy=heuristic&seed=1235");
  await expect(
    page.getByRole("heading", { name: "Memory over time" }),
  ).toBeVisible();
  const path = await page.locator(".swap-line").getAttribute("d");
  expect(path).not.toMatch(/-\d/);
});

test("restores the inspected time and evidence tab from the URL", async ({
  page,
}) => {
  await page.goto(
    "/?workload=pressure&policy=lifecycle&seed=1235&cursor=25&view=method",
  );
  await expect(
    page.getByRole("tab", { name: "Model & evidence" }),
  ).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Explore trace" }).click();
  await expect(page.getByRole("slider")).toHaveValue("25");
  await page.getByRole("slider").fill("75");
  await expect(page).toHaveURL(/cursor=75/);
  const valueText = await page
    .getByRole("slider")
    .getAttribute("aria-valuetext");
  expect(valueText).toMatch(/seconds modeled/);
  await page.reload();
  await expect(page.getByRole("slider")).toHaveValue("75");
  await page.getByRole("tab", { name: "Model & evidence" }).click();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Evidence, with its boundaries." }),
  ).toBeVisible();
});

test("keeps all header actions reachable at 320 pixels", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Keep what runs next." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  for (const name of ["Import JSON", "Export results"]) {
    const bounds = await page.getByRole("button", { name }).boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
  }
  await page.screenshot({
    path: "artifacts/narrow-dashboard.png",
    fullPage: true,
  });
});

test("scrubs and changes result tabs by keyboard", async ({ page }) => {
  await page.goto("/?cursor=25");
  const scrubber = page.getByRole("slider", { name: "Inspect modeled time" });
  await scrubber.focus();
  await scrubber.press("ArrowRight");
  await expect(scrubber).toHaveValue("26");
  await scrubber.press("PageUp");
  await expect(scrubber).toHaveValue("36");
  await scrubber.press("End");
  await expect(scrubber).toHaveValue("100");
  await scrubber.press("Home");
  await expect(scrubber).toHaveValue("0");
  await expect(scrubber).toHaveAttribute(
    "aria-valuetext",
    "0.00 seconds modeled",
  );

  const explore = page.getByRole("tab", { name: "Explore trace" });
  const method = page.getByRole("tab", { name: "Model & evidence" });
  await explore.focus();
  await explore.press("ArrowRight");
  await expect(method).toBeFocused();
  await expect(method).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("tabpanel", { name: "Model & evidence" }),
  ).toBeVisible();
  await method.press("Home");
  await expect(explore).toBeFocused();
  await expect(explore).toHaveAttribute("aria-selected", "true");
  await expect(scrubber).toHaveValue("0");
});

test("previews chart samples and pins the inspected time", async ({ page }) => {
  await page.goto("/?policy=heuristic&cursor=0");
  const plot = page.locator(".plot-target");
  const bounds = (await plot.boundingBox())!;
  const position = { x: Math.round(bounds.width / 2), y: 12 };
  const readout = page
    .locator(".chart-summary")
    .getByText("Preview time", { exact: true });
  const slider = page.getByRole("slider");
  await plot.hover({ position });
  await expect(readout).toBeVisible();
  await expect(slider).toHaveValue("0");
  await plot.click({ position });
  await expect(
    page.locator(".chart-summary").getByText("Time cursor", { exact: true }),
  ).toBeVisible();
  expect(Number(await slider.inputValue())).toBeCloseTo(50, 0);
  await expect(
    page.locator(".chart-summary").getByText("Host swapped", { exact: true }),
  ).toBeVisible();
});

test("recovers from broken JSON and exports the imported dataset", async ({
  page,
}) => {
  await page.goto("/");
  const importButton = page.getByRole("button", { name: "Import JSON" });
  const exportButton = page.getByRole("button", { name: "Export results" });
  const file = page.getByLabel("Import result file");
  await expect(exportButton).toBeEnabled();
  await importButton.focus();
  await importButton.press("Tab");
  await expect(exportButton).toBeFocused();
  await exportButton.press("Tab");
  await expect(page.getByRole("combobox", { name: "Workload" })).toBeFocused();

  await file.setInputFiles({
    name: "fixture.json",
    mimeType: "application/json",
    buffer: Buffer.from("{"),
  });
  await expect(page.getByRole("alert")).toContainText(
    "fixture.json: Choose a valid JSON file exported from Forkcache.",
  );
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(importButton).toBeFocused();

  const imported = { ...dataset, scenarios: dataset.scenarios.slice(0, 1) };
  await file.setInputFiles({
    name: "fixture.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(imported)),
  });
  await expect(page.getByText("Imported fixture.json")).toBeVisible();
  const downloading = page.waitForEvent("download");
  await exportButton.click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("forkcache-results.json");
  expect(JSON.parse(readFileSync((await download.path())!, "utf8"))).toEqual(
    imported,
  );
});

test("keeps imported results when the bundled request is still pending", async ({
  page,
}) => {
  await page.route("**/demo/dataset.json", async (route) => {
    await route.request().response();
  });
  const cancelled = page.waitForEvent("requestfailed", (request) =>
    request.url().endsWith("/demo/dataset.json"),
  );
  await page.goto("/");
  await expect(
    page.getByRole("status", { name: "Loading results" }),
  ).toBeVisible();
  const imported = { ...dataset, scenarios: dataset.scenarios.slice(1, 2) };
  await page.getByLabel("Import result file").setInputFiles({
    name: "early.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(imported)),
  });
  await expect(page.getByText("Imported early.json")).toBeVisible();
  await cancelled;
  await expect(
    page.getByRole("status", { name: "Loading results" }),
  ).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Workload" })).toHaveValue(
    imported.scenarios[0].id,
  );
});

for (const scenario of dataset.scenarios) {
  test(`round-trips every policy in ${scenario.name}`, async ({ page }) => {
    const trace = scenario.traces.at(-1)!;
    await page.goto(
      `/?workload=${scenario.id}&seed=${trace.seed}&theme=light&cursor=62.5`,
    );
    const select = page.getByLabel("Retention policy");
    const goodput = page.locator(".primary-stat strong");
    for (const [policy, run] of Object.entries(trace.results)) {
      await select.selectOption(policy);
      await expect(goodput).toHaveText(
        numeric(run.modeled_goodput_tokens_per_s),
      );
      await expect(page).toHaveURL(new RegExp(`policy=${policy}`));
      await page.reload();
      await expect(select).toHaveValue(policy);
      await expect(
        page.getByRole("combobox", { name: "Workload", exact: true }),
      ).toHaveValue(scenario.id);
      await expect(page.getByLabel("Trace seed")).toHaveValue(
        String(trace.seed),
      );
      await expect(page.getByRole("slider")).toHaveValue("62.5");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    }
  });
}

test("canonicalizes invalid link parameters without dropping the hash", async ({
  page,
}) => {
  await page.goto(
    "/?workload=unknown&policy=constructor&seed=NaN&cursor=999&theme=sepia&view=unknown#main",
  );
  await expect(page.getByRole("slider")).toHaveValue("100");
  const url = new URL(page.url());
  expect(Object.fromEntries(url.searchParams)).toEqual({
    workload: "pressure",
    policy: "lifecycle",
    seed: "1234",
    cursor: "100.0",
    theme: "dark",
    view: "explore",
  });
  expect(url.hash).toBe("#main");
});
