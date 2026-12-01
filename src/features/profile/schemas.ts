import { z } from "zod";
import { emptyToUndefined } from "@/lib/zod-helpers";

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80, "Name must be 80 characters or fewer."),
  bio: z.preprocess(emptyToUndefined, z.string().trim().max(500, "Bio must be 500 characters or fewer.").optional()),
  phone: z.preprocess(emptyToUndefined, z.string().trim().max(30, "Phone number is too long.").optional()),
});
