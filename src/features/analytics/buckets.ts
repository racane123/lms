/** Counts dates into `days` UTC day-buckets ending today. */
export function bucketByDay(dates: Date[], days: number, now = new Date()) {
  const dayMs = 86_400_000;
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const start = today - (days - 1) * dayMs;
  const counts = new Array<number>(days).fill(0);

  for (const d of dates) {
    const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    const i = Math.floor((day - start) / dayMs);
    if (i >= 0 && i < days) counts[i]++;
  }
  const fmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
  return counts.map((value, i) => ({ label: fmt.format(new Date(start + i * dayMs)), value }));
}
