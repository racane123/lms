"use server";

import { runAction } from "@/lib/action-runner";
import type { FormState } from "@/lib/action-state";
import { idSchema } from "@/lib/zod-helpers";
import { addMaterial, deleteMaterial } from "./service";

const PATHS = ["/instructor/courses/[id]/lessons/[lessonId]", "/learn/[courseId]/lessons/[lessonId]"];

export const uploadMaterialAction = async (_: FormState, fd: FormData) =>
  runAction(["INSTRUCTOR", "ADMIN"], (ctx) => addMaterial(ctx, idSchema.parse(fd.get("lessonId")), fd.get("file")),
    { success: "File uploaded.", revalidate: PATHS });

export const deleteMaterialAction = async (_: FormState, fd: FormData) =>
  runAction(["INSTRUCTOR", "ADMIN"], (ctx) => deleteMaterial(ctx, idSchema.parse(fd.get("id"))), { revalidate: PATHS });
