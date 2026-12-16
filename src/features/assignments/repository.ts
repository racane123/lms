import { db } from "@/lib/db";

const courseOwner = { select: { id: true, title: true, instructorId: true, organizationId: true, status: true } } as const;

type Data = {
  title: string; instructions: string | null; dueAt: Date | null;
  maxPoints: number; allowLate: boolean; categoryId: string | null;
};

export const assignmentRepo = {
  listByCourse: (courseId: string) =>
    db.assignment.findMany({
      where: { courseId }, orderBy: { createdAt: "desc" },
      include: { category: { select: { name: true } }, _count: { select: { submissions: true } } },
    }),

  findWithCourse: (orgId: string, id: string) =>
    db.assignment.findFirst({
      where: { id, course: { organizationId: orgId } },
      include: { course: courseOwner, category: { select: { name: true } }, _count: { select: { submissions: true } } },
    }),

  create: (courseId: string, d: Data) => db.assignment.create({ data: { courseId, ...d } }),
  update: (id: string, d: Data) => db.assignment.update({ where: { id }, data: d }),
  setPublished: (id: string, isPublished: boolean) => db.assignment.update({ where: { id }, data: { isPublished } }),
  delete: (id: string) => db.assignment.delete({ where: { id } }),

  async roster(courseId: string, assignmentId: string) {
    const [enrollments, subs] = await Promise.all([
      db.enrollment.findMany({
        where: { courseId, status: { not: "DROPPED" } }, take: 500, orderBy: { user: { name: "asc" } },
        select: { user: { select: { id: true, name: true, studentId: true, email: true } } },
      }),
      db.submission.findMany({ where: { assignmentId } }),
    ]);
    const byUser = new Map(subs.map((s) => [s.userId, s]));
    return enrollments.map((e) => ({ user: e.user, submission: byUser.get(e.user.id) ?? null }));
  },

  findSubmission: (assignmentId: string, userId: string) =>
    db.submission.findUnique({ where: { assignmentId_userId: { assignmentId, userId } } }),

  submissionWithCourse: (orgId: string, id: string) =>
    db.submission.findFirst({
      where: { id, assignment: { course: { organizationId: orgId } } },
      include: { assignment: { include: { course: courseOwner } } },
    }),

  upsertSubmission: (d: {
    assignmentId: string; userId: string; text: string | null; isLate: boolean; submittedAt: Date;
    file?: { fileKey: string; fileName: string; fileSize: number };
  }) => {
    const common = { text: d.text, isLate: d.isLate, submittedAt: d.submittedAt, ...(d.file ?? {}) };
    return db.submission.upsert({
      where: { assignmentId_userId: { assignmentId: d.assignmentId, userId: d.userId } },
      create: { assignmentId: d.assignmentId, userId: d.userId, ...common },
      update: common, // resubmitting before grading keeps the record, replaces the content
    });
  },

  setGrade: (id: string, d: { score: number | null; feedback: string | null; gradedAt: Date | null; gradedById: string | null }) =>
    db.submission.update({ where: { id }, data: d }),
};
