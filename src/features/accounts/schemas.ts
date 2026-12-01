import { z } from "zod";

export const createAccountSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80, "Name must be 80 characters or fewer."),
  identifier: z.string().trim().min(3, "Enter an email address or a student ID.").max(120, "That's too long."),
  role: z.enum(["ADMIN", "INSTRUCTOR", "STUDENT"], { message: "Choose a role." }),
});

export const setupSchema = z.object({
  currentPassword: z.string().max(200).optional(),
  newPassword: z.string().max(200).optional(),
  confirm: z.string().max(200).optional(),
  accept: z.boolean(),
});

export const csvTextSchema = z.string().max(500_000, "That file is too large.");
