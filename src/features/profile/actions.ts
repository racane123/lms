"use server";

import { runAction } from "@/lib/action-runner";
import type { FormState } from "@/lib/action-state";
import { profileSchema } from "./schemas";
import { removeMyAvatar, setMyAvatar, updateMyProfile } from "./service";

const ALL = ["STUDENT", "INSTRUCTOR", "ADMIN"] as const;

export const updateProfileAction = async (_: FormState, fd: FormData) =>
  runAction([...ALL], (ctx) => updateMyProfile(ctx, profileSchema.parse(Object.fromEntries(fd))),
    { success: "Profile saved.", revalidate: ["/profile"] });

export const uploadAvatarAction = async (_: FormState, fd: FormData) =>
  runAction([...ALL], (ctx) => setMyAvatar(ctx, fd.get("file")), { success: "Photo updated.", revalidate: ["/profile"] });

export const removeAvatarAction = async (_: FormState, _fd: FormData) =>
  runAction([...ALL], (ctx) => removeMyAvatar(ctx), { revalidate: ["/profile"] });
