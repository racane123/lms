"use server";

import { runAction } from "@/lib/action-runner";
import type { FormState } from "@/lib/action-state";
import { settingsSchema, updateSettings } from "./service";

export const updateSettingsAction = async (_: FormState, fd: FormData) =>
  runAction(["ADMIN"], (ctx) =>
    updateSettings(ctx, settingsSchema.parse({
      name: fd.get("name"),
      allowRegistration: fd.get("allowRegistration") === "on",
      privacyNotice: typeof fd.get("privacyNotice") === "string" ? fd.get("privacyNotice") : undefined,
      timezone: fd.get("timezone"),
    })),
    { success: "Settings saved.", revalidate: ["/admin/settings", "/register"] });
