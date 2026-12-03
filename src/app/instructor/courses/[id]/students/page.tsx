import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { ActionForm } from "@/components/shared/action-form";
import { EmptyState } from "@/components/shared/empty-state";
import { InlineAction } from "@/components/shared/inline-action";
import { PageHeader } from "@/components/shared/page-header";
import { ProgressBar } from "@/components/shared/progress-bar";
import { SubmitButton } from "@/components/shared/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { resetPasswordAction } from "@/features/accounts/actions";
import { addStudentAction, removeStudentAction } from "@/features/enrollments/actions";
import { listCourseStudents } from "@/features/enrollments/service";
import { formatDate } from "@/lib/format";
import { orNotFound } from "@/lib/page-guard";
import { requireRole } from "@/lib/session";
import { displayEmail } from "@/lib/student-id";

const sourceLabel = { SELF: "Self-enrolled", SECTION: "Via section", MANUAL: "Added by staff" } as const;

export default async function CourseStudentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireRole("INSTRUCTOR", "ADMIN");
  const { course, rows } = await orNotFound(listCourseStudents(ctx, id));

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader
          title="Enrolled students"
          description={`${course.title} · ${rows.length} students`}
          actions={<Button asChild variant="outline" size="sm"><Link href={`/instructor/courses/${id}`}>Back to course</Link></Button>}
        />

        <ActionForm action={addStudentAction} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="courseId" value={id} />
          <div className="space-y-2">
            <Label htmlFor="login">Add a student by ID or email</Label>
            <Input id="login" name="login" required className="min-w-64" autoComplete="off" />
          </div>
          <SubmitButton pendingText="Adding…">Add student</SubmitButton>
        </ActionForm>

        {rows.length === 0 ? (
          <EmptyState title="No students yet" description="Assign this course to a section, or add students above." />
        ) : (
          <div className="overflow-x-auto rounded-lg border bg-background">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead><TableHead>Enrolled</TableHead>
                  <TableHead className="w-56">Progress</TableHead><TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <div className="font-medium">{r.user.name}</div>
                      <div className="text-xs text-muted-foreground">{r.user.studentId ? `ID ${r.user.studentId}` : displayEmail(r.user.email)}</div>
                    </TableCell>
                    <TableCell>
                      {formatDate(r.enrolledAt)}
                      <div className="text-xs text-muted-foreground">{sourceLabel[r.source]}</div>
                    </TableCell>
                    <TableCell>
                      <ProgressBar value={r.progress.percent} label={`${r.user.name} progress`} />
                      <span className="text-xs text-muted-foreground">{r.progress.completed}/{r.progress.total} lessons</span>
                    </TableCell>
                    <TableCell><Badge variant="secondary">{r.status.toLowerCase()}</Badge></TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap items-start justify-end gap-1">
                        <InlineAction action={resetPasswordAction} fields={{ id: r.user.id }} variant="outline"
                          confirm={`Reset the password for ${r.user.name}? Their current password will stop working.`}>
                          Reset password
                        </InlineAction>
                        {r.source !== "SECTION" && (
                          <InlineAction action={removeStudentAction} fields={{ id: r.id }} variant="outline"
                            confirm={`Remove ${r.user.name} from this course?`}>
                            Remove
                          </InlineAction>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
