"use server";

import { redirect } from "next/navigation";
import { runAction } from "@/lib/action-runner";
import type { FormState } from "@/lib/action-state";
import { idSchema } from "@/lib/zod-helpers";
import { enroll } from "./service";
import { addStudentToCourse, removeStudentFromCourse } from "./service";

export async function enrollAction(_: FormState, fd: FormData): Promise<FormState> {
  const out: { to?: string } = {};
  const result = await runAction(["STUDENT"], async (ctx) => {
    const course = await enroll(ctx, idSchema.parse(fd.get("courseId")));
    out.to = `/learn/${course.id}`;
  }, { revalidate: ["/courses/[slug]", "/dashboard", "/admin/enrollments", "/instructor"] });
  if (out.to) redirect(out.to);
  return result;
}
export const addStudentAction = async (_: FormState, fd: FormData) =>
  runAction(["INSTRUCTOR", "ADMIN"], (ctx) => addStudentToCourse(ctx, idSchema.parse(fd.get("courseId")), String(fd.get("login") ?? "")),
    { revalidate: ["/instructor/courses/[id]/students", "/dashboard", "/my-learning"] });

export const removeStudentAction = async (_: FormState, fd: FormData) =>
  runAction(["INSTRUCTOR", "ADMIN"], (ctx) => removeStudentFromCourse(ctx, idSchema.parse(fd.get("id"))),
    { revalidate: ["/instructor/courses/[id]/students", "/dashboard", "/my-learning"] });
