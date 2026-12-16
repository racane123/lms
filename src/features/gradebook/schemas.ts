import { z } from "zod";

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters.").max(40, "Category name must be 40 characters or fewer."),
  weight: z.coerce.number().int("Weight must be a whole number.").min(0, "Weight can't be negative.").max(100, "Weight can't exceed 100."),
});
