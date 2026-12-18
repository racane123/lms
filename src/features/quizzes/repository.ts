import { Prisma, type RevealPolicy } from "@prisma/client";
import { db } from "@/lib/db";
import { ConflictError } from "@/lib/errors";

const courseOwner = { select: { id: true, title: true, instructorId: true, organizationId: true } } as const;

type QuestionData = { prompt: string; points: number; options: { text: string; isCorrect: boolean }[] };

export type QuizSettings = {
  title: string; description: string | null; passingScore: number; maxAttempts: number | null;
  categoryId: string | null; timeLimitMinutes: number | null;
  shuffleQuestions: boolean; shuffleOptions: boolean;
  opensAt: Date | null; closesAt: Date | null; revealAnswers: RevealPolicy;
};

export const quizRepo = {
  find: (orgId: string, id: string) =>
    db.quiz.findFirst({ where: { id, course: { organizationId: orgId } }, include: { course: courseOwner } }),

  findForEdit: (orgId: string, id: string) =>
    db.quiz.findFirst({
      where: { id, course: { organizationId: orgId } },
      include: {
        course: courseOwner,
        _count: { select: { attempts: true } },
        questions: { orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } },
      },
    }),

  listByCourse: (courseId: string) =>
    db.quiz.findMany({
      where: { courseId },
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { questions: true, attempts: true } } },
    }),

  create: (courseId: string, s: QuizSettings) => db.quiz.create({ data: { courseId, ...s } }),
  update: (id: string, s: QuizSettings) => db.quiz.update({ where: { id }, data: s }),
  setPublished: (id: string, isPublished: boolean) => db.quiz.update({ where: { id }, data: { isPublished } }),
  delete: (id: string) => db.quiz.delete({ where: { id } }),

  countAttempts: (quizId: string) => db.quizAttempt.count({ where: { quizId } }),
  countQuestions: (quizId: string) => db.question.count({ where: { quizId } }),

  async addQuestion(quizId: string, q: QuestionData) {
    const agg = await db.question.aggregate({ where: { quizId }, _max: { position: true } });
    return db.question.create({
      data: {
        quizId, prompt: q.prompt, points: q.points, position: (agg._max.position ?? -1) + 1,
        options: { create: q.options.map((o, i) => ({ text: o.text, isCorrect: o.isCorrect, position: i })) },
      },
    });
  },

  updateQuestion: (id: string, q: QuestionData) =>
    db.$transaction([
      db.question.update({ where: { id }, data: { prompt: q.prompt, points: q.points } }),
      db.questionOption.deleteMany({ where: { questionId: id } }),
      db.questionOption.createMany({
        data: q.options.map((o, i) => ({ questionId: id, text: o.text, isCorrect: o.isCorrect, position: i })),
      }),
    ]),

  questionWithQuiz: (orgId: string, id: string) =>
    db.question.findFirst({
      where: { id, quiz: { course: { organizationId: orgId } } },
      include: { quiz: { include: { course: courseOwner } } },
    }),
  deleteQuestion: (id: string) => db.question.delete({ where: { id } }),

  /** Students: NO isCorrect here, so answers never reach the browser before submission. */
  forTaking: (quizId: string) =>
    db.question.findMany({
      where: { quizId },
      orderBy: { position: "asc" },
      select: { id: true, prompt: true, points: true, options: { orderBy: { position: "asc" }, select: { id: true, text: true } } },
    }),

  forGrading: (quizId: string) =>
    db.question.findMany({
      where: { quizId },
      select: { id: true, points: true, options: { select: { id: true, isCorrect: true } } },
    }),

  // ------------------------------------------------------------ attempts
  findAttempt: (id: string) => db.quizAttempt.findUnique({ where: { id } }),
  inProgressAttempt: (quizId: string, userId: string) =>
    db.quizAttempt.findFirst({ where: { quizId, userId, submittedAt: null } }),

  submittedAttempts: (quizId: string, userId: string) =>
    db.quizAttempt.findMany({
      where: { quizId, userId, submittedAt: { not: null } },
      orderBy: { submittedAt: "desc" },
      select: { id: true, score: true, passed: true, timedOut: true, submittedAt: true },
    }),

  /**
   * Starts (or resumes) the student's attempt. SERIALIZABLE so two tabs can't create two attempts
   * or slip past the attempt limit.
   */
  startAttempt: (quizId: string, userId: string, maxAttempts: number | null, seed: number) =>
    db.$transaction(
      async (tx) => {
        const open = await tx.quizAttempt.findFirst({ where: { quizId, userId, submittedAt: null } });
        if (open) return open;
        if (maxAttempts !== null) {
          const used = await tx.quizAttempt.count({ where: { quizId, userId, submittedAt: { not: null } } });
          if (used >= maxAttempts) throw new ConflictError("You've used all of your attempts for this quiz.");
        }
        return tx.quizAttempt.create({ data: { quizId, userId, seed } });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    ),

  /** Closes an in-progress attempt exactly once; a double-click or a race fails cleanly. */
  finalizeAttempt: (
    attemptId: string,
    r: {
      score: number; passed: boolean; timedOut: boolean; submittedAt: Date;
      answers: { questionId: string; selectedOptionId: string | null; isCorrect: boolean }[];
    },
  ) =>
    db.$transaction(async (tx) => {
      const done = await tx.quizAttempt.updateMany({
        where: { id: attemptId, submittedAt: null },
        data: { score: r.score, passed: r.passed, timedOut: r.timedOut, submittedAt: r.submittedAt },
      });
      if (done.count === 0) throw new ConflictError("This attempt has already been submitted.");
      if (r.answers.length) await tx.quizAnswer.createMany({ data: r.answers.map((a) => ({ ...a, attemptId })) });
    }),

  attemptDetail: (id: string) =>
    db.quizAttempt.findUnique({
      where: { id },
      include: {
        quiz: { select: { id: true, title: true, courseId: true, passingScore: true, revealAnswers: true, closesAt: true } },
        answers: {
          include: {
            question: {
              select: { id: true, prompt: true, points: true, position: true, options: { orderBy: { position: "asc" }, select: { id: true, text: true, isCorrect: true } } },
            },
          },
        },
      },
    }),

  results: (quizId: string) =>
    db.quizAttempt.findMany({
      where: { quizId, submittedAt: { not: null } },
      orderBy: { submittedAt: "desc" },
      take: 500,
      include: { user: { select: { name: true, email: true } } },
    }),

  questionStats: (quizId: string) =>
    db.quizAnswer.groupBy({
      by: ["questionId", "isCorrect"],
      where: { attempt: { quizId, submittedAt: { not: null } } },
      _count: { _all: true },
    }),
};
