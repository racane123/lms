import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { ProgressBar } from "@/components/shared/progress-bar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getStudentProgress } from "@/features/dashboard/service";
import { requireRole } from "@/lib/session";

type Item = Awaited<ReturnType<typeof getStudentProgress>>[number];

function CourseRow({ i, cta }: { i: Item; cta: string }) {
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-4 p-4">
        <div className="min-w-0 flex-1 space-y-2">
          <Link href={`/courses/${i.course.slug}`} className="font-medium hover:underline">{i.course.title}</Link>
          <ProgressBar value={i.progress.percent} label={`${i.course.title} progress`} />
          <p className="text-xs text-muted-foreground">{i.progress.completed} of {i.progress.total} lessons ({i.progress.percent}%)</p>
        </div>
        <Button asChild size="sm"><Link href={`/learn/${i.course.id}`}>{cta}</Link></Button>
      </CardContent>
    </Card>
  );
}

export default async function MyLearningPage() {
  const ctx = await requireRole("STUDENT");
  const items = await getStudentProgress(ctx);
  const done = items.filter((i) => i.progress.total > 0 && i.progress.percent === 100);
  const active = items.filter((i) => !done.includes(i));

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-4xl space-y-8">
        <PageHeader title="My learning" description="Everything you're enrolled in." />
        {items.length === 0 && (
          <EmptyState title="You haven't enrolled in any courses yet" action={<Button asChild><Link href="/courses">Browse courses</Link></Button>} />
        )}
        {active.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">In progress</h2>
            {active.map((i) => <CourseRow key={i.id} i={i} cta={i.progress.completed === 0 ? "Start" : "Continue"} />)}
          </section>
        )}
        {done.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Completed</h2>
            {done.map((i) => <CourseRow key={i.id} i={i} cta="Review" />)}
          </section>
        )}
      </div>
    </AppShell>
  );
}
