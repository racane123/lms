"use server";

import { z } from "zod";
import { runAction } from "@/lib/action-runner";
import type { FormState } from "@/lib/action-state";
import { idSchema } from "@/lib/zod-helpers";
import { changeRole, setUserActive } from "./service";

const roleSchema = z.enum(["ADMIN", "INSTRUCTOR", "STUDENT"], { message: "Choose a role." });

export const changeRoleAction = async (_: FormState, fd: FormData) =>
  runAction(["ADMIN"], (ctx) => changeRole(ctx, idSchema.parse(fd.get("id")), roleSchema.parse(fd.get("role"))),
    { success: "Role updated.", revalidate: ["/admin/users"] });

export const setUserActiveAction = async (_: FormState, fd: FormData) =>
  runAction(["ADMIN"], (ctx) => setUserActive(ctx, idSchema.parse(fd.get("id")), fd.get("active") === "true"),
    { revalidate: ["/admin/users"] });
