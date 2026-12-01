import type { Role } from "@prisma/client";
import { logActivity } from "@/lib/activity";
import { AppError, NotFoundError } from "@/lib/errors";
import { assertCan, type Ctx } from "@/lib/permissions";
import { userRepo } from "./repository";
import { checkUserChange } from "./rules";

export async function listUsers(ctx: Ctx, f: { q?: string; role?: Role; status?: "active" | "inactive"; page: number; pageSize: number }) {
  assertCan(ctx, "user:manage");
  return userRepo.list(ctx.organizationId, f);
}

export async function listInstructors(ctx: Ctx) {
  assertCan(ctx, "user:manage");
  return userRepo.listEligibleInstructors(ctx.organizationId);
}

async function loadTarget(ctx: Ctx, userId: string) {
  assertCan(ctx, "user:manage");
  const target = await userRepo.find(ctx.organizationId, userId);
  if (!target) throw new NotFoundError("User not found.");
  return target;
}

export async function changeRole(ctx: Ctx, userId: string, role: Role) {
  const target = await loadTarget(ctx, userId);
  if (target.role === role) return;
  const error = checkUserChange({
    actorId: ctx.userId, targetId: target.id, targetRole: target.role, newRole: role,
    activeAdminCount: await userRepo.countActiveAdmins(ctx.organizationId),
    ownsCourses: await userRepo.ownsCourses(target.id),
  });
  if (error) throw new AppError(error);
  await userRepo.setRole(target.id, role);
  await logActivity(ctx, "user.role_changed", "User", target.id, { from: target.role, to: role });
}

export async function setUserActive(ctx: Ctx, userId: string, active: boolean) {
  const target = await loadTarget(ctx, userId);
  if (target.isActive === active) return;
  const error = checkUserChange({
    actorId: ctx.userId, targetId: target.id, targetRole: target.role, deactivate: !active,
    activeAdminCount: await userRepo.countActiveAdmins(ctx.organizationId), ownsCourses: false,
  });
  if (error) throw new AppError(error);
  await userRepo.setActive(target.id, active);
  if (!active) await userRepo.deleteSessions(target.id); // sign them out everywhere, immediately
  await logActivity(ctx, active ? "user.activated" : "user.deactivated", "User", target.id);
}
