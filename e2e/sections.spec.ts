import { expect, test } from "@playwright/test";
import { escapeRegExp } from "./helpers";

test("sections enroll students into restricted courses; removing them withdraws access", async ({ browser }) => {
  const stamp = Date.now();
  const term = `E2E Term ${stamp}`;
  const section = `E2E Section ${stamp}`;
  const courseTitle = `E2E Class Course ${stamp}`;
  const studentId = `E2S${stamp}`;

  // 1. Admin creates a current term and a section.
  const admin = await (await browser.newContext({ storageState: "e2e/.auth/admin.json" })).newPage();
  await admin.goto("/admin/sections");
  await admin.getByLabel("Term name", { exact: true }).fill(term);
  await admin.getByLabel("Make this the current term").check();
  await admin.getByRole("button", { name: "Add term" }).click();
  await admin.getByLabel("Section name", { exact: true }).fill(section);
  await admin.getByRole("button", { name: "Add section" }).click();
  await expect(admin.getByRole("link", { name: section })).toBeVisible();

  // 2. Instructor creates a RESTRICTED course, publishes it, assigns the section.
  const instr = await (await browser.newContext({ storageState: "e2e/.auth/instructor.json" })).newPage();
  await instr.goto("/instructor/courses/new");
  await instr.getByLabel("Title").fill(courseTitle);
  await instr.getByLabel("Enrollment").selectOption("RESTRICTED");
  await instr.getByRole("button", { name: "Create course" }).click();
  await expect(instr).toHaveURL(/\/instructor\/courses\/[^/]+$/);
  const courseId = instr.url().split("/").pop()!;

  await instr.getByLabel("New module title").fill("Module one");
  await instr.getByRole("button", { name: "Add module" }).click();
  await instr.getByLabel("New lesson title").fill("Lesson one");
  await instr.getByRole("button", { name: "Add lesson" }).click();
  await expect(instr.getByRole("link", { name: "Lesson one" })).toBeVisible();
  await instr.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(instr.getByRole("button", { name: "Unpublish" })).toBeVisible();

  await instr.getByLabel("Add a section").selectOption({ label: section });
  await instr.getByRole("button", { name: "Assign section" }).click();
  await expect(instr.getByText(section)).toBeVisible();

  // 3. Restricted courses are not in the public catalog.
  const anon = await (await browser.newContext()).newPage();
  await anon.goto(`/courses?q=${encodeURIComponent(courseTitle)}`);
  await expect(anon.getByText("No courses match your filters")).toBeVisible();

  // 4. Admin imports a student straight into the section.
  await admin.goto("/admin/users/import");
  await admin.getByLabel("CSV file").setInputFiles({
    name: "students.csv", mimeType: "text/csv",
    buffer: Buffer.from(`student_id,name,section\n${studentId},E2E Sectioned,${section}\n`),
  });
  await admin.getByRole("button", { name: "Validate" }).click();
  await expect(admin.getByText(/1 new · 0 already exist · 0 problems · 1 to place in sections/)).toBeVisible();
  await admin.getByRole("button", { name: "Create accounts" }).click();
  await expect(admin.getByText("1 accounts created")).toBeVisible();
  const resultRow = admin.getByRole("row", { name: new RegExp(escapeRegExp(studentId.toLowerCase())) });
  const tempPassword = (await resultRow.getByRole("cell").nth(2).innerText()).trim();

  // 5. The student signs in, completes setup, and is already enrolled.
  const student = await (await browser.newContext()).newPage();
  await student.goto("/login");
  await student.getByLabel("Email or student ID").fill(studentId);
  await student.getByLabel("Password").fill(tempPassword);
  await student.getByRole("button", { name: "Log in" }).click();
  await expect(student).toHaveURL(/\/account-setup/);
  await student.getByLabel("Temporary password").fill(tempPassword);
  await student.getByLabel("New password", { exact: true }).fill("My-New-Password-1");
  await student.getByLabel("Confirm new password").fill("My-New-Password-1");
  await student.getByRole("button", { name: "Continue" }).click();
  await expect(student).toHaveURL(/\/dashboard/);
  await expect(student.getByText(courseTitle)).toBeVisible();

  await student.goto(`/learn/${courseId}`);
  await expect(student.getByRole("heading", { name: "Lesson one" })).toBeVisible();

  // 6. Removing the student from the section withdraws them from the course.
  await admin.goto("/admin/sections");
  await admin.getByRole("link", { name: section }).click();
  const memberRow = admin.getByRole("row", { name: new RegExp(escapeRegExp(studentId.toLowerCase())) });
  admin.once("dialog", (d) => d.accept());
  await memberRow.getByRole("button", { name: "Remove" }).click();
  await expect(memberRow).toHaveCount(0);

  await student.goto("/dashboard");
  await expect(student.getByText(courseTitle)).toHaveCount(0);
  await student.goto(`/learn/${courseId}`);
  await expect(student.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
