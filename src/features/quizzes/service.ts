import { randomInt } from "crypto";
import { Prisma } from "@prisma/client";
import { courseRepo } from "@/features/courses/repository";
import { assertCategoryInCourse } from "@/features/gradebook/service";
import { getLearningAccess } from "@/features/learning/service";
import { notifyUsers } from "@/features/notifications/service";
import { logActivity } from "@/lib/activity";
import { zonedLocalToUtc } from "@/lib/datetime";
import { AppError, ConflictError, NotFoundError } from "@/lib/errors";
import { assertCan, type Action, type Ctx } from "@/lib/permissions";
import { getOrganizationTimezone } from "@/lib/tenant";
import { gradeQuiz } from "./grading";
import { quizRepo, type QuizSettings } from "./repository";
import { attemptDeadline, canReveal, isExpired, quizAvailability } from "./rules";
import type { QuestionInput, QuizInput } from "./schemas";
import { arrangeQuestions } from "./shuffle";

const LOCKED = "This quiz already has attempts, so its questions can't be changed. Unpublish it and create a new quiz instead.";

function toSettings(input: QuizInput, tz: string): QuizSettings {
  return {
    title: input.title,
    description: input.description ?? null,
    passingScore: input.passingScore,
    maxAttempts: input.maxAttempts ?? null,
    categoryId: input.categoryId ?? null,
    timeLimitMinutes: input.timeLimitMinutes ?? null,
    shuffleQuestions: input.shuffleQuestions,
    shuffleOptions: input.shuffleOptions,
    opensAt: input.opensAt ? zonedLocalToUtc(input.opensAt, tz) : null,
    closesAt: input.closesAt ? zonedLocalToUtc(input.closesAt, tz) : null,
    revealAnswers: input.revealAnswers,
  };
}

// ---------------------------------------------------------------- instructor side
async function loadQuizForStaff(ctx: Ctx, quizId: string, action: Action) {
  const quiz = await quizRepo.find(ctx.organizationId, quizId);
  if (!quiz) throw new NotFoundError("Quiz not found.");
  assertCan(ctx, action, { ownerId: quiz.course.instructorId, organizationId: quiz.course.organizationId });
  return quiz;
}

export async function listCourseQuizzes(ctx: Ctx, courseId: string) {
  const course = await courseRepo.findById(ctx.organizationId, courseId);
  if (!course) throw new NotFoundError("Course not found.");
  assertCan(ctx, "quiz:manage", { ownerId: course.instructorId, organizationId: course.organizationId });
  return { course, quizzes: await quizRepo.listByCourse(courseId) };
}

export async function createQuiz(ctx: Ctx, courseId: string, input: QuizInput) {
  const course = await courseRepo.findById(ctx.organizationId, courseId);
  if (!course) throw new NotFoundError("Course not found.");
  assertCan(ctx, "quiz:manage", { ownerId: course.instructorId, organizationId: course.organizationId });
  await assertCategoryInCourse(courseId, input.categoryId);
  const tz = await getOrganizationTimezone(ctx.organizationId);
  const quiz = await quizRepo.create(courseId, toSettings(input, tz));
  await logActivity(ctx, "quiz.created", "Quiz", quiz.id, { title: quiz.title });
  return quiz;
}

export async function getQuizForEdit(ctx: Ctx, quizId: string) {
  const quiz = await quizRepo.findForEdit(ctx.organizationId, quizId);
  if (!quiz) throw new NotFoundError("Quiz not found.");
  assertCan(ctx, "quiz:manage", { ownerId: quiz.course.instructorId, organizationId: quiz.course.organizationId });
  return quiz;
}

export async function updateQuiz(ctx: Ctx, quizId: string, input: QuizInput) {
  const quiz = await loadQuizForStaff(ctx, quizId, "quiz:manage");
  await assertCategoryInCourse(quiz.courseId, input.categoryId);
  const tz = await getOrganizationTimezone(ctx.organizationId);
  await quizRepo.update(quizId, toSettings(input, tz));
}

export async function setQuizPublished(ctx: Ctx, quizId: string, published: boolean) {
  const quiz = await loadQuizForStaff(ctx, quizId, "quiz:manage");
  if (published && (await quizRepo.countQuestions(quizId)) === 0) {
    throw new AppError("Add at least one question before publishing this quiz.");
  }
  await quizRepo.setPublished(quizId, published);
  await logActivity(ctx, published ? "quiz.published" : "quiz.unpublished", "Quiz", quizId, { title: quiz.title });
}

export async function deleteQuiz(ctx: Ctx, quizId: string) {
  const quiz = await loadQuizForStaff(ctx, quizId, "quiz:manage");
  if ((await quizRepo.countAttempts(quizId)) > 0) {
    throw new ConflictError("This quiz has student attempts and can't be deleted. Unpublish it instead.");
  }
  await quizRepo.delete(quizId);
  await logActivity(ctx, "quiz.deleted", "Quiz", quizId, { title: quiz.title });
  return quiz.courseId;
}

