import { z } from "zod";
import { emptyToUndefined } from "@/lib/zod-helpers";

const localDateTime = z.preprocess(
  emptyToUndefined,
  z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Enter a valid date and time.").optional(),
);

export const quizInputSchema = z
  .object({
    title: z.string().trim()
      .min(3, "Quiz title must be at least 3 characters.")
      .max(120, "Quiz title must be 120 characters or fewer."),
    description: z.preprocess(emptyToUndefined, z.string().trim().max(1000, "Description is too long.").optional()),
    passingScore: z.coerce.number()
      .int("Passing score must be a whole number.")
      .min(1, "Passing score must be between 1 and 100.")
      .max(100, "Passing score must be between 1 and 100."),
    maxAttempts: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int("Attempt limit must be a whole number.")
        .min(1, "Attempt limit must be at least 1.")
        .max(50, "Attempt limit can't exceed 50.")
        .optional(),
    ),
    categoryId: z.preprocess(emptyToUndefined, z.string().optional()),
    timeLimitMinutes: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int("Time limit must be a whole number of minutes.")
        .min(1, "Time limit must be at least 1 minute.")
        .max(600, "Time limit can't exceed 600 minutes.")
        .optional(),
    ),
    shuffleQuestions: z.boolean(),
    shuffleOptions: z.boolean(),
    opensAt: localDateTime,
    closesAt: localDateTime,
    revealAnswers: z.enum(["NEVER", "AFTER_SUBMIT", "AFTER_CLOSE"], { message: "Choose when to show correct answers." }),
  })
  .superRefine((v, refCtx) => {
    // Both are "YYYY-MM-DDTHH:mm" in the same zone, so string comparison orders them correctly.
    if (v.opensAt && v.closesAt && v.closesAt <= v.opensAt) {
      refCtx.addIssue({ code: "custom", path: ["closesAt"], message: "The closing time must be after the opening time." });
    }
    if (v.revealAnswers === "AFTER_CLOSE" && !v.closesAt) {
      refCtx.addIssue({ code: "custom", path: ["revealAnswers"], message: "Set a closing time to reveal answers after the quiz closes." });
    }
  });
export type QuizInput = z.infer<typeof quizInputSchema>;

const optionField = z.preprocess(
  emptyToUndefined,
  z.string().trim().max(300, "Answer options must be 300 characters or fewer.").optional(),
);

/** Form → { prompt, points, options[] }. Four fixed option slots; at least two must be filled. */
export const questionSchema = z
  .object({
    prompt: z.string().trim().min(3, "Question must be at least 3 characters.").max(1000, "Question is too long."),
    points: z.coerce.number().int("Points must be a whole number.").min(1, "Points must be at least 1.").max(100, "Points can't exceed 100."),
    option1: optionField, option2: optionField, option3: optionField, option4: optionField,
    correct: z.enum(["1", "2", "3", "4"], { message: "Select the correct answer." }),
  })
  .transform((v, refCtx) => {
    const options = [v.option1, v.option2, v.option3, v.option4]
      .map((text, i) => ({ text, isCorrect: String(i + 1) === v.correct }))
      .filter((o): o is { text: string; isCorrect: boolean } => Boolean(o.text));
    if (options.length < 2) {
      refCtx.addIssue({ code: "custom", message: "Provide at least two answer options." });
      return z.NEVER;
    }
    if (!options.some((o) => o.isCorrect)) {
      refCtx.addIssue({ code: "custom", message: "The correct answer must be one of the filled-in options." });
      return z.NEVER;
    }
    return { prompt: v.prompt, points: v.points, options };
  });
export type QuestionInput = z.infer<typeof questionSchema>;
