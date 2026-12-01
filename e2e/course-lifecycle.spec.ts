import { expect, test } from "@playwright/test";

test.describe("courses", () => {
  test("instructor builds and publishes a course; a student enrolls once", async ({ browser }) => {
    const title = `E2E Course ${Date.now()}`;

    const instr = await (await browser.newContext({ storageState: "e2e/.auth/instructor.json" })).newPage();
    await instr.goto("/instructor/courses/new");
    await instr.getByLabel("Title").fill(title);
    await instr.getByLabel("Description").fill("Created by the end-to-end suite.");
    await instr.getByRole("button", { name: "Create course" }).click();
    await expect(instr).toHaveURL(/\/instructor\/courses\/[^/]+$/);
    const editorUrl = instr.url();

    // An empty course can't be published.
    await instr.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(instr.getByText("Add at least one lesson before publishing this course.")).toBeVisible();

    await instr.getByLabel("New module title").fill("Module one");
    await instr.getByRole("button", { name: "Add module" }).click();
    await instr.getByLabel("New lesson title").fill("Lesson one");
    await instr.getByRole("button", { name: "Add lesson" }).click();
    await expect(instr.getByRole("link", { name: "Lesson one" })).toBeVisible();

    await instr.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(instr.getByRole("button", { name: "Unpublish" })).toBeVisible();

    // Student finds it in the catalog and enrolls.
    const stu = await (await browser.newContext({ storageState: "e2e/.auth/student.json" })).newPage();
    await stu.goto(`/courses?q=${encodeURIComponent(title)}`);
    await stu.getByRole("link", { name: new RegExp(title) }).click();
    await stu.getByRole("button", { name: "Enroll for free" }).click();
    await expect(stu).toHaveURL(/\/learn\//);
    await expect(stu.getByRole("heading", { name: "Lesson one" })).toBeVisible();

    // Enrolling twice isn't offered.
    await stu.goto(`/courses?q=${encodeURIComponent(title)}`);
    await stu.getByRole("link", { name: new RegExp(title) }).click();
    await expect(stu.getByText("You're enrolled in this course.")).toBeVisible();
    await expect(stu.getByRole("button", { name: "Enroll for free" })).toHaveCount(0);

    // The instructor sees the student.
    await instr.goto(`${editorUrl}/students`);
    await expect(instr.getByText("Sam Student")).toBeVisible();

    // A course with enrollments can't be deleted.
    await instr.goto(editorUrl);
    instr.once("dialog", (d) => d.accept());
    await instr.getByRole("button", { name: "Delete course" }).click();
    await expect(instr.getByText(/has enrollments/i)).toBeVisible();
  });

  test("instructor can delete a course that has no enrollments", async ({ browser }) => {
    const title = `E2E Throwaway ${Date.now()}`;
    const page = await (await browser.newContext({ storageState: "e2e/.auth/instructor.json" })).newPage();
    await page.goto("/instructor/courses/new");
    await page.getByLabel("Title").fill(title);
    await page.getByRole("button", { name: "Create course" }).click();
    await expect(page).toHaveURL(/\/instructor\/courses\/[^/]+$/);

    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Delete course" }).click();
    await expect(page).toHaveURL(/\/instructor\/courses$/);
    await expect(page.getByRole("link", { name: title })).toHaveCount(0);
  });
});
