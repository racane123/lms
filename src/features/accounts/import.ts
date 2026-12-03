import { parseCsv } from "@/lib/csv";
import { isValidStudentId, normalizeStudentId } from "@/lib/student-id";

export type ParsedRow = { line: number; studentId: string; name: string; section?: string; problem?: string };

export const MAX_IMPORT_ROWS = 1000;
const ID_HEADERS = ["student_id", "studentid", "student id", "id", "lrn"];
const NAME_HEADERS = ["name", "full_name", "fullname", "full name", "student_name", "student name"];
const SECTION_HEADERS = ["section", "section_name", "section name", "class"];

/** Header row (student_id,name[,section]) in any order, or, without one, columns 1 and 2 = ID and name. */
export function parseStudentCsv(text: string): { rows: ParsedRow[]; tooMany: boolean } {
  const table = parseCsv(text);
  const norm = (s: string) => s.trim().toLowerCase();
  let idCol = 0, nameCol = 1, sectionCol = -1, start = 0;

  if (table.length) {
    const header = table[0].map(norm);
    const i = header.findIndex((h) => ID_HEADERS.includes(h));
    const n = header.findIndex((h) => NAME_HEADERS.includes(h));
    if (i >= 0 && n >= 0) {
      idCol = i; nameCol = n; start = 1;
      sectionCol = header.findIndex((h) => SECTION_HEADERS.includes(h));
    }
  }

  const data = table.slice(start);
  const rows: ParsedRow[] = data.slice(0, MAX_IMPORT_ROWS).map((r, k) => {
    const studentId = normalizeStudentId(r[idCol] ?? "");
    const name = (r[nameCol] ?? "").trim().replace(/\s+/g, " ");
    const section = sectionCol >= 0 ? (r[sectionCol] ?? "").trim().replace(/\s+/g, " ") || undefined : undefined;
    let problem: string | undefined;
    if (!isValidStudentId(studentId)) problem = "Student ID must be 3–30 letters, numbers, dots, dashes or underscores.";
    else if (name.length < 2 || name.length > 80) problem = "Name must be 2–80 characters.";
    else if (section && section.length > 60) problem = "Section name is too long.";
    return { line: k + start + 1, studentId, name, section, problem };
  });

  const seen = new Set<string>();
  for (const r of rows) {
    if (r.problem) continue;
    if (seen.has(r.studentId)) r.problem = "Duplicate student ID in this file.";
    seen.add(r.studentId);
  }
  return { rows, tooMany: data.length > MAX_IMPORT_ROWS };
}
