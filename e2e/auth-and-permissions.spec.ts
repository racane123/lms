import { expect, test } from "@playwright/test";

test.describe("anonymous visitors", () => {
  test("are sent to login for protected pages", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=(%2F|\/)admin/);
  });

  test("can browse the public catalog", async ({ page }) => {
    await page.goto("/courses");
    await expect(page.getByRole("heading", { name: "Course catalog" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Introduction to Python" })).toBeVisible();
  });

  test("see an error for a wrong password", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("definitely-wrong-password");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /invalid/i })).toBeVisible();
  });
});

test.describe("student", () => {
  test.use({ storageState: "e2e/.auth/student.json" });

  test("is kept out of admin and instructor areas", async ({ page }) => {
    for (const path of ["/admin", "/admin/users", "/instructor", "/instructor/courses/new"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/dashboard$/);
    }
  });
});

test.describe("instructor", () => {
  test.use({ storageState: "e2e/.auth/instructor.json" });

  test("is kept out of the admin area", async ({ page }) => {
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/instructor$/);
  });
});

test.describe("admin", () => {
  test.use({ storageState: "e2e/.auth/admin.json" });

  test("can open user management", async ({ page }) => {
    await page.goto("/admin/users");
    await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();
  });
});
