import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { ProgressBar } from "@/components/shared/progress-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getStudentProgress } from "@/features/dashboard/service";
import { requireRole } from "@/lib/session";

export default async function ProgressPage() {
  const ctx = await requireRole("STUDENT");
  const items = await getStudentProgress(ctx);

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-4xl space-y-4">
        <PageHeader title="Learning progress" description="Lessons and quiz results for each course." />
        {items.length === 0 ? (
          <EmptyState title="Nothing to show yet" description="Enroll in a course to start tracking progress." action={<Button asChild><Link href="/courses">Browse courses</Link></Button>} />
        ) : items.map((i) => (
          <Card key={i.id}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between gap-2 text-base">
                <Link href={`/learn/${i.course.id}`} className="hover:underline">{i.course.title}</Link>
                <span className="text-sm font-normal text-muted-foreground">{i.progress.percent}%</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <ProgressBar value={i.progress.percent} label={`${i.course.title} progress`} />
              <p className="text-xs text-muted-foreground">{i.progress.completed} of {i.progress.total} lessons completed</p>
              {i.quizzes.length > 0 ? (
                <ul className="divide-y rounded-md border text-sm">
                  {i.quizzes.map((q) => (
                    <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                      <Link href={`/learn/${i.course.id}/quizzes/${q.id}`} className="font-medium hover:underline">{q.title}</Link>
                      <span className="flex items-center gap-2 text-muted-foreground">
                        {q.attempts === 0 ? "Not attempted" : `Best ${q.best}% · ${q.attempts} attempt${q.attempts > 1 ? "s" : ""}`}
                        {q.attempts > 0 && <Badge variant={q.passed ? "default" : "destructive"}>{q.passed ? "Passed" : `Needs ${q.passingScore}%`}</Badge>}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">This course has no quizzes.</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
