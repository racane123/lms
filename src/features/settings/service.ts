import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { assertCan, type Ctx } from "@/lib/permissions";
import { settingsRepo } from "./repository";

export const settingsSchema = z.object({
  name: z.string().trim().min(2, "Platform name must be at least 2 characters.").max(60, "Platform name must be 60 characters or fewer."),
  allowRegistration: z.boolean(),
});

export async function getSettings(ctx: Ctx) {
  assertCan(ctx, "settings:manage");
  return settingsRepo.get(ctx.organizationId);
}

export async function updateSettings(ctx: Ctx, input: z.infer<typeof settingsSchema>) {
  assertCan(ctx, "settings:manage");
  await settingsRepo.update(ctx.organizationId, input);
  await logActivity(ctx, "settings.updated", "Organization", ctx.organizationId, input);
}
