"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { runAction, runData } from "@/lib/action-runner";
import type { FormState } from "@/lib/action-state";
import { auth } from "@/lib/auth";
import { idSchema } from "@/lib/zod-helpers";
import { createAccountSchema, setupSchema } from "./schemas";
import { completeSetup, createAccount, importStudents, previewImport, resetPassword } from "./service";

export const createAccountAction = async (_: FormState, fd: FormData) =>
  runAction(["ADMIN"], (ctx) => createAccount(ctx, createAccountSchema.parse(Object.fromEntries(fd))), {
    success: "Account created. Share these sign-in details now; they won't be shown again.",
    revalidate: ["/admin/users"],
  });

export const resetPasswordAction = async (_: FormState, fd: FormData) =>
  runAction(["ADMIN", "INSTRUCTOR"], (ctx) => resetPassword(ctx, idSchema.parse(fd.get("id"))), {
    success: "Password reset. Share these sign-in details now; they won't be shown again.",
    revalidate: ["/admin/users", "/instructor/courses/[id]/students"],
  });

export const previewImportAction = async (csv: string) => runData(["ADMIN"], (ctx) => previewImport(ctx, csv));
export const commitImportAction = async (csv: string) => runData(["ADMIN"], (ctx) => importStudents(ctx, csv));

export async function completeSetupAction(_: FormState, fd: FormData): Promise<FormState> {
  const out: { done: boolean } = { done: false };
  const result = await runAction(["STUDENT", "INSTRUCTOR", "ADMIN"], async (ctx) => {
    const session = await auth.api.getSession({ headers: await headers() });
    const text = (k: string) => (typeof fd.get(k) === "string" ? (fd.get(k) as string) : undefined);
    const input = setupSchema.parse({
      currentPassword: text("currentPassword"),
      newPassword: text("newPassword"),
      confirm: text("confirm"),
      accept: fd.get("accept") === "on",
    });
    await completeSetup(ctx, input, session?.session.token ?? "");
    out.done = true;
  }, { allowSetup: true });
  if (out.done) redirect("/home");
  return result;
}
