import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { InlineAction } from "@/components/shared/inline-action";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deleteAssignmentAction, setAssignmentPublishedAction } from "@/features/assignments/actions";
import { AssignmentForm } from "@/features/assignments/components/assignment-form";
import { GradeForm } from "@/features/assignments/components/grade-form";
import { getAssignmentWorkspace } from "@/features/assignments/service";
import { listCategories } from "@/features/gradebook/service";
import { formatBytes } from "@/lib/format";
import { formatDateTimeIn, utcToZonedLocal } from "@/lib/datetime";
import { orNotFound } from "@/lib/page-guard";
import { requireRole } from "@/lib/session";
import { displayEmail } from "@/lib/student-id";

export default async function AssignmentWorkspacePage({ params }: { params: Promise<{ id: string; assignmentId: string }> }) {
  const { id, assignmentId } = await params;
  const ctx = await requireRole("INSTRUCTOR", "ADMIN");
  const { assignment: a, roster, tz } = await orNotFound(getAssignmentWorkspace(ctx, assignmentId));
  if (a.courseId !== id) notFound();
  const categories = await listCategories(ctx, id);

  const submitted = roster.filter((r) => r.submission).length;
  const graded = roster.filter((r) => r.submission?.gradedAt).length;

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader
          title={a.title}
          description={`${a.maxPoints} points${a.dueAt ? ` · due ${formatDateTimeIn(a.dueAt, tz)}` : ""} · ${submitted}/${roster.length} submitted · ${graded} graded`}
          actions={
            <>
              <Badge variant={a.isPublished ? "default" : "secondary"}>{a.isPublished ? "Published" : "Draft"}</Badge>
              {a.isPublished ? (
                <InlineAction action={setAssignmentPublishedAction} fields={{ id: a.id, published: "false" }} variant="outline" confirm="Unpublish? Students will no longer see it.">Unpublish</InlineAction>
              ) : (
                <InlineAction action={setAssignmentPublishedAction} fields={{ id: a.id, published: "true" }} variant="default">Publish</InlineAction>
              )}
              <Button asChild variant="outline" size="sm"><Link href={`/instructor/courses/${id}/assignments`}>All assignments</Link></Button>
            </>
          }
        />

        <section aria-labelledby="subs-h" className="space-y-3">
          <h2 id="subs-h" className="text-lg font-semibold">Submissions</h2>
          {roster.length === 0 && <p className="text-sm text-muted-foreground">No students are enrolled yet.</p>}
          {roster.map(({ user, submission: s }) => {
            const overdue = !s && a.dueAt !== null && a.dueAt < new Date();
            return (
              <details key={user.id} className="rounded-lg border bg-background">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <span>
                    <span className="font-medium">{user.name}</span>{" "}
                    <span className="text-xs text-muted-foreground">{user.studentId ? `ID ${user.studentId}` : displayEmail(user.email)}</span>
                  </span>
                  <span className="flex items-center gap-2 text-sm">
                    {s?.gradedAt ? <Badge>Graded {s.score} / {a.maxPoints}</Badge>
                      : s ? <Badge variant="secondary">Submitted</Badge>
                      : overdue ? <Badge variant="destructive">Missing</Badge>
                      : <span className="text-muted-foreground">Not submitted</span>}
                    {s?.isLate && <Badge variant="outline">Late</Badge>}
                    {s && <span className="text-xs text-muted-foreground">{formatDateTimeIn(s.submittedAt, tz)}</span>}
                  </span>
                </summary>
                {s && (
                  <div className="space-y-4 border-t px-4 py-4">
                    {s.text && <p className="whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-sm">{s.text}</p>}
                    {s.fileKey && (
                      <p className="text-sm">
                        Attachment: <a className="underline" href={`/api/files/${s.fileKey}`}>{s.fileName}</a>{" "}
                        <span className="text-xs text-muted-foreground">({formatBytes(s.fileSize ?? 0)})</span>
                      </p>
                    )}
                    <GradeForm submissionId={s.id} maxPoints={a.maxPoints} score={s.score} feedback={s.feedback} />
                  </div>
                )}
              </details>
            );
          })}
        </section>

        <Card>
          <CardHeader><CardTitle className="text-base">Details</CardTitle></CardHeader>
          <CardContent>
            <AssignmentForm
              categories={categories} timezone={tz}
              assignment={{
                id: a.id, title: a.title, instructions: a.instructions, maxPoints: a.maxPoints,
                categoryId: a.categoryId, allowLate: a.allowLate, dueLocal: a.dueAt ? utcToZonedLocal(a.dueAt, tz) : "",
              }}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base text-destructive">Danger zone</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">Assignments with submissions can&apos;t be deleted. Unpublish them instead.</p>
            <InlineAction action={deleteAssignmentAction} fields={{ id: a.id }} variant="destructive" confirm="Delete this assignment?">Delete assignment</InlineAction>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
