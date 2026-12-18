import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { QuizForm } from "@/features/quizzes/components/quiz-form";
import { listCourseQuizzes } from "@/features/quizzes/service";
import { orNotFound } from "@/lib/page-guard";
import { requireRole } from "@/lib/session";
import { getOrganizationTimezone } from "@/lib/tenant";

export default async function CourseQuizzesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireRole("INSTRUCTOR", "ADMIN");
  const { course, quizzes } = await orNotFound(listCourseQuizzes(ctx, id));
  const tz = await getOrganizationTimezone(ctx.organizationId);

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader
          title="Quizzes"
          description={course.title}
          actions={<Button asChild variant="outline" size="sm"><Link href={`/instructor/courses/${id}`}>Back to course</Link></Button>}
        />

        {quizzes.length === 0 ? (
          <EmptyState title="No quizzes yet" description="Create a quiz below, then add multiple-choice questions." />
        ) : (
          <div className="space-y-3">
            {quizzes.map((q) => (
              <Card key={q.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <Link href={`/instructor/courses/${id}/quizzes/${q.id}`} className="font-medium hover:underline">{q.title}</Link>
                    <p className="text-xs text-muted-foreground">{q._count.questions} questions · {q._count.attempts} attempts</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={q.isPublished ? "default" : "secondary"}>{q.isPublished ? "Published" : "Draft"}</Badge>
                    <Button asChild variant="outline" size="sm"><Link href={`/instructor/courses/${id}/quizzes/${q.id}/results`}>Results</Link></Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Card>
          <CardHeader><CardTitle className="text-base">New quiz</CardTitle></CardHeader>
          <CardContent><QuizForm courseId={id} categories={categories} timezone={tz}/></CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
