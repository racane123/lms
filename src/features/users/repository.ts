
import type { Prisma, Role } from "@prisma/client";
import { db } from "@/lib/db";
import { normalizeStudentId } from "@/lib/student-id";

export const userRepo = {
  async list(
    orgId: string,
    f: {
      q?: string;
      role?: Role;
      status?: "active" | "inactive";
      page: number;
      pageSize: number;
    }
  ) {
    const where: Prisma.UserWhereInput = {
      organizationId: orgId,

      ...(f.role && {
        role: f.role,
      }),

      ...(f.status && {
        isActive: f.status === "active",
      }),

      ...(f.q && {
        OR: [
          {
            name: {
              contains: f.q,
              mode: "insensitive",
            },
          },
          {
            email: {
              contains: f.q,
              mode: "insensitive",
            },
          },
          {
            studentId: {
              contains: f.q,
              mode: "insensitive",
            },
          },
        ],
      }),
    };

    const [rows, total] = await Promise.all([
      db.user.findMany({
        where,
        orderBy: {
          createdAt: "desc",
        },
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
          studentId: true,
          mustChangePassword: true,
          _count: {
            select: {
              coursesTaught: true,
              enrollments: true,
            },
          },
        },
      }),

      db.user.count({
        where,
      }),
    ]);

    return { rows, total };
  },

  findByLogin: (orgId: string, login: string) =>
    db.user.findFirst({
      where: {
        organizationId: orgId,
        ...(login.includes("@")
          ? { email: login.toLowerCase() }
          : { studentId: normalizeStudentId(login) }),
      },
    }),

  find: (orgId: string, id: string) =>
    db.user.findFirst({
      where: {
        id,
        organizationId: orgId,
      },
    }),

  setRole: (id: string, role: Role) =>
    db.user.update({
      where: { id },
      data: { role },
    }),

  setActive: (id: string, isActive: boolean) =>
    db.user.update({
      where: { id },
      data: { isActive },
    }),

  countActiveAdmins: (orgId: string) =>
    db.user.count({
      where: {
        organizationId: orgId,
        role: "ADMIN",
        isActive: true,
      },
    }),

  ownsCourses: async (userId: string) =>
    (await db.course.count({
      where: { instructorId: userId },
    })) > 0,

  deleteSessions: (userId: string) =>
    db.session.deleteMany({
      where: { userId },
    }),

  listEligibleInstructors: (orgId: string) =>
    db.user.findMany({
      where: {
        organizationId: orgId,
        isActive: true,
        role: { in: ["INSTRUCTOR", "ADMIN"] },
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        role: true,
      },
    }),
};
