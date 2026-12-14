import { expect, test } from "@playwright/test";

// Phase 0 smoke test: the app boots and serves the home page.
// Each later phase adds one spec per user journey (see docs/PRODUCT_REQUIREMENTS.md §8).
test("home page loads", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  await expect(page.locator("body")).toBeVisible();
});
