import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const layouts = [
  { theme: "dark", width: 1440, height: 1050, image: "dashboard" },
  { theme: "light", width: 1440, height: 1050, image: "dashboard-light" },
  { theme: "dark", width: 375, height: 812, image: "dashboard-mobile" },
  { theme: "light", width: 375, height: 812 },
  { theme: "dark", width: 320, height: 740 },
  { theme: "light", width: 320, height: 740 },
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

for (const { theme, width, height, image } of layouts) {
  test(`passes WCAG AA axe checks at ${width}px in ${theme} mode`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(`/?theme=${theme}&policy=lifecycle&seed=1234`);
    await expect(
      page.getByRole("heading", { name: "Memory over time" }),
    ).toBeVisible();
    await audit(page, "Explore trace");
    if (image) {
      await page.screenshot({
        path: `artifacts/${image}.png`,
        fullPage: true,
        animations: "disabled",
      });
    }
    await page.getByRole("tab", { name: "Model & evidence" }).click();
    await expect(
      page.getByRole("heading", { name: "Evidence, with its boundaries." }),
    ).toBeVisible();
    await audit(page, "Model & evidence");
  });
}

test("honors system theme and suppresses the loading animation with reduced motion", async ({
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
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator(".loading-line")).toHaveCSS(
    "animation-name",
    "none",
  );
  release();
  await expect(
    page.getByRole("heading", { name: "Memory over time" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Switch to dark theme" })
    .press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page).toHaveURL(/theme=dark/);
});
