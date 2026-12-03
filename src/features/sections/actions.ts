"use server";

import { redirect } from "next/navigation";
import { runAction } from "@/lib/action-runner";
import type { FormState } from "@/lib/action-state";
import { idSchema } from "@/lib/zod-helpers";
import { createSectionSchema, idListSchema, sectionSchema, termSchema } from "./schemas";
import {
  addMembers, assignCourse, createSection, createTerm, deleteSection, deleteTerm,
  moveMember, removeMember, renameTerm, setCurrentTerm, unassignCourse, updateSection,
} from "./service";

const ADMIN = ["ADMIN"] as const;
const BOTH = ["ADMIN", "INSTRUCTOR"] as const;
const data = (fd: FormData) => Object.fromEntries(fd);
const SECTION_PAGES = ["/admin/sections", "/admin/sections/[id]"];
const COURSE_PAGES = [...SECTION_PAGES, "/instructor/courses/[id]", "/instructor/courses/[id]/students", "/dashboard", "/my-learning", "/progress"];

// ---- terms
export const createTermAction = async (_: FormState, fd: FormData) =>
  runAction([...ADMIN], (ctx) => createTerm(ctx, termSchema.parse(data(fd)).name, fd.get("makeCurrent") === "on"), { revalidate: SECTION_PAGES });
export const renameTermAction = async (_: FormState, fd: FormData) =>
  runAction([...ADMIN], (ctx) => renameTerm(ctx, idSchema.parse(fd.get("id")), termSchema.parse(data(fd)).name), { success: "Term renamed.", revalidate: SECTION_PAGES });
export const setCurrentTermAction = async (_: FormState, fd: FormData) =>
  runAction([...ADMIN], (ctx) => setCurrentTerm(ctx, idSchema.parse(fd.get("id"))), { revalidate: SECTION_PAGES });
export const deleteTermAction = async (_: FormState, fd: FormData) =>
  runAction([...ADMIN], (ctx) => deleteTerm(ctx, idSchema.parse(fd.get("id"))), { revalidate: SECTION_PAGES });

// ---- sections
export const createSectionAction = async (_: FormState, fd: FormData) =>
  runAction([...ADMIN], (ctx) => {
    const input = createSectionSchema.parse(data(fd));
    return createSection(ctx, input.termId, input);
  }, { revalidate: SECTION_PAGES });

export const updateSectionAction = async (_: FormState, fd: FormData) =>
  runAction([...ADMIN], (ctx) => updateSection(ctx, idSchema.parse(fd.get("id")), sectionSchema.parse(data(fd))),
    { success: "Section saved.", revalidate: SECTION_PAGES });

export async function deleteSectionAction(_: FormState, fd: FormData): Promise<FormState> {
  const out: { to?: string } = {};
  const result = await runAction([...ADMIN], async (ctx) => {
    const termId = await deleteSection(ctx, idSchema.parse(fd.get("id")));
    out.to = `/admin/sections?term=${termId}`;
  }, { revalidate: SECTION_PAGES });
  if (out.to) redirect(out.to);
  return result;
}

// ---- members
export const addMembersAction = async (_: FormState, fd: FormData) =>
  runAction([...ADMIN], (ctx) => addMembers(ctx, idSchema.parse(fd.get("sectionId")), idListSchema.parse(fd.get("ids") ?? "")),
    { revalidate: COURSE_PAGES });
export const removeMemberAction = async (_: FormState, fd: FormData) =>
  runAction([...ADMIN], (ctx) => removeMember(ctx, idSchema.parse(fd.get("sectionId")), idSchema.parse(fd.get("userId"))),
    { revalidate: COURSE_PAGES });
export const moveMemberAction = async (_: FormState, fd: FormData) =>
  runAction([...ADMIN], (ctx) => moveMember(ctx, idSchema.parse(fd.get("sectionId")), idSchema.parse(fd.get("userId")), idSchema.parse(fd.get("toSectionId"))),
    { revalidate: COURSE_PAGES });

// ---- course ↔ section (admin or the course's teacher)
export const assignCourseAction = async (_: FormState, fd: FormData) =>
  runAction([...BOTH], (ctx) => assignCourse(ctx, idSchema.parse(fd.get("courseId")), idSchema.parse(fd.get("sectionId"))),
    { revalidate: COURSE_PAGES });
export const unassignCourseAction = async (_: FormState, fd: FormData) =>
  runAction([...BOTH], (ctx) => unassignCourse(ctx, idSchema.parse(fd.get("courseId")), idSchema.parse(fd.get("sectionId"))),
    { revalidate: COURSE_PAGES });
