import { AppError } from "./errors";

const hits = new Map<string, number[]>();

/** Sliding-window limiter. In-memory: single instance only (use Redis when scaling out). */
export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): void {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    throw new AppError("You're doing that too often. Please wait a few minutes and try again.", 429);
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= windowMs)) hits.delete(k);
  }
}

export function resetRateLimits() {
  hits.clear();
}
