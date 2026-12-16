"use server";

import { runAction } from "@/lib/action-runner";
import type { FormState } from "@/lib/action-state";
import { idSchema } from "@/lib/zod-helpers";
import { categorySchema } from "./schemas";
import { createCategory, deleteCategory, updateCategory } from "./service";

const STAFF = ["INSTRUCTOR", "ADMIN"] as const;
const PATHS = ["/instructor/courses/[id]/gradebook", "/instructor/courses/[id]/assignments", "/instructor/courses/[id]/assignments/[assignmentId]"];

export const createCategoryAction = async (_: FormState, fd: FormData) =>
  runAction([...STAFF], (ctx) => createCategory(ctx, idSchema.parse(fd.get("courseId")), categorySchema.parse(Object.fromEntries(fd))), { revalidate: PATHS });

export const updateCategoryAction = async (_: FormState, fd: FormData) =>
  runAction([...STAFF], (ctx) => updateCategory(ctx, idSchema.parse(fd.get("id")), categorySchema.parse(Object.fromEntries(fd))),
    { success: "Saved.", revalidate: PATHS });

export const deleteCategoryAction = async (_: FormState, fd: FormData) =>
  runAction([...STAFF], (ctx) => deleteCategory(ctx, idSchema.parse(fd.get("id"))), { revalidate: PATHS });
