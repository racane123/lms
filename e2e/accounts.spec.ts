import { expect, test } from "@playwright/test";
import { escapeRegExp } from "./helpers";

test("admin imports students; they sign in with their ID, set a password; staff can reset it", async ({ browser }) => {
  const stamp = Date.now();
  const id1 = `E2E${stamp}A`;
  const id2 = `E2E${stamp}B`;
  const csv = `student_id,name\n${id1},E2E Alpha\n${id2},E2E Beta\n`;

  const admin = await (await browser.newContext({ storageState: "e2e/.auth/admin.json" })).newPage();
  await admin.goto("/admin/users/import");
  await admin.getByLabel("CSV file").setInputFiles({ name: "students.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await admin.getByRole("button", { name: "Validate" }).click();
  await expect(admin.getByText(/2 new · 0 already exist · 0 problems/)).toBeVisible();
  await admin.getByRole("button", { name: "Create accounts" }).click();
  await expect(admin.getByText("2 accounts created")).toBeVisible();

  const row = admin.getByRole("row", { name: new RegExp(escapeRegExp(id1.toLowerCase())) });
  const tempPassword = (await row.getByRole("cell").nth(2).innerText()).trim();
  expect(tempPassword).toMatch(/^[A-Z0-9]{8}$/);

  // First login with the student ID (any capitalization) → forced setup.
  const student = await (await browser.newContext()).newPage();
  await student.goto("/login");
  await student.getByLabel("Email or student ID").fill(id1);
  await student.getByLabel("Password").fill(tempPassword);
  await student.getByRole("button", { name: "Log in" }).click();
  await expect(student).toHaveURL(/\/account-setup/);

  // Protected pages stay locked until setup is done.
  await student.goto("/dashboard");
  await expect(student).toHaveURL(/\/account-setup/);

  await student.getByLabel("Temporary password").fill(tempPassword);
  await student.getByLabel("New password", { exact: true }).fill("My-New-Password-1");
  await student.getByLabel("Confirm new password").fill("My-New-Password-1");
  await student.getByRole("button", { name: "Continue" }).click();
  await expect(student).toHaveURL(/\/dashboard/);

  // Admin resets the password: shown once, and the student must set up again.
  await admin.goto(`/admin/users?q=${encodeURIComponent(id1)}`);
  const userRow = admin.getByRole("row", { name: new RegExp(escapeRegExp(id1.toLowerCase())) });
  admin.once("dialog", (d) => d.accept());
  await userRow.getByRole("button", { name: "Reset password" }).click();
  await expect(userRow.getByText(/Shown once/)).toBeVisible();
  const shown = await userRow.locator("code").innerText();
  const newTemp = shown.split(" / ")[1].trim();

  await student.goto("/dashboard");
  await expect(student).toHaveURL(/\/login/); // all sessions were revoked

  await student.getByLabel("Email or student ID").fill(id1);
  await student.getByLabel("Password").fill(newTemp);
  await student.getByRole("button", { name: "Log in" }).click();
  await expect(student).toHaveURL(/\/account-setup/);
});
