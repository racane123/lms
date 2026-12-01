import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { homeByRole } from "@/config/navigation";
import { auth } from "./auth";
import { db } from "./db";
import type { Ctx, Role } from "./permissions";

export type SessionContext = Ctx & {
  name: string;
  email: string;
  image?: string | null;
  mustChangePassword: boolean;
  needsPrivacyAccept: boolean;
};

/** Null when signed out OR the account has been deactivated. */
export async function getContext(): Promise<SessionContext | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;

  const u = session.user as typeof session.user & { role: Role; organizationId: string; isActive: boolean };
  if (!u.isActive || !u.organizationId) return null;

  const flags = await db.user.findUnique({
    where: { id: u.id },
    select: {
      mustChangePassword: true,
      privacyAcceptedVersion: true,
      organization: { select: { privacyNotice: true, privacyNoticeVersion: true } },
    },
  });
  if (!flags) return null;

  const needsPrivacyAccept =
    Boolean(flags.organization.privacyNotice?.trim()) &&
    flags.privacyAcceptedVersion < flags.organization.privacyNoticeVersion;

  return {
    userId: u.id, role: u.role, organizationId: u.organizationId,
    name: u.name, email: u.email, image: u.image,
    mustChangePassword: flags.mustChangePassword, needsPrivacyAccept,
  };
}

/** Signed-in users who haven't finished first-login setup are sent to /account-setup. */
export async function requireUser(opts: { allowSetup?: boolean } = {}): Promise<SessionContext> {
  const ctx = await getContext();
  if (!ctx) redirect("/login");
  if (!opts.allowSetup && (ctx.mustChangePassword || ctx.needsPrivacyAccept)) redirect("/account-setup");
  return ctx;
}

export async function requireRole(...roles: Role[]): Promise<SessionContext> {
  const ctx = await requireUser();
  if (!roles.includes(ctx.role)) redirect(homeByRole[ctx.role]);
  return ctx;
}
