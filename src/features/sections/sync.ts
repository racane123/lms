import type { Prisma } from "@prisma/client";
import { notifyUsers } from "@/features/notifications/service";
import { db } from "@/lib/db";
import { planEnrollmentSync } from "./plan";

/** Brings these students' enrollments in line with their sections. Idempotent: safe to call any time. */
export async function syncStudents(orgId: string, userIds: string[]) {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return;

  const [members, existing] = await Promise.all([
    db.sectionMember.findMany({
      where: { userId: { in: ids } },
      select: { userId: true, section: { select: { courses: { select: { course: { select: { id: true, status: true } } } } } } },
    }),
    db.enrollment.findMany({
      where: { userId: { in: ids } },
      select: { id: true, userId: true, courseId: true, status: true, source: true },
    }),
  ]);

  const assigned = members.flatMap((m) =>
    m.section.courses.map((c) => ({ userId: m.userId, courseId: c.course.id, published: c.course.status === "PUBLISHED" })),
  );
  const plan = planEnrollmentSync({ assigned, existing });

  const ops: Prisma.PrismaPromise<unknown>[] = [];
  if (plan.create.length) {
    ops.push(db.enrollment.createMany({ data: plan.create.map((c) => ({ ...c, source: "SECTION" as const })), skipDuplicates: true }));
  }
  if (plan.reactivate.length) {
    ops.push(db.enrollment.updateMany({ where: { id: { in: plan.reactivate } }, data: { status: "ACTIVE", source: "SECTION" } }));
  }
  if (plan.drop.length) {
    ops.push(db.enrollment.updateMany({ where: { id: { in: plan.drop } }, data: { status: "DROPPED" } }));
  }
  if (ops.length === 0) return;
  await db.$transaction(ops);

  // One notification per newly enrolled student per course.
  const byCourse = new Map<string, string[]>();
  const add = (courseId: string, userId: string) => byCourse.set(courseId, [...(byCourse.get(courseId) ?? []), userId]);
  for (const c of plan.create) add(c.courseId, c.userId);
  for (const id of plan.reactivate) {
    const e = existing.find((x) => x.id === id)!;
    add(e.courseId, e.userId);
  }
  if (byCourse.size) {
    const courses = await db.course.findMany({ where: { id: { in: [...byCourse.keys()] } }, select: { id: true, title: true } });
    await Promise.all(courses.map((c) =>
      notifyUsers(orgId, byCourse.get(c.id)!, { type: "ENROLLMENT", title: `You've been enrolled in ${c.title}`, link: `/learn/${c.id}` }),
    ));
  }
}

/** Re-sync everyone in the sections a course is assigned to (e.g. after publishing it). */
export async function syncCourse(orgId: string, courseId: string) {
  const rows = await db.sectionMember.findMany({
    where: { section: { courses: { some: { courseId } } } },
    select: { userId: true },
  });
  await syncStudents(orgId, rows.map((r) => r.userId));
}
