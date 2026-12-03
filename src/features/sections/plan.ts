import type { EnrollmentSource, EnrollmentStatus } from "@prisma/client";

export type Assigned = { userId: string; courseId: string; published: boolean };
export type ExistingEnrollment = {
  id: string; userId: string; courseId: string; status: EnrollmentStatus; source: EnrollmentSource;
};

/**
 * Decides what to change so enrollments match the sections:
 *  - create: assigned + published course, no enrollment yet
 *  - reactivate: assigned + published, but previously withdrawn
 *  - drop: section-sourced ACTIVE enrollment whose course is no longer assigned to any of the
 *    student's sections. Completed and self/manual enrollments are never touched.
 */
export function planEnrollmentSync(i: { assigned: Assigned[]; existing: ExistingEnrollment[] }) {
  const key = (userId: string, courseId: string) => `${userId}:${courseId}`;
  const wanted = new Map<string, { userId: string; courseId: string }>();
  const assignedAny = new Set<string>();
  for (const a of i.assigned) {
    assignedAny.add(key(a.userId, a.courseId));
    if (a.published) wanted.set(key(a.userId, a.courseId), { userId: a.userId, courseId: a.courseId });
  }
  const existing = new Map(i.existing.map((e) => [key(e.userId, e.courseId), e]));

  const create: { userId: string; courseId: string }[] = [];
  const reactivate: string[] = [];
  for (const [k, w] of wanted) {
    const e = existing.get(k);
    if (!e) create.push(w);
    else if (e.status === "DROPPED") reactivate.push(e.id);
  }
  const drop = i.existing
    .filter((e) => e.source === "SECTION" && e.status === "ACTIVE" && !assignedAny.has(key(e.userId, e.courseId)))
    .map((e) => e.id);

  return { create, reactivate, drop };
}
