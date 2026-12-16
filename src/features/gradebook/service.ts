import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { courseRepo } from "@/features/courses/repository";
import { enrollmentRepo } from "@/features/enrollments/repository";
import { AppError, ConflictError, NotFoundError } from "@/lib/errors";
import { assertCan, type Ctx } from "@/lib/permissions";
import { db } from "@/lib/db";
import { computeGrade, type GradeResult } from "./compute";
import { categoryRepo } from "./repository";
import type { categorySchema } from "./schemas";

export type GradeItemMeta = {
  key: string; kind: "assignment" | "quiz"; id: string; title: string;
  max: number; categoryId: string | null; dueAt: Date | null;
};
export type GradeCell = { earned: number | null; status: "graded" | "submitted" | "missing" | "pending"; missing: boolean };
export type GradeRow = {
  student: { id: string; name: string; studentId: string | null; email: string };
  cells: GradeCell[];
  grade: GradeResult;
};

// -------------------------------------------------------------- categories
async function loadCourse(ctx: Ctx, courseId: string) {
  const course = await courseRepo.findById(ctx.organizationId, courseId);
  if (!course) throw new NotFoundError("Course not found.");
  assertCan(ctx, "course:update", { ownerId: course.instructorId, organizationId: course.organizationId });
  return course;
}

export async function listCategories(ctx: Ctx, courseId: string) {
  await loadCourse(ctx, courseId);
  return categoryRepo.list(courseId);
}

/** Used when saving assignments/quizzes: the category must belong to the same course. */
export async function assertCategoryInCourse(courseId: string, categoryId?: string) {
  if (categoryId && !(await categoryRepo.inCourse(courseId, categoryId))) {
    throw new AppError("That grade category doesn't belong to this course.");
  }
}

function conflict(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    throw new ConflictError("This course already has a category with that name.");
  }
  throw e;
}

export async function createCategory(ctx: Ctx, courseId: string, input: z.infer<typeof categorySchema>) {
  await loadCourse(ctx, courseId);
  try {
    await categoryRepo.create(courseId, input.name, input.weight);
  } catch (e) {
    conflict(e);
  }
}

async function loadCategory(ctx: Ctx, id: string) {
  const cat = await categoryRepo.find(ctx.organizationId, id);
  if (!cat) throw new NotFoundError("Category not found.");
  assertCan(ctx, "course:update", { ownerId: cat.course.instructorId, organizationId: cat.course.organizationId });
  return cat;
}

export async function updateCategory(ctx: Ctx, id: string, input: z.infer<typeof categorySchema>) {
  await loadCategory(ctx, id);
  try {
    await categoryRepo.update(id, input);
  } catch (e) {
    conflict(e);
  }
}

export async function deleteCategory(ctx: Ctx, id: string) {
  await loadCategory(ctx, id); // items in it become uncategorized (not counted)
  await categoryRepo.delete(id);
}

// ---------------------------------------------------------------- gradebook
/** Shared by the teacher gradebook, the Excel export, and each student's own grades. */
async function loadGradeData(courseId: string, onlyUserId?: string) {
  const [categories, assignments, quizzes] = await Promise.all([
    categoryRepo.list(courseId),
    db.assignment.findMany({
      where: { courseId, isPublished: true }, orderBy: { createdAt: "asc" },
      select: { id: true, title: true, maxPoints: true, dueAt: true, categoryId: true },
    }),
    db.quiz.findMany({
      where: { courseId, isPublished: true }, orderBy: { createdAt: "asc" },
      select: { id: true, title: true, categoryId: true },
    }),
  ]);

  const students = onlyUserId
    ? await db.user.findMany({ where: { id: onlyUserId }, select: { id: true, name: true, studentId: true, email: true } })
    : (await db.enrollment.findMany({
        where: { courseId, status: { not: "DROPPED" } }, take: 500, orderBy: { user: { name: "asc" } },
        select: { user: { select: { id: true, name: true, studentId: true, email: true } } },
      })).map((e) => e.user);
  const ids = students.map((s) => s.id);

  const [subs, attempts] = await Promise.all([
    assignments.length
      ? db.submission.findMany({
          where: { assignmentId: { in: assignments.map((a) => a.id) }, userId: { in: ids } },
          select: { assignmentId: true, userId: true, score: true },
        })
      : Promise.resolve([]),
    quizzes.length
      ? db.quizAttempt.findMany({
          where: { quizId: { in: quizzes.map((q) => q.id) }, userId: { in: ids }, submittedAt: { not: null } },
          select: { quizId: true, userId: true, score: true },
        })
      : Promise.resolve([]),
  ]);

  const items: GradeItemMeta[] = [
    ...assignments.map((a) => ({ key: `a:${a.id}`, kind: "assignment" as const, id: a.id, title: a.title, max: a.maxPoints, categoryId: a.categoryId, dueAt: a.dueAt })),
    // Quizzes count as 100 points each, using the best attempt.
    ...quizzes.map((q) => ({ key: `q:${q.id}`, kind: "quiz" as const, id: q.id, title: q.title, max: 100, categoryId: q.categoryId, dueAt: null })),
  ];

  const subMap = new Map(subs.map((s) => [`${s.assignmentId}:${s.userId}`, s]));
  const best = new Map<string, number>();
  for (const a of attempts) {
    const k = `${a.quizId}:${a.userId}`;
    best.set(k, Math.max(best.get(k) ?? 0, a.score ?? 0));
  }

  const now = new Date();
  const rows: GradeRow[] = students.map((student) => {
    const cells: GradeCell[] = items.map((it) => {
      if (it.kind === "quiz") {
        const b = best.get(`${it.id}:${student.id}`);
        return { earned: b ?? null, status: b !== undefined ? "graded" : "pending", missing: false };
      }
      const s = subMap.get(`${it.id}:${student.id}`);
      const earned = s?.score ?? null;
      const missing = !s && it.dueAt !== null && it.dueAt < now;
      return { earned, missing, status: earned !== null ? "graded" : s ? "submitted" : missing ? "missing" : "pending" };
    });
    const grade = computeGrade(
      categories,
      items.map((it, i) => ({ categoryId: it.categoryId, earned: cells[i].earned, max: it.max, missing: cells[i].missing })),
    );
    return { student, cells, grade };
  });

  return { categories, items, rows };
}

export async function getGradebook(ctx: Ctx, courseId: string) {
  const course = await loadCourse(ctx, courseId);
  const data = await loadGradeData(courseId);
  return {
    course: { id: course.id, title: course.title, slug: course.slug },
    ...data,
    weightTotal: data.categories.reduce((s, c) => s + c.weight, 0),
  };
}

/** A student's own grades across their courses (assignments only; quizzes are listed on Progress already). */
export async function getMyGrades(ctx: Ctx) {
  assertCan(ctx, "course:enroll"); // student-only capability
  const enrollments = await enrollmentRepo.listByUser(ctx.userId);
  return Promise.all(enrollments.map(async (e) => {
    const data = await loadGradeData(e.courseId, ctx.userId);
    const row = data.rows[0];
    return {
      courseId: e.courseId,
      percent: row?.grade.percent ?? null,
      items: data.items
        .map((it, i) => ({ ...it, cell: row?.cells[i] }))
        .filter((it) => it.kind === "assignment" && it.cell),
    };
  }));
}
