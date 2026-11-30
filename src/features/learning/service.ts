import type { Enrollment } from "@prisma/client";
import { courseRepo } from "@/features/courses/repository";
import { enrollmentRepo } from "@/features/enrollments/repository";
import { logActivity } from "@/lib/activity";
import { AppError, NotFoundError } from "@/lib/errors";
import { assertCan, can, type Ctx } from "@/lib/permissions";
import { learningRepo } from "./repository";

/**
 * Single gate for everything inside /learn:
 *  - staff who can edit the course get read-only "preview" mode
 *  - students need a live enrollment, and the course must not be a draft
 *  - everyone else gets NotFound (existence is not leaked)
 */
export async function getLearningAccess(ctx: Ctx, courseId: string) {
  const course = await courseRepo.findById(ctx.organizationId, courseId);
  if (!course) throw new NotFoundError("Course not found.");

  const isPreview = can(ctx, "course:update", { ownerId: course.instructorId, organizationId: course.organizationId });

  let enrollment: Enrollment | null = null;
  if (!isPreview) {
    assertCan(ctx, "lesson:complete"); // students only
    enrollment = await enrollmentRepo.find(ctx.userId, courseId);
    if (!enrollment || enrollment.status === "DROPPED" || course.status === "DRAFT") {
      throw new NotFoundError("Course not found.");
    }
  }

  const outline = await learningRepo.outline(courseId, {
    userId: isPreview ? null : ctx.userId,
    includeDraftQuizzes: isPreview,
  });
  if (!outline) throw new NotFoundError("Course not found.");

  const lessons = outline.modules.flatMap((m) => m.lessons);
  const completedIds = new Set<string>(enrollment ? await learningRepo.completedIds(enrollment.id) : []);
  const completed = lessons.filter((l) => completedIds.has(l.id)).length;

  return {
    mode: isPreview ? ("preview" as const) : ("student" as const),
    outline,
    enrollment,
    lessons,
    completedIds,
    progress: {
      total: lessons.length,
      completed,
      percent: lessons.length ? Math.round((completed / lessons.length) * 100) : 0,
    },
  };
}
export type LearningAccess = Awaited<ReturnType<typeof getLearningAccess>>;

/** Resume: last position if valid, else first incomplete lesson, else the first lesson. */
export async function resolveStartLesson(ctx: Ctx, courseId: string) {
  const a = await getLearningAccess(ctx, courseId);
  if (a.lessons.length === 0) return { lessonId: null, title: a.outline.title };
  const last = a.enrollment?.lastLessonId;
  const target =
    (last && a.lessons.find((l) => l.id === last)) ||
    a.lessons.find((l) => !a.completedIds.has(l.id)) ||
    a.lessons[0];
  return { lessonId: target.id, title: a.outline.title };
}

export async function getLessonView(ctx: Ctx, courseId: string, lessonId: string) {
  const access = await getLearningAccess(ctx, courseId);
  const idx = access.lessons.findIndex((l) => l.id === lessonId);
  if (idx < 0) throw new NotFoundError("Lesson not found.");
  const lesson = await learningRepo.lesson(courseId, lessonId);
  if (!lesson) throw new NotFoundError("Lesson not found.");
  return {
    ...access,
    lesson,
    prevId: access.lessons[idx - 1]?.id ?? null,
    nextId: access.lessons[idx + 1]?.id ?? null,
    isCompleted: access.completedIds.has(lessonId),
  };
}

export async function setLessonCompletion(ctx: Ctx, courseId: string, lessonId: string, completed: boolean) {
  const access = await getLearningAccess(ctx, courseId);
  if (access.mode !== "student" || !access.enrollment) {
    throw new AppError("Progress isn't tracked in preview mode.");
  }
  const idx = access.lessons.findIndex((l) => l.id === lessonId);
  if (idx < 0) throw new NotFoundError("Lesson not found.");

  const { enrollment } = access;
  const nextLessonId = access.lessons[idx + 1]?.id ?? null;

  if (completed) {
    await learningRepo.markComplete(ctx.userId, lessonId, enrollment.id); // idempotent upsert
    await learningRepo.setLastLesson(enrollment.id, nextLessonId ?? lessonId);
    const doneCount = new Set(access.completedIds).add(lessonId).size;
    if (doneCount >= access.lessons.length && enrollment.status !== "COMPLETED") {
      await learningRepo.setStatus(enrollment.id, "COMPLETED", new Date());
      await logActivity(ctx, "course.completed", "Enrollment", enrollment.id, { courseId });
    }
  } else {
    await learningRepo.unmark(ctx.userId, lessonId);
    if (enrollment.status === "COMPLETED") await learningRepo.setStatus(enrollment.id, "ACTIVE", null);
  }
  return { nextLessonId };
}

export async function recordPosition(ctx: Ctx, courseId: string, lessonId: string) {
  const access = await getLearningAccess(ctx, courseId);
  if (access.mode !== "student" || !access.enrollment) return;
  if (!access.lessons.some((l) => l.id === lessonId)) return;
  if (access.enrollment.lastLessonId !== lessonId) await learningRepo.setLastLesson(access.enrollment.id, lessonId);
}
