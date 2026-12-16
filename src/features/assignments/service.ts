import { randomUUID } from "crypto";
import { assertCategoryInCourse } from "@/features/gradebook/service";
import { courseRepo } from "@/features/courses/repository";
import { getLearningAccess } from "@/features/learning/service";
import { notifyCourseStudents, notifyUsers } from "@/features/notifications/service";
import { logActivity } from "@/lib/activity";
import { zonedLocalToUtc } from "@/lib/datetime";
import { AppError, ConflictError, NotFoundError } from "@/lib/errors";
import { assertCan, type Ctx } from "@/lib/permissions";
import { rateLimit } from "@/lib/rate-limit";
import { deleteStoredFiles, getStorage } from "@/lib/storage";
import { readUpload } from "@/lib/storage/validate";
import { getOrganizationTimezone } from "@/lib/tenant";
import { assignmentRepo } from "./repository";
import type { AssignmentInput } from "./schemas";
import type { z } from "zod";
import type { gradeSchema } from "./schemas";

const asData = (input: AssignmentInput, tz: string) => ({
  title: input.title,
  instructions: input.instructions ?? null,
  dueAt: input.dueAt ? zonedLocalToUtc(input.dueAt, tz) : null,
  maxPoints: input.maxPoints,
  allowLate: input.allowLate,
  categoryId: input.categoryId ?? null,
});

// ---------------------------------------------------------------- teacher side
async function loadCourse(ctx: Ctx, courseId: string) {
  const course = await courseRepo.findById(ctx.organizationId, courseId);
  if (!course) throw new NotFoundError("Course not found.");
  assertCan(ctx, "course:update", { ownerId: course.instructorId, organizationId: course.organizationId });
  return course;
}

async function loadAssignment(ctx: Ctx, id: string) {
  const a = await assignmentRepo.findWithCourse(ctx.organizationId, id);
  if (!a) throw new NotFoundError("Assignment not found.");
  assertCan(ctx, "course:update", { ownerId: a.course.instructorId, organizationId: a.course.organizationId });
  return a;
}

export async function listCourseAssignments(ctx: Ctx, courseId: string) {
  const course = await loadCourse(ctx, courseId);
  return { course, assignments: await assignmentRepo.listByCourse(courseId), tz: await getOrganizationTimezone(ctx.organizationId) };
}

export async function createAssignment(ctx: Ctx, courseId: string, input: AssignmentInput) {
  await loadCourse(ctx, courseId);
  await assertCategoryInCourse(courseId, input.categoryId);
  const tz = await getOrganizationTimezone(ctx.organizationId);
  const a = await assignmentRepo.create(courseId, asData(input, tz));
  await logActivity(ctx, "assignment.created", "Assignment", a.id, { title: a.title });
  return a;
}

export async function getAssignmentWorkspace(ctx: Ctx, assignmentId: string) {
  const assignment = await loadAssignment(ctx, assignmentId);
  const [roster, tz] = await Promise.all([
    assignmentRepo.roster(assignment.courseId, assignmentId),
    getOrganizationTimezone(ctx.organizationId),
  ]);
  return { assignment, roster, tz };
}

export async function updateAssignment(ctx: Ctx, id: string, input: AssignmentInput) {
  const a = await loadAssignment(ctx, id);
  await assertCategoryInCourse(a.courseId, input.categoryId);
  await assignmentRepo.update(id, asData(input, await getOrganizationTimezone(ctx.organizationId)));
}

export async function setAssignmentPublished(ctx: Ctx, id: string, published: boolean) {
  const a = await loadAssignment(ctx, id);
  await assignmentRepo.setPublished(id, published);
  if (published && !a.isPublished) {
    await notifyCourseStudents(ctx.organizationId, a.courseId, {
      type: "COURSE_UPDATE", title: `New assignment: ${a.title}`, body: a.course.title,
      link: `/learn/${a.courseId}/assignments/${id}`,
    });
  }
  await logActivity(ctx, published ? "assignment.published" : "assignment.unpublished", "Assignment", id);
}

export async function deleteAssignment(ctx: Ctx, id: string) {
  const a = await loadAssignment(ctx, id);
  if (a._count.submissions > 0) {
    throw new ConflictError("This assignment has submissions and can't be deleted. Unpublish it instead.");
  }
  await assignmentRepo.delete(id);
  await logActivity(ctx, "assignment.deleted", "Assignment", id, { title: a.title });
  return a.courseId;
}

