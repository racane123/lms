import ExcelJS from "exceljs";
import { getGradebook } from "@/features/gradebook/service";
import { NotFoundError } from "@/lib/errors";
import { ForbiddenError } from "@/lib/permissions";
import { getContext } from "@/lib/session";
import { displayEmail } from "@/lib/student-id";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getContext();
  if (!ctx) return new Response("Not found", { status: 404 });

  let g;
  try {
    g = await getGradebook(ctx, id); // same teacher/admin authorization as the page
  } catch (e) {
    if (e instanceof NotFoundError || e instanceof ForbiddenError) return new Response("Not found", { status: 404 });
    throw e;
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Gradebook");
  const catName = new Map(g.categories.map((c) => [c.id, c.name]));

  ws.addRow([
    "Student ID / email", "Name",
    ...g.items.map((it) => `${it.title} (/${it.max})${it.categoryId ? ` [${catName.get(it.categoryId)}]` : ""}`),
    ...g.categories.map((c) => `${c.name} ${c.weight}% (%)`),
    "Course grade (%)",
  ]);
  for (const r of g.rows) {
    ws.addRow([
      r.student.studentId ?? displayEmail(r.student.email),
      r.student.name,
      // Missing counts as 0 in the grade; ungraded cells stay blank so teachers can see what's outstanding.
      ...r.cells.map((c) => (c.earned !== null ? c.earned : c.status === "missing" ? 0 : "")),
      ...g.categories.map((c) => r.grade.categories.get(c.id)?.percent ?? ""),
      r.grade.percent ?? "",
    ]);
  }
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).alignment = { wrapText: true, vertical: "bottom" };
  ws.columns.forEach((col, i) => { col.width = i < 2 ? 22 : 16; });
  ws.views = [{ state: "frozen", xSplit: 2, ySplit: 1 }];

  const buffer = await wb.xlsx.writeBuffer();
  const safe = g.course.slug.replace(/[^a-z0-9-]/gi, "_");
  return new Response(new Uint8Array(buffer as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="gradebook-${safe}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
