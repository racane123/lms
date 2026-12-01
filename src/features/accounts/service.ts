import { randomUUID } from "crypto";
import type { Role } from "@prisma/client";
import { z } from "zod";
import { userRepo } from "@/features/users/repository";
import { logActivity } from "@/lib/activity";
import { AppError, NotFoundError } from "@/lib/errors";
import { ForbiddenError, assertCan, type Ctx } from "@/lib/permissions";
import { rateLimit } from "@/lib/rate-limit";
import { isStudentEmail, isValidStudentId, normalizeStudentId, studentEmail } from "@/lib/student-id";
import { parseStudentCsv, type ParsedRow } from "./import";
import { hashPassword, verifyPassword } from "./passwords";
import { accountRepo } from "./repository";
import type { createAccountSchema, setupSchema } from "./schemas";
import { csvTextSchema } from "./schemas";
import { generateTempPassword } from "./temp-password";

export type ImportPreview = {
  rows: (ParsedRow & { status: "new" | "exists" | "invalid" })[];
  counts: { new: number; exists: number; invalid: number };
  tooMany: boolean;
};
export type ImportCommit = {
  created: { studentId: string; name: string; password: string }[];
  skipped: { line: number; studentId: string; reason: string }[];
};

type NewAccount = { name: string; role: Role; studentId?: string; email?: string };

/** Creates users + credential accounts directly (bypasses the public sign-up rules on purpose). */
async function provision(ctx: Ctx, accounts: NewAccount[]) {
  const withPw = accounts.map((a) => ({ ...a, password: generateTempPassword() }));

  // scrypt is CPU-heavy: hash in small parallel batches.
  const hashes: string[] = [];
  for (let i = 0; i < withPw.length; i += 8) {
    hashes.push(...(await Promise.all(withPw.slice(i, i + 8).map((a) => hashPassword(a.password)))));
  }

  const users = withPw.map((a) => ({
    id: randomUUID(),
    name: a.name,
    email: a.email ?? studentEmail(a.studentId!),
    emailVerified: true,
    role: a.role,
    isActive: true,
    organizationId: ctx.organizationId,
    studentId: a.studentId ?? null,
    mustChangePassword: true,
  }));
  const credentials = users.map((u, i) => ({
    id: randomUUID(), accountId: u.id, providerId: "credential", userId: u.id, password: hashes[i],
  }));
  await accountRepo.createMany(users, credentials);

  return withPw.map((a) => ({ ...a, login: a.studentId ?? a.email! }));
}

// ----------------------------------------------------------------------- bulk student import
async function classify(ctx: Ctx, csv: string): Promise<ImportPreview> {
  assertCan(ctx, "user:manage");
  const { rows, tooMany } = parseStudentCsv(csvTextSchema.parse(csv));
  const valid = rows.filter((r) => !r.problem);
  const existing = await accountRepo.existingStudentIds(valid.map((r) => r.studentId));
  const existingEmails = await accountRepo.existingEmails(valid.map((r) => studentEmail(r.studentId)));

  const out = rows.map((r) => ({
    ...r,
    status: r.problem ? ("invalid" as const)
      : existing.has(r.studentId) || existingEmails.has(studentEmail(r.studentId)) ? ("exists" as const)
      : ("new" as const),
  }));
  return {
    rows: out, tooMany,
    counts: {
      new: out.filter((r) => r.status === "new").length,
      exists: out.filter((r) => r.status === "exists").length,
      invalid: out.filter((r) => r.status === "invalid").length,
    },
  };
}

export const previewImport = (ctx: Ctx, csv: string) => classify(ctx, csv);

export async function importStudents(ctx: Ctx, csv: string): Promise<ImportCommit> {
  rateLimit(`import:${ctx.userId}`, 10, 10 * 60 * 1000);
  const preview = await classify(ctx, csv);
  if (preview.tooMany) throw new AppError("Import at most 1,000 students at a time.");
  if (preview.counts.invalid > 0) throw new AppError("Fix the problems in the file first.");

  const fresh = preview.rows.filter((r) => r.status === "new");
  const created = fresh.length
    ? await provision(ctx, fresh.map((r) => ({ name: r.name, role: "STUDENT" as const, studentId: r.studentId })))
    : [];

  await logActivity(ctx, "users.imported", "User", undefined, { created: created.length });
  return {
    created: created.map((c) => ({ studentId: c.studentId!, name: c.name, password: c.password })),
    skipped: preview.rows.filter((r) => r.status === "exists").map((r) => ({ line: r.line, studentId: r.studentId, reason: "Already has an account" })),
  };
}

