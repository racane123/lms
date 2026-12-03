import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { homeByRole } from "@/config/navigation";
import { toFormState, type FormState } from "./action-state";
import type { Role } from "./permissions";
import { requireRole, requireUser, type SessionContext } from "./session";

/**
 * Runs a form action: checks the role, runs `fn`, maps errors to messages.
 * If `fn` returns a string it is shown once to the user as a secret (e.g. a temporary password).
 * `allowSetup` lets the first-login setup action run before setup is complete.
 */
export async function runAction(
  roles: Role[],
  fn: (ctx: SessionContext) => Promise<unknown>,
  opts: { success?: string; revalidate?: string[]; allowSetup?: boolean } = {},
): Promise<FormState> {
  let ctx: SessionContext;
  if (opts.allowSetup) {
    ctx = await requireUser({ allowSetup: true });
    if (!roles.includes(ctx.role)) redirect(homeByRole[ctx.role]);
  } else {
    ctx = await requireRole(...roles); // redirects (throws) outside the try on purpose
  }

  let secret: string | undefined;
  let message: string | undefined;
  try {
    const out = await fn(ctx);
    if (typeof out === "string") secret = out;
    else if (out && typeof out === "object" && "message" in out && typeof (out as { message: unknown }).message === "string") {
      message = (out as { message: string }).message;
    }
  } catch (e) {
    return toFormState(e);
  }
  for (const p of opts.revalidate ?? []) revalidatePath(p, p.includes("[") ? "page" : undefined);
  const success = message ?? opts.success;
  return { ...(success ? { success } : {}), ...(secret ? { secret } : {}) };}

export type DataResult<T> = {
  ok: true;
  data: T } | {
    ok: false;
    error: string };

/** For client components that call an action directly and need structured data back. */
export async function runData<T>(roles: Role[], fn: (ctx: SessionContext) => Promise<T>): Promise<DataResult<T>> {
  const ctx = await requireRole(...roles);
  try {
    return { ok: true, data: await fn(ctx) };
  } catch (e) {
    return { ok: false, error: toFormState(e).error ?? "Something went wrong." };
  }
}
