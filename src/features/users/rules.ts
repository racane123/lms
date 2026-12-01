import type { Role } from "@/lib/permissions";

/** Returns an error message if the change is not allowed, otherwise null. */
export function checkUserChange(i: {
  actorId: string; targetId: string; targetRole: Role;
  newRole?: Role; deactivate?: boolean;
  activeAdminCount: number; ownsCourses: boolean;
}): string | null {
  if (i.actorId === i.targetId) return "You can't change your own role or deactivate your own account.";
  const losingAdmin = i.targetRole === "ADMIN" && ((i.newRole && i.newRole !== "ADMIN") || i.deactivate);
  if (losingAdmin && i.activeAdminCount <= 1) return "At least one active administrator is required.";
  if (i.newRole === "STUDENT" && i.targetRole !== "STUDENT" && i.ownsCourses) {
    return "This user still owns courses. Reassign them to someone else first.";
  }
  return null;
}
