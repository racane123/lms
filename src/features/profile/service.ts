import { randomUUID } from "crypto";
import { NotFoundError } from "@/lib/errors";
import type { Ctx } from "@/lib/permissions";
import { rateLimit } from "@/lib/rate-limit";
import { getStorage, keyFromUrl } from "@/lib/storage";
import { readUpload } from "@/lib/storage/validate";
import { profileRepo } from "./repository";
import type { profileSchema } from "./schemas";
import type { z } from "zod";

// All of these act only on ctx.userId: there is no way to target another user.
export async function getMyProfile(ctx: Ctx) {
  const me = await profileRepo.get(ctx.userId);
  if (!me) throw new NotFoundError("Account not found.");
  return me;
}

export async function updateMyProfile(ctx: Ctx, input: z.infer<typeof profileSchema>) {
  await profileRepo.update(ctx.userId, { name: input.name, bio: input.bio ?? null, phone: input.phone ?? null });
}

async function deleteOldAvatar(url: string | null) {
  const key = url ? keyFromUrl(url) : null;
  if (key?.startsWith("avatars/")) await getStorage().delete(key).catch(() => {});
}

export async function setMyAvatar(ctx: Ctx, file: unknown) {
  rateLimit(`upload:${ctx.userId}`, 20, 10 * 60 * 1000);
  const me = await getMyProfile(ctx);
  const { buffer, ext, mime } = await readUpload(file, "image");
  const { url } = await getStorage().upload({ key: `avatars/${ctx.userId}/${randomUUID()}.${ext}`, data: buffer, contentType: mime });
  await profileRepo.setImage(ctx.userId, url);
  await deleteOldAvatar(me.image);
}

export async function removeMyAvatar(ctx: Ctx) {
  const me = await getMyProfile(ctx);
  await profileRepo.setImage(ctx.userId, null);
  await deleteOldAvatar(me.image);
}
