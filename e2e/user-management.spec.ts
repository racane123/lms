import { expect, test } from "@playwright/test";
import { escapeRegExp, registerStudent } from "./helpers";

test("admin manages a user; instructors can't touch each other's courses", async ({ browser }) => {
  const userCtx = await browser.newContext();
  const user = await userCtx.newPage();
  const { email, name } = await registerStudent(user);

  // Admin promotes the new user to instructor.
  const admin = await (await browser.newContext({ storageState: "e2e/.auth/admin.json" })).newPage();
  await admin.goto(`/admin/users?q=${encodeURIComponent(email)}`);
  const row = admin.getByRole("row", { name: new RegExp(escapeRegExp(email)) });
  await row.getByLabel(`Role for ${name}`).selectOption("INSTRUCTOR");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row.getByText("Role updated.")).toBeVisible();

  // Role changes apply immediately (no re-login).
  await user.goto("/instructor");
  await expect(user.getByRole("heading", { name: "Instructor dashboard" })).toBeVisible();

  // ...but they still can't open a course owned by another instructor.
  const owner = await (await browser.newContext({ storageState: "e2e/.auth/instructor.json" })).newPage();
  await owner.goto("/instructor/courses");
  const href = await owner.getByRole("link", { name: "Introduction to Python" }).first().getAttribute("href");
  expect(href).toMatch(/^\/instructor\/courses\/.+/);
  await user.goto(href!);
  await expect(user.getByRole("heading", { name: "Page not found" })).toBeVisible();

  // Deactivation signs the user out immediately.
  admin.once("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "Deactivate" }).click();
  await expect(row.getByText("Deactivated", { exact: true })).toBeVisible();
  await user.goto("/instructor");
  await expect(user).toHaveURL(/\/login/);

  await userCtx.close();
});
