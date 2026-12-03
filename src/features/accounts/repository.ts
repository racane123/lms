import { randomUUID } from "crypto";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export const accountRepo = {
  existingStudentIds: async (ids: string[]) =>
    new Set((await db.user.findMany({ where: { studentId: { in: ids } }, select: { studentId: true } })).map((u) => u.studentId!)),

  existingEmails: async (emails: string[]) =>
    new Set((await db.user.findMany({ where: { email: { in: emails } }, select: { email: true } })).map((u) => u.email)),

  createMany: (users: Prisma.UserCreateManyInput[], accounts: Prisma.AccountCreateManyInput[]) =>
    db.$transaction([db.user.createMany({ data: users }), db.account.createMany({ data: accounts })]),

  async setCredentialPassword(userId: string, hash: string) {
    const existing = await db.account.findFirst({ where: { userId, providerId: "credential" }, select: { id: true } });
    await db.$transaction([
      existing
        ? db.account.update({ where: { id: existing.id }, data: { password: hash } })
        : db.account.create({ data: { id: randomUUID(), accountId: userId, providerId: "credential", userId, password: hash } }),
      db.user.update({ where: { id: userId }, data: { mustChangePassword: true } }),
    ]);
  },

  /** True if the student is enrolled in at least one course this instructor teaches. */
  teaches: async (instructorId: string, studentId: string) =>
    (await db.enrollment.count({ where: { userId: studentId, course: { instructorId } } })) > 0,

  setupState: (userId: string) =>
    db.user.findUnique({
      where: { id: userId },
      select: {
        studentId: true, mustChangePassword: true, privacyAcceptedVersion: true,
        organization: { select: { privacyNotice: true, privacyNoticeVersion: true } },
        accounts: { where: { providerId: "credential" }, select: { password: true } },
      },
    }),

  async completeSetup(userId: string, d: { newHash?: string; privacyVersion?: number; keepToken: string }) {
    const ops: Prisma.PrismaPromise<unknown>[] = [];
    if (d.newHash) ops.push(db.account.updateMany({ where: { userId, providerId: "credential" }, data: { password: d.newHash } }));
    ops.push(db.user.update({
      where: { id: userId },
      data: {
        ...(d.newHash ? { mustChangePassword: false } : {}),
        ...(d.privacyVersion !== undefined ? { privacyAcceptedVersion: d.privacyVersion, privacyAcceptedAt: new Date() } : {}),
      },
    }));
    // A new password signs out every other device.
    if (d.newHash) ops.push(db.session.deleteMany({ where: { userId, token: { not: d.keepToken } } }));
    await db.$transaction(ops);
  },
  /** studentId → userId for existing accounts. */
  async userIdsByStudentId(ids: string[]) {
    const rows = await db.user.findMany({ where: { studentId: { in: ids } }, select: { id: true, studentId: true } });
    return new Map(rows.map((u) => [u.studentId!, u.id]));
  },
};
