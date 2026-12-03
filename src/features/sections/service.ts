import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { courseRepo } from "@/features/courses/repository";
import { userRepo } from "@/features/users/repository";
import { logActivity } from "@/lib/activity";
import { AppError, ConflictError, NotFoundError } from "@/lib/errors";
import { assertCan, type Ctx } from "@/lib/permissions";
import { parseIdList } from "./ids";
import { sectionRepo } from "./repository";
import type { sectionSchema } from "./schemas";
import { syncStudents } from "./sync";

function rethrowUnique(e: unknown, message: string): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ConflictError(message);
  throw e;
}

const admin = (ctx: Ctx) => assertCan(ctx, "section:manage");

// ------------------------------------------------------------------ terms
export async function listTermsAndSections(ctx: Ctx, termId?: string) {
  admin(ctx);
  const terms = await sectionRepo.listTerms(ctx.organizationId);
  const selected = terms.find((t) => t.id === termId) ?? terms.find((t) => t.isCurrent) ?? terms[0] ?? null;
  const sections = selected ? await sectionRepo.listSections(ctx.organizationId, selected.id) : [];
  return { terms, selected, sections };
}

export async function createTerm(ctx: Ctx, name: string, makeCurrent: boolean) {
  admin(ctx);
  try {
    await sectionRepo.createTerm(ctx.organizationId, name, makeCurrent);
  } catch (e) {
    rethrowUnique(e, "A term with that name already exists.");
  }
  await logActivity(ctx, "term.created", "AcademicTerm", undefined, { name });
}

async function loadTerm(ctx: Ctx, id: string) {
  admin(ctx);
  const term = await sectionRepo.findTerm(ctx.organizationId, id);
  if (!term) throw new NotFoundError("Term not found.");
  return term;
}

export async function renameTerm(ctx: Ctx, id: string, name: string) {
  await loadTerm(ctx, id);
  try {
    await sectionRepo.renameTerm(id, name);
  } catch (e) {
    rethrowUnique(e, "A term with that name already exists.");
  }
}

export async function setCurrentTerm(ctx: Ctx, id: string) {
  await loadTerm(ctx, id);
  await sectionRepo.setCurrent(ctx.organizationId, id);
}

export async function deleteTerm(ctx: Ctx, id: string) {
  const term = await loadTerm(ctx, id);
  if ((await sectionRepo.countSections(id)) > 0) throw new ConflictError("This term still has sections. Delete them first.");
  await sectionRepo.deleteTerm(id);
  await logActivity(ctx, "term.deleted", "AcademicTerm", id, { name: term.name });
}

// --------------------------------------------------------------- sections
async function assertAdviser(ctx: Ctx, adviserId?: string) {
  if (!adviserId) return;
  const u = await userRepo.find(ctx.organizationId, adviserId);
  if (!u || !u.isActive || u.role === "STUDENT") throw new AppError("Choose an active teacher or administrator as adviser.");
}

export async function createSection(ctx: Ctx, termId: string, input: z.infer<typeof sectionSchema>) {
  await loadTerm(ctx, termId);
  await assertAdviser(ctx, input.adviserId);
  try {
    await sectionRepo.createSection({ organizationId: ctx.organizationId, termId, ...input });
  } catch (e) {
    rethrowUnique(e, "A section with that name already exists in this term.");
  }
  await logActivity(ctx, "section.created", "Section", undefined, { name: input.name });
}

async function loadSection(ctx: Ctx, id: string) {
  admin(ctx);
  const section = await sectionRepo.findSection(ctx.organizationId, id);
  if (!section) throw new NotFoundError("Section not found.");
  return section;
}

export async function updateSection(ctx: Ctx, id: string, input: z.infer<typeof sectionSchema>) {
  await loadSection(ctx, id);
  await assertAdviser(ctx, input.adviserId);
  try {
    await sectionRepo.updateSection(id, { name: input.name, gradeLevel: input.gradeLevel ?? null, adviserId: input.adviserId ?? null });
  } catch (e) {
    rethrowUnique(e, "A section with that name already exists in this term.");
  }
}

export async function deleteSection(ctx: Ctx, id: string) {
  const section = await loadSection(ctx, id);
  if ((await sectionRepo.countMembers(id)) > 0) throw new ConflictError("Remove the students from this section first.");
  if ((await sectionRepo.countCourses(id)) > 0) throw new ConflictError("Unassign this section's courses first.");
  await sectionRepo.deleteSection(id);
  await logActivity(ctx, "section.deleted", "Section", id, { name: section.name });
  return section.termId;
}

export async function getSectionDetail(ctx: Ctx, id: string) {
  admin(ctx);
  const section = await sectionRepo.findDetail(ctx.organizationId, id);
  if (!section) throw new NotFoundError("Section not found.");
  const [otherSections, assignableCourses] = await Promise.all([
    sectionRepo.otherSectionsInTerm(ctx.organizationId, section.termId, id),
    sectionRepo.assignableCourses(ctx.organizationId, id),
  ]);
  return { section, otherSections, assignableCourses };
}