// ----------------------------------------------------------------------- single account
export async function createAccount(ctx: Ctx, input: z.infer<typeof createAccountSchema>) {
  assertCan(ctx, "user:manage");
  const raw = input.identifier.trim();
  let account: NewAccount;

  if (raw.includes("@")) {
    const email = raw.toLowerCase();
    if (!z.string().email().safeParse(email).success) throw new AppError("Enter a valid email address.");
    if (isStudentEmail(email)) throw new AppError("That email address isn't allowed.");
    if ((await accountRepo.existingEmails([email])).size) throw new AppError("An account with that email already exists.");
    account = { name: input.name, role: input.role, email };
  } else {
    const id = normalizeStudentId(raw);
    if (!isValidStudentId(id)) throw new AppError("Student ID must be 3–30 letters, numbers, dots, dashes or underscores.");
    if ((await accountRepo.existingStudentIds([id])).size) throw new AppError("That student ID already has an account.");
    account = { name: input.name, role: input.role, studentId: id };
  }

  const [created] = await provision(ctx, [account]);
  await logActivity(ctx, "user.created", "User", undefined, { role: input.role });
  return `${created.login} / ${created.password}`;
}

// ----------------------------------------------------------------------- staff password reset
async function assertCanReset(ctx: Ctx, target: { id: string; role: Role }) {
  if (ctx.role === "ADMIN") return;
  if (ctx.role === "INSTRUCTOR" && target.role === "STUDENT" && (await accountRepo.teaches(ctx.userId, target.id))) return;
  throw new ForbiddenError();
}

export async function resetPassword(ctx: Ctx, userId: string) {
  const target = await userRepo.find(ctx.organizationId, userId);
  if (!target) throw new NotFoundError("User not found.");
  if (target.id === ctx.userId) throw new AppError("Use your profile page to change your own password.");
  await assertCanReset(ctx, target);
  rateLimit(`reset:${ctx.userId}`, 30, 10 * 60 * 1000);

  const password = generateTempPassword();
  await accountRepo.setCredentialPassword(target.id, await hashPassword(password));
  await userRepo.deleteSessions(target.id); // sign them out everywhere
  await logActivity(ctx, "user.password_reset", "User", target.id);
  return `${target.studentId ?? target.email} / ${password}`;
}

// ----------------------------------------------------------------------- first-login setup
export async function getSetupInfo(ctx: Ctx) {
  const s = await accountRepo.setupState(ctx.userId);
  if (!s) throw new NotFoundError("Account not found.");
  const notice = s.organization.privacyNotice?.trim() || null;
  const needsAccept = Boolean(notice) && s.privacyAcceptedVersion < s.organization.privacyNoticeVersion;
  return { mustChangePassword: s.mustChangePassword, notice: needsAccept ? notice : null };
}

export async function completeSetup(ctx: Ctx, input: z.infer<typeof setupSchema>, keepToken: string) {
  rateLimit(`setup:${ctx.userId}`, 10, 10 * 60 * 1000);
  const s = await accountRepo.setupState(ctx.userId);
  if (!s) throw new NotFoundError("Account not found.");

  const notice = s.organization.privacyNotice?.trim();
  const needsAccept = Boolean(notice) && s.privacyAcceptedVersion < s.organization.privacyNoticeVersion;
  if (needsAccept && !input.accept) throw new AppError("You need to accept the privacy notice to continue.");

  let newHash: string | undefined;
  if (s.mustChangePassword) {
    const stored = s.accounts[0]?.password;
    const current = input.currentPassword ?? "";
    if (!stored || !current || !(await verifyPassword(stored, current))) {
      throw new AppError("The temporary password is incorrect.");
    }
    const next = input.newPassword ?? "";
    if (next.length < 8) throw new AppError("Your new password must be at least 8 characters.");
    if (next !== input.confirm) throw new AppError("The new passwords don't match.");
    if (next === current) throw new AppError("Choose a password different from the temporary one.");
    if (s.studentId && next.toLowerCase() === s.studentId) throw new AppError("Your password can't be your student ID.");
    newHash = await hashPassword(next);
  }

  await accountRepo.completeSetup(ctx.userId, {
    newHash,
    privacyVersion: needsAccept ? s.organization.privacyNoticeVersion : undefined,
    keepToken,
  });
  await logActivity(ctx, "account.setup_completed", "User", ctx.userId);
}
