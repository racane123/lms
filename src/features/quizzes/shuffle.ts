function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic Fisher–Yates: the same seed always gives the same order. */
export function shuffleWithSeed<T>(items: T[], seed: number): T[] {
  const out = [...items];
  const rnd = mulberry32(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function arrangeQuestions<Q extends { id: string; options: unknown[] }>(
  questions: Q[], seed: number, shuffleQuestions: boolean, shuffleOptions: boolean,
): Q[] {
  let out = shuffleQuestions ? shuffleWithSeed(questions, seed) : questions;
  if (shuffleOptions) out = out.map((q) => ({ ...q, options: shuffleWithSeed(q.options, seed ^ hashString(q.id)) }));
  return out;
}
