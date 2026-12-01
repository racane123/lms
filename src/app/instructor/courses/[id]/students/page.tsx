import { AppShell } from "@/components/layout/app-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { ProgressBar } from "@/components/shared/progress-bar";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getInstructorStudents } from "@/features/dashboard/service";
import { formatDate } from "@/lib/format";
import { requireRole } from "@/lib/session";
import {displayEmail} from "@/lib/student-id";

export default async function InstructorStudentsPage() {
  const ctx = await requireRole("INSTRUCTOR", "ADMIN");
  const rows = await getInstructorStudents(ctx);

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-6xl">
        <PageHeader title="Student performance" description="Progress and quiz results across your courses." />
        {rows.length === 0 ? (
          <EmptyState title="No students yet" description="Students show up here once they enroll in your published courses." />
        ) : (
          <div className="overflow-x-auto rounded-lg border bg-background">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead><TableHead>Course</TableHead>
                  <TableHead className="w-48">Progress</TableHead><TableHead>Quiz avg</TableHead>
                  <TableHead>Status</TableHead><TableHead>Enrolled</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <div className="font-medium">{r.user.name}</div>
                      <div className="text-xs text-muted-foreground">{displayEmail(r.user.email)}</div>
                    </TableCell>
                    <TableCell>{r.course.title}</TableCell>
                    <TableCell>
                      <ProgressBar value={r.progress.percent} label={`${r.user.name} progress in ${r.course.title}`} />
                      <span className="text-xs text-muted-foreground">{r.progress.completed}/{r.progress.total} lessons</span>
                    </TableCell>
                    <TableCell>{r.quizAvg === null ? "–" : `${r.quizAvg}% (${r.quizAttempts})`}</TableCell>
                    <TableCell><Badge variant="secondary">{r.status.toLowerCase()}</Badge></TableCell>
                    <TableCell>{formatDate(r.enrolledAt)}</TableCell>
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
