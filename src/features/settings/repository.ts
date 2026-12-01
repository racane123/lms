import { db } from "@/lib/db";

export const settingsRepo = {
  get: (orgId: string) =>
    db.organization.findUniqueOrThrow({ where: { id: orgId }, select: { name: true, slug: true, allowRegistration: true } }),
  update: (orgId: string, data: { name: string; allowRegistration: boolean }) =>
    db.organization.update({ where: { id: orgId }, data }),
};
