"use server";

import { redirect } from "next/navigation";
import { runAction } from "@/lib/action-runner";
import type { FormState } from "@/lib/action-state";
import { idSchema } from "@/lib/zod-helpers";
import { answerSchema, assignmentSchema, gradeSchema } from "./schemas";
import {
  createAssignment, deleteAssignment, gradeSubmission, setAssignmentPublished, submitAssignment, updateAssignment,
} from "./service";

const STAFF = ["INSTRUCTOR", "ADMIN"] as const;
const parseAssignment = (fd: FormData) => assignmentSchema.parse({ ...Object.fromEntries(fd), allowLate: fd.get("allowLate") === "on" });
const PAGES = [
  "/instructor/courses/[id]/assignments", "/instructor/courses/[id]/assignments/[assignmentId]",
  "/instructor/courses/[id]/gradebook", "/learn/[courseId]/assignments/[assignmentId]", "/learn/[courseId]/lessons/[lessonId]",
  "/progress",
];

export async function createAssignmentAction(_: FormState, fd: FormData): Promise<FormState> {
  const out: { to?: string } = {};
  const result = await runAction([...STAFF], async (ctx) => {
    const courseId = idSchema.parse(fd.get("courseId"));
    const a = await createAssignment(ctx, courseId, parseAssignment(fd));
    out.to = `/instructor/courses/${courseId}/assignments/${a.id}`;
  }, { revalidate: PAGES });
  if (out.to) redirect(out.to);
  return result;
}

export const updateAssignmentAction = async (_: FormState, fd: FormData) =>
  runAction([...STAFF], (ctx) => updateAssignment(ctx, idSchema.parse(fd.get("id")), parseAssignment(fd)),
    { success: "Assignment saved.", revalidate: PAGES });

export const setAssignmentPublishedAction = async (_: FormState, fd: FormData) =>
  runAction([...STAFF], (ctx) => setAssignmentPublished(ctx, idSchema.parse(fd.get("id")), fd.get("published") === "true"),
    { revalidate: PAGES });

export async function deleteAssignmentAction(_: FormState, fd: FormData): Promise<FormState> {
  const out: { to?: string } = {};
  const result = await runAction([...STAFF], async (ctx) => {
    const courseId = await deleteAssignment(ctx, idSchema.parse(fd.get("id")));
    out.to = `/instructor/courses/${courseId}/assignments`;
  }, { revalidate: PAGES });
  if (out.to) redirect(out.to);
  return result;
}

export const gradeSubmissionAction = async (_: FormState, fd: FormData) =>
  runAction([...STAFF], (ctx) => gradeSubmission(ctx, idSchema.parse(fd.get("submissionId")), gradeSchema.parse(Object.fromEntries(fd))),
    { success: "Grade saved.", revalidate: PAGES });

export const submitAssignmentAction = async (_: FormState, fd: FormData) =>
  runAction(["STUDENT"], (ctx) =>
    submitAssignment(ctx, idSchema.parse(fd.get("courseId")), idSchema.parse(fd.get("assignmentId")),
      { text: answerSchema.parse(Object.fromEntries(fd)).text, file: fd.get("file") }),
    { success: "Submitted.", revalidate: PAGES });
