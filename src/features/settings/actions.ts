"use server";

import { runAction } from "@/lib/action-runner";
import type { FormState } from "@/lib/action-state";
import { settingsSchema, updateSettings } from "./service";

export const updateSettingsAction = (_: FormState, fd: FormData) =>
  runAction(["ADMIN"], (ctx) =>
    updateSettings(ctx, settingsSchema.parse({ name: fd.get("name"), allowRegistration: fd.get("allowRegistration") === "on" })),
    { success: "Settings saved.", revalidate: ["/admin/settings", "/register"] });
