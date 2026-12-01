import { parseCsv } from "@/lib/csv";
import { isValidStudentId, normalizeStudentId } from "@/lib/student-id";

export type ParsedRow = { line: number; studentId: string; name: string; problem?: string };

export const MAX_IMPORT_ROWS = 1000;
const ID_HEADERS = ["student_id", "studentid", "student id", "id", "lrn"];
const NAME_HEADERS = ["name", "full_name", "fullname", "full name", "student_name", "student name"];

/** Accepts a header row (student_id,name) or, without one, assumes column 1 = ID and column 2 = name. */
export function parseStudentCsv(text: string): { rows: ParsedRow[]; tooMany: boolean } {
  const table = parseCsv(text);
  const norm = (s: string) => s.trim().toLowerCase();
  let idCol = 0, nameCol = 1, start = 0;

  if (table.length) {
    const header = table[0].map(norm);
    const i = header.findIndex((h) => ID_HEADERS.includes(h));
    const n = header.findIndex((h) => NAME_HEADERS.includes(h));
    if (i >= 0 && n >= 0) { idCol = i; nameCol = n; start = 1; }
  }

  const data = table.slice(start);
  const rows: ParsedRow[] = data.slice(0, MAX_IMPORT_ROWS).map((r, k) => {
    const studentId = normalizeStudentId(r[idCol] ?? "");
    const name = (r[nameCol] ?? "").trim().replace(/\s+/g, " ");
    let problem: string | undefined;
    if (!isValidStudentId(studentId)) problem = "Student ID must be 3–30 letters, numbers, dots, dashes or underscores.";
    else if (name.length < 2 || name.length > 80) problem = "Name must be 2–80 characters.";
    return { line: k + start + 1, studentId, name, problem };
  });

  const seen = new Set<string>();
  for (const r of rows) {
    if (r.problem) continue;
    if (seen.has(r.studentId)) r.problem = "Duplicate student ID in this file.";
    seen.add(r.studentId);
  }
  return { rows, tooMany: data.length > MAX_IMPORT_ROWS };
}
