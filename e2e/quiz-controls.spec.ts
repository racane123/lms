import { expect, test, type Browser, type Page } from "@playwright/test";

type Opts = { opensAt?: string; closesAt?: string; timeLimit?: string; reveal?: string };

/** Instructor builds a published course with one published 1-question quiz, then the seeded student enrolls. */
async function setup(browser: Browser, opts: Opts) {
  const stamp = Date.now();
  const courseTitle = `E2E Quiz Controls ${stamp}`;
  const instr = await (await browser.newContext({ storageState: "e2e/.auth/instructor.json" })).newPage();

  await instr.goto("/instructor/courses/new");
  await instr.getByLabel("Title").fill(courseTitle);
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

  await instr.goto(`/instructor/courses/${courseId}/quizzes`);
  await instr.getByLabel("Title").fill("Controls quiz");
  if (opts.timeLimit) await instr.getByLabel(/Time limit in minutes/).fill(opts.timeLimit);
  if (opts.opensAt) await instr.getByLabel(/Opens/).fill(opts.opensAt);
  if (opts.closesAt) await instr.getByLabel(/Closes/).fill(opts.closesAt);
  if (opts.reveal) await instr.getByLabel("Show correct answers").selectOption(opts.reveal);
  await instr.getByRole("button", { name: "Create quiz" }).click();
  await expect(instr).toHaveURL(/\/quizzes\/[^/]+$/);
  const quizId = instr.url().split("/").pop()!;

  await instr.getByLabel("Question", { exact: true }).fill("What is 2 + 2?");
  await instr.getByLabel("Option 1 text").fill("3");
  await instr.getByLabel("Option 2 text").fill("4");
  await instr.getByLabel("Option 2 is the correct answer").check();
  await instr.getByRole("button", { name: "Add question" }).click();
  await expect(instr.getByText("Question added.")).toBeVisible();
  await instr.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(instr.getByRole("button", { name: "Unpublish" })).toBeVisible();

  const stu = await (await browser.newContext({ storageState: "e2e/.auth/student.json" })).newPage();
  await stu.goto(`/courses?q=${encodeURIComponent(courseTitle)}`);
  await stu.getByRole("link", { name: new RegExp(courseTitle) }).click();
  await stu.getByRole("button", { name: "Enroll for free" }).click();
  await expect(stu).toHaveURL(/\/learn\//);
  return { courseId, quizId, stu };
}

async function answerAndSubmit(page: Page) {
  await page.getByLabel("4", { exact: true }).check();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Submit quiz" }).click();
}

test("a quiz outside its window can't be started", async ({ browser }) => {
  const closed = await setup(browser, { opensAt: "2019-01-01T09:00", closesAt: "2020-01-01T09:00" });
  await closed.stu.goto(`/learn/${closed.courseId}/quizzes/${closed.quizId}`);
  await expect(closed.stu.getByText("This quiz is closed.")).toBeVisible();
  await expect(closed.stu.getByRole("button", { name: "Start quiz" })).toHaveCount(0);

  const upcoming = await setup(browser, { opensAt: "2099-01-01T09:00" });
  await upcoming.stu.goto(`/learn/${upcoming.courseId}/quizzes/${upcoming.quizId}`);
  await expect(upcoming.stu.getByText(/This quiz opens/)).toBeVisible();
  await expect(upcoming.stu.getByRole("button", { name: "Start quiz" })).toHaveCount(0);
});

test("with reveal set to 'never', the student sees the score but not the answers", async ({ browser }) => {
  const { courseId, quizId, stu } = await setup(browser, { reveal: "NEVER" });
  await stu.goto(`/learn/${courseId}/quizzes/${quizId}`);
  await stu.getByRole("button", { name: "Start quiz" }).click();
  await answerAndSubmit(stu);
  await expect(stu).toHaveURL(/\/attempts\//);
  await expect(stu.getByText("100%")).toBeVisible();
  await expect(stu.getByText("Correct answers aren't shown for this quiz.")).toBeVisible();
  await expect(stu.getByText(/Your answer/)).toHaveCount(0);
  await expect(stu.getByText("Correct answer:")).toHaveCount(0);
});

test("a timed quiz shows a countdown, resumes on reload, and times out on the server", async ({ browser }) => {
  test.setTimeout(180_000);
  const { courseId, quizId, stu } = await setup(browser, { timeLimit: "1" });

  await stu.goto(`/learn/${courseId}/quizzes/${quizId}`);
  stu.once("dialog", (d) => d.accept()); // "You'll have 1 minutes... Start now?"
  await stu.getByRole("button", { name: "Start quiz" }).click();
  await expect(stu.getByRole("timer")).toBeVisible();

  // Reloading resumes the same attempt; it doesn't hand out a fresh clock or a second attempt.
  await stu.reload();
  await expect(stu.getByRole("timer")).toBeVisible();
  await expect(stu.getByRole("button", { name: "Start quiz" })).toHaveCount(0);

  // Leave without submitting: no browser is around to auto-submit, so the server has to enforce the limit.
  await stu.goto("about:blank");
  await stu.waitForTimeout(95_000); // 60s limit + 30s grace + margin
  await stu.goto(`/learn/${courseId}/quizzes/${quizId}`);
  await expect(stu.getByText("Timed out")).toBeVisible();
  await expect(stu.getByRole("timer")).toHaveCount(0);
});
