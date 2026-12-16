import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { assertCan, type Ctx } from "@/lib/permissions";
import { settingsRepo } from "./repository";
import { isValidTimeZone } from "@/lib/datetime";

export const settingsSchema = z.object({
  name: z.string().trim().min(2, "Platform name must be at least 2 characters.").max(60, "Platform name must be 60 characters or fewer."),
  allowRegistration: z.boolean(),
  privacyNotice: z.string().trim().max(20000, "The privacy notice is too long.").optional(),
  timezone: z.string().trim().refine(isValidTimeZone, "Enter a valid time zone, for example Asia/Manila."),
});

export async function getSettings(ctx: Ctx) {
  assertCan(ctx, "settings:manage");
  return settingsRepo.get(ctx.organizationId);
}

export async function updateSettings(ctx: Ctx, input: z.infer<typeof settingsSchema>) {
  assertCan(ctx, "settings:manage");
  const current = await settingsRepo.get(ctx.organizationId);
  const notice = input.privacyNotice?.trim() || null;

  // Changing the text bumps the version, so everyone must accept the new notice at next login.
  const changed = notice !== null && notice !== (current.privacyNotice ?? null);
  await settingsRepo.update(ctx.organizationId, {
    name: input.name,
    allowRegistration: input.allowRegistration,
    privacyNotice: notice,
    privacyNoticeVersion: changed ? current.privacyNoticeVersion + 1 : current.privacyNoticeVersion,
    timezone: input.timezone,
  });
  await logActivity(ctx, "settings.updated", "Organization", ctx.organizationId, {
    name: input.name,
    allowRegistration: input.allowRegistration,
    privacyNoticeChanged: changed,
    timezone: input.timezone
  });
}
