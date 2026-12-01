import "server-only";
import { auth } from "@/lib/auth";

export async function hashPassword(password: string) {
  const ctx = await auth.$context;
  return ctx.password.hash(password);
}

export async function verifyPassword(hash: string, password: string) {
  const ctx = await auth.$context;
  return ctx.password.verify({ hash, password });
}
