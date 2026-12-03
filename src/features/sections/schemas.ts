import { z } from "zod";
import { emptyToUndefined, idSchema } from "@/lib/zod-helpers";

export const termSchema = z.object({
  name: z.string().trim().min(2, "Term name must be at least 2 characters.").max(60, "Term name must be 60 characters or fewer."),
});

export const sectionSchema = z.object({
  name: z.string().trim().min(2, "Section name must be at least 2 characters.").max(60, "Section name must be 60 characters or fewer."),
  gradeLevel: z.preprocess(emptyToUndefined, z.string().trim().max(30, "Grade level must be 30 characters or fewer.").optional()),
  adviserId: z.preprocess(emptyToUndefined, z.string().optional()),
});
export const createSectionSchema = sectionSchema.extend({ termId: idSchema });

export const idListSchema = z.string().max(30000, "That list is too long.");