// ---------------------------------------------------------------- members
export async function addMembers(ctx: Ctx, sectionId: string, raw: string) {
  const section = await loadSection(ctx, sectionId);
  const { ids, invalid } = parseIdList(raw);
  if (ids.length === 0) throw new AppError("Enter at least one valid student ID.");
  if (ids.length > 500) throw new AppError("Add at most 500 students at a time.");

  const users = await sectionRepo.studentsByStudentIds(ctx.organizationId, ids);
  const found = new Map(users.filter((u) => u.role === "STUDENT" && u.isActive).map((u) => [u.studentId!, u.id]));
  const notFound = ids.filter((i) => !found.has(i));
  const current = await sectionRepo.membershipsInTerm([...found.values()], section.termId);

  const toAdd: string[] = [];
  const already: string[] = [];
  const elsewhere: string[] = [];
  for (const [studentId, userId] of found) {
    const cur = current.get(userId);
    if (!cur) toAdd.push(userId);
    else if (cur === sectionId) already.push(studentId);
    else elsewhere.push(studentId);
  }

  await sectionRepo.addMembers(section.termId, toAdd.map((userId) => ({ userId, sectionId })));
  await syncStudents(ctx.organizationId, toAdd);
  await logActivity(ctx, "section.members_added", "Section", sectionId, { added: toAdd.length });

  const parts = [`Added ${toAdd.length} student${toAdd.length === 1 ? "" : "s"}.`];
  if (already.length) parts.push(`Already in this section: ${already.join(", ")}.`);
  if (elsewhere.length) parts.push(`In another section this term (move them instead): ${elsewhere.join(", ")}.`);
  if (notFound.length) parts.push(`No student account found for: ${notFound.join(", ")}.`);
  if (invalid.length) parts.push(`Ignored invalid IDs: ${invalid.join(", ")}.`);
  return { message: parts.join(" ") };
}

export async function removeMember(ctx: Ctx, sectionId: string, userId: string) {
  await loadSection(ctx, sectionId);
  await sectionRepo.removeMember(sectionId, userId);
  await syncStudents(ctx.organizationId, [userId]); // withdraws them from this section's courses
  await logActivity(ctx, "section.member_removed", "Section", sectionId, { userId });
}

export async function moveMember(ctx: Ctx, sectionId: string, userId: string, toSectionId: string) {
  const from = await loadSection(ctx, sectionId);
  const to = await loadSection(ctx, toSectionId);
  if (from.termId !== to.termId) throw new AppError("Students can only be moved between sections of the same term.");
  await sectionRepo.moveMember(userId, from.termId, toSectionId);
  await syncStudents(ctx.organizationId, [userId]);
  await logActivity(ctx, "section.member_moved", "Section", sectionId, { userId, to: toSectionId });
}

// ------------------------------------------------------- course assignment
async function loadCourse(ctx: Ctx, courseId: string) {
  const course = await courseRepo.findById(ctx.organizationId, courseId);
  if (!course) throw new NotFoundError("Course not found.");
  assertCan(ctx, "course:update", { ownerId: course.instructorId, organizationId: course.organizationId }); // admin or owner
  return course;
}


export async function assignCourse(ctx: Ctx, courseId: string, sectionId: string) {
  const course = await loadCourse(ctx, courseId);
  if (course.status === "ARCHIVED") throw new AppError("Archived courses can't be assigned to sections.");
  const section = await sectionRepo.findSection(ctx.organizationId, sectionId);
  if (!section) throw new NotFoundError("Section not found.");

  await sectionRepo.assignCourse(courseId, sectionId);
  const detail = await sectionRepo.findDetail(ctx.organizationId, sectionId);
  await syncStudents(ctx.organizationId, (detail?.members ?? []).map((m) => m.userId));
  await logActivity(ctx, "course.section_assigned", "Course", courseId, { sectionId });
}

export async function unassignCourse(ctx: Ctx, courseId: string, sectionId: string) {
  await loadCourse(ctx, courseId);
  const section = await sectionRepo.findSection(ctx.organizationId, sectionId);
  if (!section) throw new NotFoundError("Section not found.");

  const detail = await sectionRepo.findDetail(ctx.organizationId, sectionId);
  await sectionRepo.unassignCourse(courseId, sectionId);
  await syncStudents(ctx.organizationId, (detail?.members ?? []).map((m) => m.userId)); // withdraws them
  await logActivity(ctx, "course.section_unassigned", "Course", courseId, { sectionId });
}

/** For the course editor: assigned sections + sections of the current term that can still be added. */
export async function listCourseSections(ctx: Ctx, courseId: string) {
  await loadCourse(ctx, courseId);
  const [assigned, term] = await Promise.all([sectionRepo.assignedSections(courseId), sectionRepo.currentTerm(ctx.organizationId)]);
  const taken = new Set(assigned.map((a) => a.section.id));
  const available = term ? (await sectionRepo.listSections(ctx.organizationId, term.id)).filter((s) => !taken.has(s.id)) : [];
  return {
    termName: term?.name ?? null,
    assigned: assigned.map((a) => ({ sectionId: a.section.id, name: a.section.name, term: a.section.term.name, members: a.section._count.members })),
    available: available.map((s) => ({ id: s.id, name: s.name })),
  };
}
