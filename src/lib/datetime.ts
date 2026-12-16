export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function wallParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return { y: get("year"), mo: get("month"), d: get("day"), h: get("hour"), mi: get("minute"), s: get("second") };
}

/** How far ahead of UTC the zone's wall clock is at this instant. */
function offsetMs(date: Date, timeZone: string) {
  const p = wallParts(date, timeZone);
  return Date.UTC(+p.y, +p.mo - 1, +p.d, +p.h, +p.mi, +p.s) - date.getTime();
}

/** "2026-12-05T17:00" typed in the school's time zone → the real UTC instant. */
export function zonedLocalToUtc(local: string, timeZone: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) throw new Error("Invalid local date-time");
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  const first = new Date(wall - offsetMs(new Date(wall), timeZone));
  return new Date(wall - offsetMs(first, timeZone)); // second pass handles DST edges
}

/** A UTC instant → "YYYY-MM-DDTHH:mm" in the zone, for <input type="datetime-local">. */
export function utcToZonedLocal(date: Date, timeZone: string): string {
  const p = wallParts(date, timeZone);
  return `${p.y}-${p.mo}-${p.d}T${p.h}:${p.mi}`;
}

export const formatDateTimeIn = (date: Date, timeZone: string) =>
  new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone }).format(date);
