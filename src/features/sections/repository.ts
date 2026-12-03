import { db } from "@/lib/db";

export const sectionRepo = {
  // ---------------------------------------------------------------- terms
  listTerms: (orgId: string) =>
    db.academicTerm.findMany({
      where: { organizationId: orgId },
      orderBy: [{ isCurrent: "desc" }, { createdAt: "desc" }],
      include: { _count: { select: { sections: true } } },
    }),
  currentTerm: (orgId: string) => db.academicTerm.findFirst({ where: { organizationId: orgId, isCurrent: true } }),
  findTerm: (orgId: string, id: string) => db.academicTerm.findFirst({ where: { id, organizationId: orgId } }),

  createTerm: (orgId: string, name: string, makeCurrent: boolean) =>
    db.$transaction(async (tx) => {
      const count = await tx.academicTerm.count({ where: { organizationId: orgId } });
      const current = makeCurrent || count === 0; // the first term is always current
      if (current) await tx.academicTerm.updateMany({ where: { organizationId: orgId, isCurrent: true }, data: { isCurrent: false } });
      return tx.academicTerm.create({ data: { organizationId: orgId, name, isCurrent: current } });
    }),
  renameTerm: (id: string, name: string) => db.academicTerm.update({ where: { id }, data: { name } }),
  setCurrent: (orgId: string, id: string) =>
    db.$transaction([
      db.academicTerm.updateMany({ where: { organizationId: orgId, isCurrent: true }, data: { isCurrent: false } }),
      db.academicTerm.update({ where: { id }, data: { isCurrent: true } }),
    ]),
  countSections: (termId: string) => db.section.count({ where: { termId } }),
  deleteTerm: (id: string) => db.academicTerm.delete({ where: { id } }),

  // ------------------------------------------------------------- sections
  listSections: (orgId: string, termId: string) =>
    db.section.findMany({
      where: { organizationId: orgId, termId },
      orderBy: { name: "asc" },
      include: { adviser: { select: { name: true } }, _count: { select: { members: true, courses: true } } },
    }),
  findSection: (orgId: string, id: string) => db.section.findFirst({ where: { id, organizationId: orgId } }),

  findDetail: (orgId: string, id: string) =>
    db.section.findFirst({
      where: { id, organizationId: orgId },
      include: {
        term: { select: { id: true, name: true } },
        adviser: { select: { id: true, name: true } },
        members: {
          orderBy: { user: { name: "asc" } },
          include: { user: { select: { id: true, name: true, studentId: true, email: true, isActive: true } } },
        },
        courses: {
          include: { course: { select: { id: true, title: true, status: true, instructor: { select: { name: true } } } } },
        },
      },
    }),
  otherSectionsInTerm: (orgId: string, termId: string, exceptId: string) =>
    db.section.findMany({
      where: { organizationId: orgId, termId, id: { not: exceptId } },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),

  createSection: (data: { organizationId: string; termId: string; name: string; gradeLevel?: string; adviserId?: string }) =>
    db.section.create({ data }),
  updateSection: (id: string, data: { name: string; gradeLevel: string | null; adviserId: string | null }) =>
    db.section.update({ where: { id }, data }),
  countMembers: (sectionId: string) => db.sectionMember.count({ where: { sectionId } }),
  countCourses: (sectionId: string) => db.courseSection.count({ where: { sectionId } }),
  deleteSection: (id: string) => db.section.delete({ where: { id } }),

  // ----------------------------------------------------------- membership
  studentsByStudentIds: (orgId: string, ids: string[]) =>
    db.user.findMany({
      where: { organizationId: orgId, studentId: { in: ids } },
      select: { id: true, studentId: true, role: true, isActive: true },
    }),

  /** userId → sectionId for the given term. */
  async membershipsInTerm(userIds: string[], termId: string) {
    const rows = await db.sectionMember.findMany({ where: { userId: { in: userIds }, termId }, select: { userId: true, sectionId: true } });
    return new Map(rows.map((r) => [r.userId, r.sectionId]));
  },

  addMembers: (termId: string, rows: { userId: string; sectionId: string }[]) =>
    db.sectionMember.createMany({ data: rows.map((r) => ({ ...r, termId })), skipDuplicates: true }),
  removeMember: (sectionId: string, userId: string) => db.sectionMember.deleteMany({ where: { sectionId, userId } }),
  moveMember: (userId: string, termId: string, toSectionId: string) =>
    db.sectionMember.update({ where: { userId_termId: { userId, termId } }, data: { sectionId: toSectionId } }),

  // ----------------------------------------------------- course assignment
  assignCourse: (courseId: string, sectionId: string) =>
    db.courseSection.createMany({ data: [{ courseId, sectionId }], skipDuplicates: true }),
  unassignCourse: (courseId: string, sectionId: string) => db.courseSection.deleteMany({ where: { courseId, sectionId } }),

  assignedSections: (courseId: string) =>
    db.courseSection.findMany({
      where: { courseId },
      include: { section: { select: { id: true, name: true, term: { select: { name: true } }, _count: { select: { members: true } } } } },
    }),

  assignableCourses: (orgId: string, sectionId: string) =>
    db.course.findMany({
      where: { organizationId: orgId, status: { not: "ARCHIVED" }, sections: { none: { sectionId } } },
      orderBy: { title: "asc" },
      select: { id: true, title: true, status: true, instructor: { select: { name: true } } },
    }),
};
