import { z } from "zod";
import { emptyToUndefined } from "@/lib/zod-helpers";

export const assignmentSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(150, "Title must be 150 characters or fewer."),
  instructions: z.preprocess(emptyToUndefined, z.string().trim().max(10000, "Instructions are too long.").optional()),
  dueAt: z.preprocess(emptyToUndefined, z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Enter a valid due date and time.").optional()),
  maxPoints: z.coerce.number().int("Points must be a whole number.").min(1, "Points must be at least 1.").max(1000, "Points can't exceed 1000."),
  categoryId: z.preprocess(emptyToUndefined, z.string().optional()),
  allowLate: z.boolean(),
});
export type AssignmentInput = z.infer<typeof assignmentSchema>;

export const gradeSchema = z.object({
  score: z.preprocess(emptyToUndefined, z.coerce.number().min(0, "Score can't be negative.").optional()),
  feedback: z.preprocess(emptyToUndefined, z.string().trim().max(5000, "Feedback is too long.").optional()),
});

export const answerSchema = z.object({
  text: z.preprocess(emptyToUndefined, z.string().trim().max(20000, "Your answer is too long.").optional()),
});