export async function addQuestion(ctx: Ctx, quizId: string, input: QuestionInput) {
  await loadQuizForStaff(ctx, quizId, "quiz:manage");
  if ((await quizRepo.countAttempts(quizId)) > 0) throw new ConflictError(LOCKED);
  await quizRepo.addQuestion(quizId, input);
}

export async function updateQuestion(ctx: Ctx, questionId: string, input: QuestionInput) {
  const q = await quizRepo.questionWithQuiz(ctx.organizationId, questionId);
  if (!q) throw new NotFoundError("Question not found.");
  assertCan(ctx, "quiz:manage", { ownerId: q.quiz.course.instructorId, organizationId: q.quiz.course.organizationId });
  if ((await quizRepo.countAttempts(q.quizId)) > 0) throw new ConflictError(LOCKED);
  await quizRepo.updateQuestion(questionId, input);
}

export async function deleteQuestion(ctx: Ctx, questionId: string) {
  const q = await quizRepo.questionWithQuiz(ctx.organizationId, questionId);
  if (!q) throw new NotFoundError("Question not found.");
  assertCan(ctx, "quiz:manage", { ownerId: q.quiz.course.instructorId, organizationId: q.quiz.course.organizationId });
  if ((await quizRepo.countAttempts(q.quizId)) > 0) throw new ConflictError(LOCKED);
  await quizRepo.deleteQuestion(questionId);
}

export async function getQuizResults(ctx: Ctx, quizId: string) {
  const quiz = await getQuizForEdit(ctx, quizId);
  assertCan(ctx, "quiz:viewResults", { ownerId: quiz.course.instructorId, organizationId: quiz.course.organizationId });

  const [attempts, stats] = await Promise.all([quizRepo.results(quizId), quizRepo.questionStats(quizId)]);
  const scores = attempts.map((a) => a.score ?? 0);
  const questionStats = quiz.questions.map((q) => {
    const correct = stats.find((s) => s.questionId === q.id && s.isCorrect)?._count._all ?? 0;
    const wrong = stats.find((s) => s.questionId === q.id && !s.isCorrect)?._count._all ?? 0;
    const total = correct + wrong;
    return { id: q.id, prompt: q.prompt, total, percentCorrect: total ? Math.round((correct / total) * 100) : null };
  });

  return {
    quiz,
    attempts,
    summary: {
      attempts: attempts.length,
      avgScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
      passRate: attempts.length ? Math.round((attempts.filter((a) => a.passed).length / attempts.length) * 100) : 0,
    },
    questionStats,
  };
}

// ---------------------------------------------------------------- student side
type QuizRow = NonNullable<Awaited<ReturnType<typeof quizRepo.find>>>;

/** If an in-progress attempt is past its deadline (+grace), close it as timed out with score 0. */
async function expireIfNeeded(quiz: QuizRow, attempt: { id: string; startedAt: Date }, now: Date) {
  const deadline = attemptDeadline(attempt.startedAt, quiz.timeLimitMinutes, quiz.closesAt);
  if (!isExpired(deadline, now)) return { expired: false as const, deadline };
  await quizRepo
    .finalizeAttempt(attempt.id, { score: 0, passed: false, timedOut: true, submittedAt: deadline!, answers: [] })
    .catch(() => {}); // a concurrent request may have closed it already
  return { expired: true as const, deadline };
}

async function loadStudentQuiz(ctx: Ctx, courseId: string, quizId: string) {
  const quiz = await quizRepo.find(ctx.organizationId, quizId);
  if (!quiz || quiz.courseId !== courseId) throw new NotFoundError("Quiz not found.");
  return quiz;
}

export async function getQuizPage(ctx: Ctx, courseId: string, quizId: string) {
  const access = await getLearningAccess(ctx, courseId);
  const quiz = await loadStudentQuiz(ctx, courseId, quizId);
  const tz = await getOrganizationTimezone(ctx.organizationId);
  const now = new Date();
  const availability = quizAvailability(quiz.opensAt, quiz.closesAt, now);

  const base = {
    access, quiz, tz, availability,
    attempts: [] as Awaited<ReturnType<typeof quizRepo.submittedAttempts>>,
    questions: [] as Awaited<ReturnType<typeof quizRepo.forTaking>>,
    remaining: null as number | null,
    best: null as number | null,
    canStart: false,
    current: null as null | { id: string; deadlineMs: number | null; serverNowMs: number },
  };
  if (access.mode === "preview") return base;

  if (!quiz.isPublished) throw new NotFoundError("Quiz not found.");
  assertCan(ctx, "quiz:take");

  let current = await quizRepo.inProgressAttempt(quizId, ctx.userId);
  let deadline: Date | null = null;
  if (current) {
    const r = await expireIfNeeded(quiz, current, now);
    if (r.expired) current = null;
    else deadline = r.deadline;
  }

  const attempts = await quizRepo.submittedAttempts(quizId, ctx.userId);
  const remaining = quiz.maxAttempts === null ? null : Math.max(0, quiz.maxAttempts - attempts.length);
  const questions = current
    ? arrangeQuestions(await quizRepo.forTaking(quizId), current.seed, quiz.shuffleQuestions, quiz.shuffleOptions)
    : [];

  return {
    ...base, attempts, questions, remaining,
    best: attempts.length ? Math.max(...attempts.map((a) => a.score ?? 0)) : null,
    canStart: !current && availability === "open" && remaining !== 0,
    current: current ? { id: current.id, deadlineMs: deadline?.getTime() ?? null, serverNowMs: now.getTime() } : null,
  };
}

