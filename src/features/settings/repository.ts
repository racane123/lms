import { db } from "@/lib/db";

export const settingsRepo = {
  get: (orgId: string) =>
    db.organization.findUniqueOrThrow({
      where: { id: orgId },
      select: { name: true, slug: true, allowRegistration: true, privacyNotice: true, privacyNoticeVersion: true },
    }),
  update: (orgId: string, data: {
    name: string; allowRegistration: boolean; privacyNotice: string | null; privacyNoticeVersion: number;
  }) => db.organization.update({ where: { id: orgId }, data }),
};
