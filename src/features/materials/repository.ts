import { db } from "@/lib/db";

export const materialRepo = {
  listByLesson: (lessonId: string) =>
    db.learningMaterial.findMany({ where: { lessonId }, orderBy: { createdAt: "asc" } }),
  count: (lessonId: string) => db.learningMaterial.count({ where: { lessonId } }),
  create: (data: { lessonId: string; fileName: string; fileKey: string; mimeType: string; sizeBytes: number }) =>
    db.learningMaterial.create({ data }),
  findWithCourse: (orgId: string, id: string) =>
    db.learningMaterial.findFirst({
      where: { id, lesson: { module: { course: { organizationId: orgId } } } },
      include: { lesson: { select: { module: { select: { course: { select: { instructorId: true, organizationId: true } } } } } } },
    }),
  delete: (id: string) => db.learningMaterial.delete({ where: { id } }),
  keysForLesson: async (lessonId: string) =>
    (await db.learningMaterial.findMany({ where: { lessonId }, select: { fileKey: true } })).map((m) => m.fileKey),
  keysForModule: async (moduleId: string) =>
    (await db.learningMaterial.findMany({ where: { lesson: { moduleId } }, select: { fileKey: true } })).map((m) => m.fileKey),
  keysForCourse: async (courseId: string) =>
    (await db.learningMaterial.findMany({ where: { lesson: { module: { courseId } } }, select: { fileKey: true } })).map((m) => m.fileKey),
};
