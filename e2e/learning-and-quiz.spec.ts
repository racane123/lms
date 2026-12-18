import { expect, test } from "@playwright/test";
import { registerStudent } from "./helpers";

test("student completes a course, passes the quiz, and attempts stay private", async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await registerStudent(page);

  await page.goto("/courses/intro-to-python");
  await page.getByRole("button", { name: "Enroll for free" }).click();
  await expect(page).toHaveURL(/\/lessons\//);

  // Work through the four seeded lessons.
  for (let i = 0; i < 4; i++) {
    const before = page.url();
    await page.getByRole("button", { name: /^Mark complete/ }).click();
    if (i < 3) await page.waitForURL((u) => u.toString() !== before);
    else await expect(page.getByRole("button", { name: /Completed/ })).toBeVisible();
  }
  await expect(page.getByText("4 of 4 lessons completed (100%)")).toBeVisible();

  // Take the quiz with the right answers.
  await page.getByRole("link", { name: /Python basics check/ }).click();
  await page.getByRole("button", { name: "Start quiz" }).click();
  await page.getByRole("group", { name: /conditional statement/ }).getByLabel("if", { exact: true }).check();
  await page.getByRole("group", { name: /3\.14/ }).getByLabel("float", { exact: true }).check();
  await page.getByRole("group", { name: /repeats while/ }).getByLabel("while", { exact: true }).check();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Submit quiz" }).click();
  await expect(page).toHaveURL(/\/attempts\//);
  await expect(page.getByText("100%")).toBeVisible();
  await expect(page.getByText("Passed", { exact: true })).toBeVisible();
  const attemptUrl = page.url();

  // Progress, notifications, and the student pages reflect it.
  await page.goto("/progress");
  await expect(page.getByText("Best 100%")).toBeVisible();
  await page.goto("/notifications");
  await expect(page.getByText("Quiz result: 100%")).toBeVisible();
  await expect(page.getByText("You're enrolled in Introduction to Python")).toBeVisible();

  // Another student can't read this attempt.
  const other = await (await browser.newContext({ storageState: "e2e/.auth/student.json" })).newPage();
  await other.goto(attemptUrl);
  await expect(other.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
