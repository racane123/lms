import { Prisma } from "@prisma/client";
import { courseRepo } from "@/features/courses/repository";
import { summaryForEnrollments } from "@/features/progress/repository";
import { logActivity } from "@/lib/activity";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { assertCan, type Ctx } from "@/lib/permissions";
import { enrollmentRepo } from "./repository";
import { notifyUsers } from "@/features/notifications/service";
import { userRepo } from "@/features/users/repository";

export async function enroll(ctx: Ctx, courseId: string) {
  assertCan(ctx, "course:enroll");

  const course = await courseRepo.findById(ctx.organizationId, courseId);
  if (!course || course.status !== "PUBLISHED") throw new NotFoundError("This course isn't available.");
  if (course.enrollmentMode !== "OPEN") {
    throw new AppError("This course is for assigned classes only. Ask your teacher to add you.");
  }

  const existing = await enrollmentRepo.find(ctx.userId, courseId);
  if (existing && existing.status !== "DROPPED") throw new ConflictError("You're already enrolled in this course.");

  try {
    const enrollment = existing
      ? await enrollmentRepo.reactivate(existing.id, "SELF")
      : await enrollmentRepo.createWithSource(ctx.userId, courseId, "SELF");
    await logActivity(ctx, "enrollment.created", "Enrollment", enrollment.id, { courseId, title: course.title });
    await notifyUsers(ctx.organizationId, [ctx.userId], {
      type: "ENROLLMENT", title: `You're enrolled in ${course.title}`, link: `/learn/${course.id}`,
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new ConflictError("You're already enrolled in this course.");
    }
    throw e;
  }
  return course;
}

/** Staff add one student (e.g. a transferee). Works for Open and Restricted courses. */
export async function addStudentToCourse(ctx: Ctx, courseId: string, login: string) {
  const course = await courseRepo.findById(ctx.organizationId, courseId);
  if (!course) throw new NotFoundError("Course not found.");
  assertCan(ctx, "course:update", { ownerId: course.instructorId, organizationId: course.organizationId });
  if (course.status !== "PUBLISHED") throw new AppError("Publish the course before adding students.");

  const student = await userRepo.findByLogin(ctx.organizationId, login.trim());
  if (!student || student.role !== "STUDENT" || !student.isActive) throw new AppError("No active student account matches that ID or email.");

  const existing = await enrollmentRepo.find(student.id, courseId);
  if (existing && existing.status !== "DROPPED") throw new ConflictError(`${student.name} is already enrolled.`);

  const enrollment = existing
    ? await enrollmentRepo.reactivate(existing.id, "MANUAL")
    : await enrollmentRepo.createWithSource(student.id, courseId, "MANUAL");
  await logActivity(ctx, "enrollment.added_by_staff", "Enrollment", enrollment.id, { courseId, studentId: student.id });
  await notifyUsers(ctx.organizationId, [student.id], {
    type: "ENROLLMENT", title: `You've been enrolled in ${course.title}`, link: `/learn/${course.id}`,
  });
  return { message: `${student.name} was added to the course.` };
}

/** Withdraw a student. Section-managed enrollments must be changed from the section instead. */
export async function removeStudentFromCourse(ctx: Ctx, enrollmentId: string) {
  const e = await enrollmentRepo.findWithCourse(ctx.organizationId, enrollmentId);
  if (!e) throw new NotFoundError("Enrollment not found.");
  assertCan(ctx, "course:update", { ownerId: e.course.instructorId, organizationId: e.course.organizationId });
  if (e.source === "SECTION") {
    throw new AppError("This student is enrolled through a section. Remove them from the section instead.");
  }
  await enrollmentRepo.drop(enrollmentId);
  await logActivity(ctx, "enrollment.removed_by_staff", "Enrollment", enrollmentId, { courseId: e.courseId });
}

export async function getMyEnrollment(ctx: Ctx, courseId: string) {
  assertCan(ctx, "course:enroll");
  return enrollmentRepo.find(ctx.userId, courseId);
}

export async function listAllEnrollments(ctx: Ctx) {
  assertCan(ctx, "enrollment:viewAll");
  return enrollmentRepo.listAll(ctx.organizationId);
}

export async function listCourseStudents(ctx: Ctx, courseId: string) {
  const course = await courseRepo.findById(ctx.organizationId, courseId);
  if (!course) throw new NotFoundError("Course not found.");
  assertCan(ctx, "course:viewEnrollments", { ownerId: course.instructorId, organizationId: course.organizationId });

  const rows = await enrollmentRepo.listByCourse(courseId);
  const progress = await summaryForEnrollments(rows.map((r) => ({ id: r.id, courseId })));
  return { course, rows: rows.map((r) => ({ ...r, progress: progress.get(r.id)! })) };
}