export async function gradeSubmission(ctx: Ctx, submissionId: string, input: z.infer<typeof gradeSchema>) {
  const s = await assignmentRepo.submissionWithCourse(ctx.organizationId, submissionId);
  if (!s) throw new NotFoundError("Submission not found.");
  const course = s.assignment.course;
  assertCan(ctx, "course:update", { ownerId: course.instructorId, organizationId: course.organizationId });

  const max = s.assignment.maxPoints;
  if (input.score !== undefined && input.score > max) throw new AppError(`Score can't be more than ${max}.`);
  const score = input.score === undefined ? null : Math.round(input.score * 100) / 100;

  // Blank score = ungraded: the student can resubmit.
  await assignmentRepo.setGrade(submissionId, {
    score, feedback: input.feedback ?? null,
    gradedAt: score === null ? null : new Date(), gradedById: score === null ? null : ctx.userId,
  });
  if (score !== null) {
    await notifyUsers(ctx.organizationId, [s.userId], {
      type: "GRADE", title: `Graded: ${s.assignment.title}`, body: `${score} / ${max}`,
      link: `/learn/${s.assignment.courseId}/assignments/${s.assignmentId}`,
    });
  }
  await logActivity(ctx, "submission.graded", "Submission", submissionId, { score });
}

// ---------------------------------------------------------------- student side
export async function getAssignmentPage(ctx: Ctx, courseId: string, assignmentId: string) {
  const access = await getLearningAccess(ctx, courseId);
  const assignment = await assignmentRepo.findWithCourse(ctx.organizationId, assignmentId);
  if (!assignment || assignment.courseId !== courseId) throw new NotFoundError("Assignment not found.");
  if (access.mode === "student" && !assignment.isPublished) throw new NotFoundError("Assignment not found.");

  const submission = access.mode === "student" ? await assignmentRepo.findSubmission(assignmentId, ctx.userId) : null;
  const pastDue = Boolean(assignment.dueAt && assignment.dueAt < new Date());
  const locked = Boolean(submission?.gradedAt);
  const canSubmit = access.mode === "student" && !locked && !(pastDue && !assignment.allowLate);
  return { access, assignment, submission, pastDue, locked, canSubmit, tz: await getOrganizationTimezone(ctx.organizationId) };
}

export async function submitAssignment(ctx: Ctx, courseId: string, assignmentId: string, input: { text?: string; file: unknown }) {
  assertCan(ctx, "assignment:submit");
  const access = await getLearningAccess(ctx, courseId);
  if (access.mode !== "student") throw new AppError("Submissions aren't accepted in preview mode.");

  const a = await assignmentRepo.findWithCourse(ctx.organizationId, assignmentId);
  if (!a || a.courseId !== courseId || !a.isPublished) throw new NotFoundError("Assignment not found.");

  const existing = await assignmentRepo.findSubmission(assignmentId, ctx.userId);
  if (existing?.gradedAt) throw new ConflictError("This submission has been graded and can no longer be changed.");

  const now = new Date();
  const late = Boolean(a.dueAt && now > a.dueAt);
  if (late && !a.allowLate) throw new AppError("Submissions for this assignment are closed.");

  const hasFile = input.file instanceof File && input.file.size > 0;
  if (!input.text && !hasFile && !existing) throw new AppError("Write an answer or attach a file.");

  let file: { fileKey: string; fileName: string; fileSize: number } | undefined;
  if (hasFile) {
    rateLimit(`upload:${ctx.userId}`, 20, 10 * 60 * 1000);
    const { buffer, ext, mime, originalName } = await readUpload(input.file, "material");
    const key = `submissions/${assignmentId}/${ctx.userId}/${randomUUID()}.${ext}`;
    await getStorage().upload({ key, data: buffer, contentType: mime });
    file = { fileKey: key, fileName: originalName, fileSize: buffer.length };
  }

  await assignmentRepo.upsertSubmission({ assignmentId, userId: ctx.userId, text: input.text ?? null, isLate: late, submittedAt: now, file });
  if (file && existing?.fileKey) await deleteStoredFiles([existing.fileKey]);
  await logActivity(ctx, "submission.submitted", "Assignment", assignmentId, { late });
}
