import type { EnrollmentStatus } from "@prisma/client";
import { db } from "@/lib/db";

export const learningRepo = {
  outline: (courseId: string, opts: { userId: string | null; includeDraftQuizzes: boolean }) =>
    db.course.findUnique({
      where: { id: courseId },
      select: {
        id: true, title: true, slug: true, status: true,
        modules: {
          orderBy: { position: "asc" },
          select: {
            id: true, title: true,
            lessons: { orderBy: { position: "asc" }, select: { id: true, title: true, type: true } },
          },
        },
        assignments: {
          where: opts.includeDraftQuizzes ? {} : { isPublished: true },
          orderBy: { createdAt: "asc" },
          select: {
            id: true, title: true, isPublished: true,
            submissions: { where: { userId: opts.userId ?? "" }, select: { score: true, gradedAt: true } },
          },
        },
        quizzes: {
          where: opts.includeDraftQuizzes ? {} : { isPublished: true },
          orderBy: { createdAt: "asc" },
          select: {
            id: true, title: true, isPublished: true,
            // "" matches no user, so preview mode never loads anyone's attempts.
            attempts: { where: { userId: opts.userId ?? "", submittedAt: { not: null } }, select: { passed: true } },
          },
        },
      },
    }),

  lesson: (courseId: string, lessonId: string) =>
    db.lesson.findFirst({
      where: { id: lessonId, module: { courseId } },
      select: {
        id: true, title: true, type: true, content: true, videoUrl: true, moduleId: true,
        materials: { orderBy: { createdAt: "asc" }, select: { id: true, fileName: true, fileKey: true, sizeBytes: true } },
      },
    }),

  completedIds: async (enrollmentId: string) =>
    (await db.lessonProgress.findMany({ where: { enrollmentId }, select: { lessonId: true } })).map((r) => r.lessonId),

  markComplete: (userId: string, lessonId: string, enrollmentId: string) =>
    db.lessonProgress.upsert({
      where: { userId_lessonId: { userId, lessonId } },
      update: {},
      create: { userId, lessonId, enrollmentId },
    }),

  unmark: (userId: string, lessonId: string) => db.lessonProgress.deleteMany({ where: { userId, lessonId } }),

  setLastLesson: (enrollmentId: string, lessonId: string) =>
    db.enrollment.update({ where: { id: enrollmentId }, data: { lastLessonId: lessonId } }),

  setStatus: (enrollmentId: string, status: EnrollmentStatus, completedAt: Date | null) =>
    db.enrollment.update({ where: { id: enrollmentId }, data: { status, completedAt } }),
};
