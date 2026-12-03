
import { isValidStudentId, normalizeStudentId } from "@/lib/student-id";

/** Splits pasted student IDs (newlines, commas, semicolons) into unique valid IDs plus the rejects. */
export function parseIdList(raw: string) {
  const ids: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();

  for (const token of raw
    .split(/[,\n\r;]+/)
    .map(normalizeStudentId)
    .filter(Boolean)) {
    if (seen.has(token)) continue;
    seen.add(token);
    (isValidStudentId(token) ? ids : invalid).push(token);
  }

  return { ids, invalid };
}
