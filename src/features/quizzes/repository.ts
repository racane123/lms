import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { ConflictError } from "@/lib/errors";

const courseOwner = { select: { id: true, title: true, instructorId: true, organizationId: true } } as const;

type QuestionData = { prompt: string; points: number; options: { text: string; isCorrect: boolean }[] };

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

  create: (data: { courseId: string; title: string; description?: string; passingScore: number; maxAttempts?: number; categoryId?: string }) =>
    db.quiz.create({ data }),
  update: (id: string, data: { title: string; description: string | null; passingScore: number; maxAttempts: number | null; categoryId: string | null }) =>
    db.quiz.update({ where: { id }, data }),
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

  submittedAttempts: (quizId: string, userId: string) =>
    db.quizAttempt.findMany({
      where: { quizId, userId, submittedAt: { not: null } },
      orderBy: { submittedAt: "desc" },
      select: { id: true, score: true, passed: true, submittedAt: true },
    }),

    /** Count-and-insert in one SERIALIZABLE transaction so parallel submits can't exceed the limit. */
    createAttempt: (
      quizId: string, userId: string, maxAttempts: number | null,
      r: { score: number; passed: boolean; answers: { questionId: string; selectedOptionId: string | null; isCorrect: boolean }[] },
    ) =>
      db.$transaction(
        async (tx) => {
          if (maxAttempts !== null) {
            const used = await tx.quizAttempt.count({ where: { quizId, userId, submittedAt: { not: null } } });
            if (used >= maxAttempts) throw new ConflictError("You've used all of your attempts for this quiz.");
          }
          return tx.quizAttempt.create({
            data: { quizId, userId, score: r.score, passed: r.passed, submittedAt: new Date(), answers: { create: r.answers } },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      ),

  attemptDetail: (id: string) =>
    db.quizAttempt.findUnique({
      where: { id },
      include: {
        quiz: { select: { id: true, title: true, courseId: true, passingScore: true } },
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
