import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CategoryManager } from "@/features/gradebook/components/category-manager";
import { getGradebook, type GradeCell } from "@/features/gradebook/service";
import { orNotFound } from "@/lib/page-guard";
import { requireRole } from "@/lib/session";
import { displayEmail } from "@/lib/student-id";

function Cell({ c }: { c: GradeCell }) {
  if (c.status === "graded") return <>{c.earned}</>;
  if (c.status === "submitted") return <span className="text-muted-foreground">Submitted</span>;
  if (c.status === "missing") return <span className="text-destructive">Missing</span>;
  return <span className="text-muted-foreground">–</span>;
}

export default async function GradebookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireRole("INSTRUCTOR", "ADMIN");
  const g = await orNotFound(getGradebook(ctx, id));
  const categoryName = new Map(g.categories.map((c) => [c.id, c.name]));

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-6xl space-y-6">
        <PageHeader
          title="Gradebook"
          description={g.course.title}
          actions={
            <>
              <Button asChild size="sm"><a href={`/api/courses/${id}/gradebook`}>Export to Excel</a></Button>
              <Button asChild variant="outline" size="sm"><Link href={`/instructor/courses/${id}/assignments`}>Assignments</Link></Button>
              <Button asChild variant="outline" size="sm"><Link href={`/instructor/courses/${id}`}>Back to course</Link></Button>
            </>
          }
        />

        <Card>
          <CardHeader><CardTitle className="text-base">Grade categories</CardTitle></CardHeader>
          <CardContent><CategoryManager courseId={id} categories={g.categories} weightTotal={g.weightTotal} /></CardContent>
        </Card>

        <p className="text-xs text-muted-foreground">
          Course grade = weighted category percentages, counting graded work and past-due assignments with nothing submitted (as 0).
          Quizzes count as 100 points using the best attempt. Work that isn&apos;t graded yet isn&apos;t counted.
        </p>

        {g.items.length === 0 ? (
          <EmptyState title="Nothing to grade yet" description="Publish an assignment or quiz and assign it to a category." />
        ) : g.rows.length === 0 ? (
          <EmptyState title="No students enrolled" />
        ) : (
          <div className="overflow-x-auto rounded-lg border bg-background">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>
                  <th className="sticky left-0 bg-muted px-3 py-2">Student</th>
                  {g.items.map((it) => (
                    <th key={it.key} className="min-w-28 px-3 py-2 align-bottom font-medium">
                      <div>{it.title}</div>
                      <div className="text-xs font-normal text-muted-foreground">
                        {it.kind === "quiz" ? "Quiz · " : ""}/{it.max}
                        {g.categories.length > 0 && (it.categoryId
                          ? ` · ${categoryName.get(it.categoryId)}`
                          : <Badge variant="outline" className="ml-1">Not counted</Badge>)}
                      </div>
                    </th>
                  ))}
                  {g.categories.map((c) => <th key={c.id} className="px-3 py-2 align-bottom">{c.name} <span className="text-xs font-normal text-muted-foreground">({c.weight}%)</span></th>)}
                  <th className="px-3 py-2 align-bottom">Course grade</th>
                </tr>
              </thead>
              <tbody>
                {g.rows.map((r) => (
                  <tr key={r.student.id} className="border-t">
                    <td className="sticky left-0 bg-background px-3 py-2">
                      <div className="font-medium">{r.student.name}</div>
                      <div className="text-xs text-muted-foreground">{r.student.studentId ? `ID ${r.student.studentId}` : displayEmail(r.student.email)}</div>
                    </td>
                    {r.cells.map((c, i) => <td key={g.items[i].key} className="px-3 py-2"><Cell c={c} /></td>)}
                    {g.categories.map((c) => {
                      const p = r.grade.categories.get(c.id)?.percent;
                      return <td key={c.id} className="px-3 py-2">{p === null || p === undefined ? "–" : `${p}%`}</td>;
                    })}
                    <td className="px-3 py-2 font-semibold">{r.grade.percent === null ? "–" : `${r.grade.percent}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
