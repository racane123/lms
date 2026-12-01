import { AppShell } from "@/components/layout/app-shell";
import { BarChart } from "@/components/shared/bar-chart";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getPlatformAnalytics } from "@/features/analytics/service";
import { requireRole } from "@/lib/session";

export default async function AdminAnalyticsPage() {
  const ctx = await requireRole("ADMIN");
  const a = await getPlatformAnalytics(ctx);

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader title="Analytics" description="Last 30 days (UTC)." />

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="New enrollments" value={a.totals.enrollments} />
          <StatCard label="New sign-ups" value={a.totals.signups} />
          <StatCard label="Lessons completed" value={a.totals.lessonsDone} />
          <StatCard label="Quiz pass rate" value={`${a.quiz.passRate}%`} hint={`${a.quiz.attempts} attempts · avg ${a.quiz.avgScore}%`} />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-base">Enrollments per day</CardTitle></CardHeader>
            <CardContent><BarChart data={a.enrollmentSeries} label="Enrollments per day" /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Sign-ups per day</CardTitle></CardHeader>
            <CardContent><BarChart data={a.signupSeries} label="Sign-ups per day" /></CardContent>
          </Card>
        </div>

        <section>
          <h2 className="mb-2 text-lg font-semibold">Top courses</h2>
          <div className="overflow-x-auto rounded-lg border bg-background">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Course</TableHead><TableHead className="text-right">Enrolled</TableHead>
                  <TableHead className="text-right">Completed</TableHead><TableHead className="text-right">Completion rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {a.courseStats.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.title}</TableCell>
                    <TableCell className="text-right">{c.enrollments}</TableCell>
                    <TableCell className="text-right">{c.completed}</TableCell>
                    <TableCell className="text-right">{c.rate === null ? "–" : `${c.rate}%`}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
