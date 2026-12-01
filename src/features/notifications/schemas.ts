import { z } from "zod";
import { emptyToUndefined } from "@/lib/zod-helpers";

export const announcementSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(100, "Title must be 100 characters or fewer."),
  body: z.preprocess(emptyToUndefined, z.string().trim().max(1000, "Message must be 1000 characters or fewer.").optional()),
});
