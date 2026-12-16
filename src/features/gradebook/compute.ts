export type GradeCategoryInput = { id: string; weight: number };
export type GradeItem = {
  categoryId: string | null;
  earned: number | null; // null = not graded
  max: number;
  missing?: boolean;     // past due with nothing submitted → counts as 0
};
export type CategoryResult = { earned: number; max: number; percent: number | null };
export type GradeResult = { percent: number | null; categories: Map<string, CategoryResult> };

const round2 = (n: number) => Math.round(n * 100) / 100;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/**
 * Current grade (see the rules in the phase notes). This is the ONLY place grades are computed:
 * apply a transmutation table to `percent` here if the school needs one later.
 */
export function computeGrade(categories: GradeCategoryInput[], items: GradeItem[]): GradeResult {
  const counted = items.flatMap((i) => {
    if (i.max <= 0) return [];
    if (i.earned !== null) return [{ categoryId: i.categoryId, earned: i.earned, max: i.max }];
    if (i.missing) return [{ categoryId: i.categoryId, earned: 0, max: i.max }];
    return [];
  });

  if (categories.length === 0) {
    const max = sum(counted.map((i) => i.max));
    return { percent: max > 0 ? round2((sum(counted.map((i) => i.earned)) / max) * 100) : null, categories: new Map() };
  }

  const result = new Map<string, CategoryResult>();
  let weighted = 0;
  let totalWeight = 0;
  for (const c of categories) {
    const mine = counted.filter((i) => i.categoryId === c.id);
    const earned = sum(mine.map((i) => i.earned));
    const max = sum(mine.map((i) => i.max));
    const percent = max > 0 ? round2((earned / max) * 100) : null;
    result.set(c.id, { earned: round2(earned), max, percent });
    if (percent !== null && c.weight > 0) {
      weighted += c.weight * (earned / max);
      totalWeight += c.weight;
    }
  }
  return { percent: totalWeight > 0 ? round2((weighted / totalWeight) * 100) : null, categories: result };
}
