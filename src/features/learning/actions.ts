"use server";

import { redirect } from "next/navigation";
import { runAction } from "@/lib/action-runner";
import type { FormState } from "@/lib/action-state";
import { requireRole } from "@/lib/session";
import { idSchema } from "@/lib/zod-helpers";
import { recordPosition, setLessonCompletion } from "./service";

export async function setLessonCompletionAction(_: FormState, fd: FormData): Promise<FormState> {
  const out: { to?: string } = {};
  const result = await runAction(["STUDENT"], async (ctx) => {
    const courseId = idSchema.parse(fd.get("courseId"));
    const lessonId = idSchema.parse(fd.get("lessonId"));
    const completed = fd.get("completed") === "true";
    const advance = fd.get("advance") === "true";
    const { nextLessonId } = await setLessonCompletion(ctx, courseId, lessonId, completed);
    // The redirect target is built here from DB data, never taken from the form.
    if (completed && advance && nextLessonId) out.to = `/learn/${courseId}/lessons/${nextLessonId}`;
  }, { revalidate: ["/learn/[courseId]/lessons/[lessonId]", "/dashboard"] });
  if (out.to) redirect(out.to);
  return result;
}

/** Fire-and-forget "resume" bookmark, called from the client when a lesson opens. */
export async function recordPositionAction(courseId: string, lessonId: string): Promise<void> {
  try {
    const ctx = await requireRole("STUDENT");
    await recordPosition(ctx, courseId, lessonId);
  } catch {
    /* bookmarking must never break the page */
  }
}
