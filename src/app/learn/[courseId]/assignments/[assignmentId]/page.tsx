import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { ActionForm } from "@/components/shared/action-form";
import { PageHeader } from "@/components/shared/page-header";
import { SubmitButton } from "@/components/shared/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitAssignmentAction } from "@/features/assignments/actions";
import { getAssignmentPage } from "@/features/assignments/service";
import { LearningSidebar } from "@/features/learning/components/learning-sidebar";
import { LessonContent } from "@/features/learning/components/lesson-content";
import { formatDateTimeIn } from "@/lib/datetime";
import { formatBytes } from "@/lib/format";
import { orNotFound } from "@/lib/page-guard";
import { requireRole } from "@/lib/session";
import { MATERIAL_EXTS } from "@/lib/storage/validate";

export default async function StudentAssignmentPage({ params }: { params: Promise<{ courseId: string; assignmentId: string }> }) {
  const { courseId, assignmentId } = await params;
  const ctx = await requireRole("STUDENT", "INSTRUCTOR", "ADMIN");
  const v = await orNotFound(getAssignmentPage(ctx, courseId, assignmentId));
  const a = v.assignment;
  const s = v.submission;
  const isStudent = v.access.mode === "student";

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-6xl">
        <PageHeader
          title={a.title}
          description={v.access.outline.title}
          actions={<Button asChild variant="outline" size="sm"><Link href={`/learn/${courseId}`}>Back to course</Link></Button>}
        />
        <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <LearningSidebar courseId={courseId} access={v.access} activeAssignmentId={assignmentId} />

          <section className="space-y-6">
            <div className="rounded-lg border bg-background p-5 space-y-3">
              <p className="text-sm text-muted-foreground">
                {a.maxPoints} points · {a.dueAt ? `Due ${formatDateTimeIn(a.dueAt, v.tz)}` : "No deadline"}
                {a.dueAt && v.pastDue && " (past due)"}
                {!a.allowLate && " · late submissions not accepted"}
              </p>
              {a.instructions ? <LessonContent markdown={a.instructions} /> : <p className="text-sm text-muted-foreground">No instructions provided.</p>}
              {!isStudent && (
                <p className="text-sm text-amber-900">Preview mode: submissions aren&apos;t accepted here. <Link className="underline" href={`/instructor/courses/${courseId}/assignments/${assignmentId}`}>Manage this assignment</Link></p>
              )}
            </div>

            {isStudent && s && (
              <div className="rounded-lg border bg-background p-5 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">Your submission</h2>
                  {s.gradedAt ? <Badge>Graded</Badge> : <Badge variant="secondary">Submitted</Badge>}
                  {s.isLate && <Badge variant="outline">Late</Badge>}
                  <span className="text-xs text-muted-foreground">{formatDateTimeIn(s.submittedAt, v.tz)}</span>
                </div>
                {s.text && <p className="whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-sm">{s.text}</p>}
                {s.fileKey && (
                  <p className="text-sm">
                    <a className="underline" href={`/api/files/${s.fileKey}`}>{s.fileName}</a>{" "}
                    <span className="text-xs text-muted-foreground">({formatBytes(s.fileSize ?? 0)})</span>
                  </p>
                )}
                {s.gradedAt && (
                  <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
                    <p className="font-semibold">{s.score} / {a.maxPoints}</p>
                    {s.feedback && <p className="mt-1 whitespace-pre-wrap">{s.feedback}</p>}
                  </div>
                )}
              </div>
            )}

            {isStudent && v.canSubmit && (
              <ActionForm action={submitAssignmentAction} className="space-y-3 rounded-lg border bg-background p-5">
                <h2 className="font-semibold">{s ? "Resubmit" : "Submit your work"}</h2>
                <input type="hidden" name="courseId" value={courseId} />
                <input type="hidden" name="assignmentId" value={assignmentId} />
                <div className="space-y-2">
                  <Label htmlFor="text">Your answer</Label>
                  <Textarea id="text" name="text" rows={8} defaultValue={s?.text ?? ""} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="file">File (optional)</Label>
                  <Input id="file" name="file" type="file" accept={MATERIAL_EXTS.map((e) => `.${e}`).join(",")} />
                  <p className="text-xs text-muted-foreground">Up to 20 MB.{s?.fileKey ? " Choosing a new file replaces the current one." : ""} You can resubmit until it&apos;s graded.</p>
                </div>
                <SubmitButton pendingText="Submitting…">{s ? "Resubmit" : "Submit"}</SubmitButton>
              </ActionForm>
            )}
            {isStudent && !v.canSubmit && !v.locked && (
              <p role="status" className="rounded-lg border bg-background p-5 text-sm">Submissions are closed for this assignment.</p>
            )}
            {isStudent && v.locked && (
              <p className="text-sm text-muted-foreground">This work has been graded, so it can&apos;t be changed. Ask your teacher if you need to resubmit.</p>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
