import { db } from "@/lib/db";

export const categoryRepo = {
  list: (courseId: string) =>
    db.gradeCategory.findMany({ where: { courseId }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] }),

  async create(courseId: string, name: string, weight: number) {
    const agg = await db.gradeCategory.aggregate({ where: { courseId }, _max: { position: true } });
    return db.gradeCategory.create({ data: { courseId, name, weight, position: (agg._max.position ?? -1) + 1 } });
  },

  find: (orgId: string, id: string) =>
    db.gradeCategory.findFirst({
      where: { id, course: { organizationId: orgId } },
      include: { course: { select: { id: true, instructorId: true, organizationId: true } } },
    }),
  update: (id: string, data: { name: string; weight: number }) => db.gradeCategory.update({ where: { id }, data }),
  delete: (id: string) => db.gradeCategory.delete({ where: { id } }),
  inCourse: async (courseId: string, id: string) => (await db.gradeCategory.count({ where: { id, courseId } })) > 0,
};
