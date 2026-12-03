import { db } from "@/lib/db";

export const enrollmentRepo = {
  find: (userId: string, courseId: string) =>
    db.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } }),

  create: (userId: string, courseId: string) => db.enrollment.create({ data: { userId, courseId } }),
  findWithCourse: (orgId: string, id: string) =>
    db.enrollment.findFirst({
      where: { id, course: { organizationId: orgId } },
      include: { course: { select: { id: true, title: true, instructorId: true, organizationId: true, status: true } } },
    }),
  createWithSource: (userId: string, courseId: string, source: "SELF" | "MANUAL") =>
    db.enrollment.create({ data: { userId, courseId, source } }),
  reactivate: (id: string, source: "SELF" | "MANUAL") =>
    db.enrollment.update({ where: { id }, data: { status: "ACTIVE", source } }),
  drop: (id: string) => db.enrollment.update({ where: { id }, data: { status: "DROPPED" } }),

  listByUser: (userId: string) =>
    db.enrollment.findMany({
      where: { userId, status: { not: "DROPPED" } },
      orderBy: { enrolledAt: "desc" },
      include: {
        course: {
          select: {
            id: true, slug: true, title: true, level: true,
            instructor: { select: { name: true } },
            category: { select: { name: true } },
          },
        },
      },
    }),

  listAll: (orgId: string, take = 200) =>
    db.enrollment.findMany({
      where: { course: { organizationId: orgId } },
      orderBy: { enrolledAt: "desc" },
      take,
      include: {
        user: { select: { name: true, email: true } },
        course: { select: { id: true, title: true, slug: true } },
      },
    }),

  listByCourse: (courseId: string) =>
    db.enrollment.findMany({
      where: { courseId, status: { not: "DROPPED" } },
      orderBy: { enrolledAt: "desc" },
      include: { user: { select: { id: true, name: true, email: true, studentId: true } } },
    }),
};