export async function startQuiz(ctx: Ctx, courseId: string, quizId: string) {
  const access = await getLearningAccess(ctx, courseId);
  if (access.mode !== "student") throw new AppError("Quizzes can't be taken in preview mode.");
  assertCan(ctx, "quiz:take");

  const quiz = await loadStudentQuiz(ctx, courseId, quizId);
  if (!quiz.isPublished) throw new NotFoundError("Quiz not found.");

  const now = new Date();
  const availability = quizAvailability(quiz.opensAt, quiz.closesAt, now);
  if (availability === "upcoming") throw new AppError("This quiz hasn't opened yet.");
  if (availability === "closed") throw new AppError("This quiz is closed.");

  const stale = await quizRepo.inProgressAttempt(quizId, ctx.userId);
  if (stale) await expireIfNeeded(quiz, stale, now); // frees the slot if it timed out; otherwise we resume it

  try {
    await quizRepo.startAttempt(quizId, ctx.userId, quiz.maxAttempts, randomInt(1, 2_147_483_647));
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") {
      throw new ConflictError("Please try again.");
    }
    throw e;
  }
  await logActivity(ctx, "quiz.started", "Quiz", quizId);
}

export async function submitQuiz(ctx: Ctx, courseId: string, quizId: string, attemptId: string, answers: Record<string, string>) {
  const access = await getLearningAccess(ctx, courseId);
  if (access.mode !== "student") throw new AppError("Quizzes can't be taken in preview mode.");
  assertCan(ctx, "quiz:take");

  const quiz = await loadStudentQuiz(ctx, courseId, quizId);
  if (!quiz.isPublished) throw new NotFoundError("Quiz not found.");

  const attempt = await quizRepo.findAttempt(attemptId);
  if (!attempt || attempt.userId !== ctx.userId || attempt.quizId !== quizId) throw new NotFoundError("Attempt not found.");
  if (attempt.submittedAt) throw new ConflictError("This attempt has already been submitted.");

  const now = new Date();
  const status = await expireIfNeeded(quiz, attempt, now);
  if (status.expired) {
    throw new AppError("Time ran out before this was submitted, so the attempt was closed with a score of 0.");
  }

  const questions = await quizRepo.forGrading(quizId);
  if (questions.length === 0) throw new AppError("This quiz has no questions yet.");

  const result = gradeQuiz(questions, answers, quiz.passingScore);
  await quizRepo.finalizeAttempt(attemptId, {
    score: result.score, passed: result.passed, timedOut: false, submittedAt: now, answers: result.answers,
  });
  await logActivity(ctx, "quiz.submitted", "QuizAttempt", attemptId, { quizId, score: result.score, passed: result.passed });
  await notifyUsers(ctx.organizationId, [ctx.userId], {
    type: "QUIZ_RESULT",
    title: `Quiz result: ${result.score}%`,
    body: `${quiz.title}: ${result.passed ? "Passed" : "Not passed"}`,
    link: `/learn/${courseId}/quizzes/${quizId}/attempts/${attemptId}`,
  });
  return attempt;
}

export async function getAttemptResult(ctx: Ctx, courseId: string, quizId: string, attemptId: string) {
  const access = await getLearningAccess(ctx, courseId);
  if (access.mode !== "student") throw new NotFoundError("Attempt not found.");

  const attempt = await quizRepo.attemptDetail(attemptId);
  if (
    !attempt || attempt.userId !== ctx.userId || attempt.quizId !== quizId ||
    attempt.quiz.courseId !== courseId || !attempt.submittedAt
  ) throw new NotFoundError("Attempt not found.");

  const now = new Date();
  const reveal = canReveal(attempt.quiz.revealAnswers, attempt.quiz.closesAt, now);
  const tz = await getOrganizationTimezone(ctx.organizationId);

  // When answers are hidden, correctness details are never put in the response.
  const rows = reveal ? [...attempt.answers].sort((a, b) => a.question.position - b.question.position) : null;
  return {
    access, tz, reveal, rows,
    policy: attempt.quiz.revealAnswers,
    closesAt: attempt.quiz.closesAt,
    attempt: {
      id: attempt.id, score: attempt.score, passed: attempt.passed, timedOut: attempt.timedOut,
      quizTitle: attempt.quiz.title, passingScore: attempt.quiz.passingScore,
    },
  };
}
