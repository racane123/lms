import { expect, test } from "@playwright/test";

test.describe("phone layout", () => {
  test.use({ storageState: "e2e/.auth/student.json", viewport: { width: 375, height: 812 } });

  for (const path of ["/courses", "/dashboard", "/my-learning", "/progress", "/notifications", "/profile"]) {
    test(`${path} has no horizontal scrolling`, async ({ page }) => {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test("navigation is reachable on mobile", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "My learning" })).toBeVisible();
  });
});
