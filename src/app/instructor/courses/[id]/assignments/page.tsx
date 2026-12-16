import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { AssignmentForm } from "@/features/assignments/components/assignment-form";
import { listCourseAssignments } from "@/features/assignments/service";
import { listCategories } from "@/features/gradebook/service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTimeIn } from "@/lib/datetime";
import { orNotFound } from "@/lib/page-guard";
import { requireRole } from "@/lib/session";

export default async function CourseAssignmentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireRole("INSTRUCTOR", "ADMIN");
  const { course, assignments, tz } = await orNotFound(listCourseAssignments(ctx, id));
  const categories = await listCategories(ctx, id);

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader
          title="Assignments"
          description={course.title}
          actions={
            <>
              <Button asChild variant="outline" size="sm"><Link href={`/instructor/courses/${id}/gradebook`}>Gradebook</Link></Button>
              <Button asChild variant="outline" size="sm"><Link href={`/instructor/courses/${id}`}>Back to course</Link></Button>
            </>
          }
        />

        {assignments.length === 0 ? (
          <EmptyState title="No assignments yet" description="Create one below. Students only see it once you publish it." />
        ) : (
          <div className="overflow-x-auto rounded-lg border bg-background">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead><TableHead>Category</TableHead><TableHead>Due</TableHead>
                  <TableHead className="text-right">Points</TableHead><TableHead className="text-right">Submissions</TableHead><TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell><Link href={`/instructor/courses/${id}/assignments/${a.id}`} className="font-medium hover:underline">{a.title}</Link></TableCell>
                    <TableCell>{a.category?.name ?? <span className="text-muted-foreground">None</span>}</TableCell>
                    <TableCell>{a.dueAt ? formatDateTimeIn(a.dueAt, tz) : "–"}</TableCell>
                    <TableCell className="text-right">{a.maxPoints}</TableCell>
                    <TableCell className="text-right">{a._count.submissions}</TableCell>
                    <TableCell><Badge variant={a.isPublished ? "default" : "secondary"}>{a.isPublished ? "Published" : "Draft"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <Card>
          <CardHeader><CardTitle className="text-base">New assignment</CardTitle></CardHeader>
          <CardContent><AssignmentForm courseId={id} categories={categories} timezone={tz} /></CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
