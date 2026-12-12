import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const layouts = [
  { width: 1440, height: 1050 },
  { width: 1024, height: 900 },
  { width: 390, height: 844 },
  { width: 320, height: 740 },
];

async function audit(page: Page, view: string) {
  const result = await new AxeBuilder({ page }).withTags(tags).analyze();
  const violations = result.violations.map(({ id, nodes }) => ({
    id,
    targets: nodes.map(({ target }) => target),
  }));
  expect(violations, view).toEqual([]);
  const widths = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(widths.document, `${view} document width`).toBe(widths.viewport);
}

for (const { width, height } of layouts) {
  test(`passes WCAG AA axe checks at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/?policy=lifecycle&seed=1234");
    await expect(
      page.getByRole("heading", { name: "Memory over time" }),
    ).toBeVisible();
    await audit(page, "Explore trace");
    await page.getByRole("tab", { name: "Model & evidence" }).click();
    await expect(
      page.getByRole("heading", { name: "Model & evidence" }),
    ).toBeVisible();
    await audit(page, "Model & evidence");
  });
}

test("keeps one fixed palette under a light system preference and suppresses the loading animation with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/demo/dataset.json", async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto("/?theme=light");
  await expect(page.locator(".loading-line")).toHaveCSS(
    "animation-name",
    "none",
  );
  release();
  await expect(
    page.getByRole("heading", { name: "Memory over time" }),
  ).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme");
  await expect(page.locator("html")).toHaveCSS(
    "background-color",
    "rgb(14, 25, 29)",
  );
  await expect(page.getByRole("button", { name: /theme/i })).toHaveCount(0);
  await expect(page).not.toHaveURL(/theme=/);
});
