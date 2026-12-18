import type { RevealPolicy } from "@prisma/client";

/** Extra time accepted after the deadline, to absorb network lag. */
export const GRACE_MS = 30_000;

/** Earlier of (start + time limit) and the closing time; null if neither applies. */
export function attemptDeadline(startedAt: Date, timeLimitMinutes: number | null, closesAt: Date | null): Date | null {
  const byLimit = timeLimitMinutes ? new Date(startedAt.getTime() + timeLimitMinutes * 60_000) : null;
  if (byLimit && closesAt) return byLimit < closesAt ? byLimit : closesAt;
  return byLimit ?? closesAt;
}

export function isExpired(deadline: Date | null, now: Date): boolean {
  return deadline !== null && now.getTime() > deadline.getTime() + GRACE_MS;
}

export function quizAvailability(opensAt: Date | null, closesAt: Date | null, now: Date): "upcoming" | "open" | "closed" {
  if (opensAt && now < opensAt) return "upcoming";
  if (closesAt && now >= closesAt) return "closed";
  return "open";
}

export function canReveal(policy: RevealPolicy, closesAt: Date | null, now: Date): boolean {
  if (policy === "AFTER_SUBMIT") return true;
  if (policy === "AFTER_CLOSE") return closesAt !== null && now >= closesAt;
  return false;
}
