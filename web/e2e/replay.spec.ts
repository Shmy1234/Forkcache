import { expect, test } from "@playwright/test";

test("steps through exact recorded pressure samples with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?policy=lifecycle&seed=1234");
  const replay = page.getByRole("region", { name: "Branch transition" });
  await expect(replay).toContainText("Recorded result · Modeled");
  await expect(replay.getByRole("button", { name: "Play" })).toBeDisabled();
  await replay.getByRole("button", { name: "Reset" }).press("Enter");
  await expect(replay).toContainText("Before prefill");
  await expect(page.locator(".sample-note")).toContainText(
    "41.27 s · 0 dropped KV blocks",
  );
  await replay.getByRole("button", { name: "Step" }).press("Enter");
  await expect(replay).toContainText("Branch 9 starts prefill");
  await expect(page.locator(".sample-note")).toContainText(
    "43.08 s · 8 dropped KV blocks",
  );
  await expect(page).toHaveURL(/time_us=43081384/);
  await page.reload();
  await expect(page.locator(".sample-note")).toContainText(
    "43.08 s · 8 dropped KV blocks",
  );
  await replay.getByRole("button", { name: "Step" }).press("Enter");
  await expect(page.locator(".sample-note")).toContainText(
    "43.13 s · 15 dropped KV blocks",
  );
});

test("pauses on command and when the replay scrolls out of view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 600 });
  await page.clock.install();
  await page.goto("/?policy=heuristic&seed=1234");
  const replay = page.getByRole("region", { name: "Branch transition" });
  const play = replay.getByRole("button", { name: "Play", exact: true });
  const pause = replay.getByRole("button", { name: "Pause", exact: true });
  await play.click();
  await expect(pause).toBeVisible();
  await page.clock.runFor(800);
  await expect(replay).toContainText("+8 swapped");
  await pause.press("Enter");
  await page.clock.runFor(1600);
  await expect(replay).toContainText("Branch 9 starts prefill");
  await play.press("Enter");
  await expect(pause).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(play).toBeVisible();
  await page.clock.runFor(1600);
  await expect(replay).toContainText("Branch 9 starts prefill");
  await play.click();
  await page.clock.runFor(800);
  await expect(replay).toContainText("Next memory sample");
  await expect(play).toBeVisible();
  await page.getByRole("combobox", { name: "Workload" }).selectOption("roomy");
  await expect(replay).toHaveCount(0);
});

for (const width of [1440, 1024, 390]) {
  test(`locks the trace and branch playheads to the same x axis at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/?cursor=25");
    const plot = page.locator(".memory-chart");
    const lane = page.locator(".branch-track").first();
    const compareAxes = async () => {
      const chartCursor = await plot.locator(".cursor-line").boundingBox();
      const laneCursor = await lane.locator(".timeline-cursor").boundingBox();
      expect(chartCursor).not.toBeNull();
      expect(laneCursor).not.toBeNull();
      expect(Math.abs(chartCursor!.x - laneCursor!.x)).toBeLessThan(2);
    };
    await compareAxes();
    const bounds = (await plot.boundingBox())!;
    await plot.hover({
      position: { x: bounds.width * 0.7, y: bounds.height / 2 },
    });
    await compareAxes();
    await expect(page.getByRole("slider")).toHaveValue("25");
  });
}
