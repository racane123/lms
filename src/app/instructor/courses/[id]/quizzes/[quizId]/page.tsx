import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { InlineAction } from "@/components/shared/inline-action";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deleteQuestionAction, deleteQuizAction, setQuizPublishedAction } from "@/features/quizzes/actions";
import { QuestionForm } from "@/features/quizzes/components/question-form";
import { QuizForm } from "@/features/quizzes/components/quiz-form";
import { getQuizForEdit } from "@/features/quizzes/service";
import { orNotFound } from "@/lib/page-guard";
import { requireRole } from "@/lib/session";
import { utcToZonedLocal } from "@/lib/datetime";
import { getOrganizationTimezone } from "@/lib/tenant";

export default async function QuizEditorPage({ params }: { params: Promise<{ id: string; quizId: string }> }) {
  const { id, quizId } = await params;
  const ctx = await requireRole("INSTRUCTOR", "ADMIN");
  const quiz = await orNotFound(getQuizForEdit(ctx, quizId));
  if (quiz.courseId !== id) notFound();
  const locked = quiz._count.attempts > 0;
  const tz = await getOrganizationTimezone(ctx.organizationId);

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-5xl">
        <PageHeader
          title={quiz.title}
          description={`${quiz.questions.length} questions · ${quiz._count.attempts} attempts`}
          actions={
            <>
              <Badge variant={quiz.isPublished ? "default" : "secondary"}>{quiz.isPublished ? "Published" : "Draft"}</Badge>
              <Button asChild variant="outline" size="sm"><Link href={`/instructor/courses/${id}/quizzes/${quizId}/results`}>Results</Link></Button>
              <Button asChild variant="outline" size="sm"><Link href={`/instructor/courses/${id}/quizzes`}>All quizzes</Link></Button>
            </>
          }
        />

        {locked && (
          <p className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Students have already attempted this quiz, so questions are locked to keep past results accurate.
            You can still change settings and publish or unpublish it.
          </p>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <h2 className="text-lg font-semibold">Questions</h2>
            {quiz.questions.length === 0 && <p className="text-sm text-muted-foreground">No questions yet. Add the first one below.</p>}

            {quiz.questions.map((q, i) => (
              <Card key={q.id}>
                <CardContent className="space-y-2 p-4">
                  <p className="text-sm font-medium">{i + 1}. {q.prompt} <span className="text-xs font-normal text-muted-foreground">({q.points} pt{q.points > 1 ? "s" : ""})</span></p>
                  <ul className="space-y-0.5 text-sm">
                    {q.options.map((o) => (
                      <li key={o.id} className={o.isCorrect ? "font-medium text-emerald-700" : "text-muted-foreground"}>
                        {o.isCorrect ? "✓" : "○"} {o.text}
                      </li>
                    ))}
                  </ul>
                  {!locked && (
                    <details className="pt-2">
                      <summary className="cursor-pointer text-sm underline">Edit question</summary>
                      <div className="mt-3 space-y-3">
                        <QuestionForm quizId={quizId} question={{ id: q.id, prompt: q.prompt, points: q.points, options: q.options }} />
                        <InlineAction action={deleteQuestionAction} fields={{ id: q.id }} variant="destructive" confirm="Delete this question?">Delete question</InlineAction>
                      </div>
                    </details>
                  )}
                </CardContent>
              </Card>
            ))}

            {!locked && (
              <Card>
                <CardHeader><CardTitle className="text-base">Add a question</CardTitle></CardHeader>
                <CardContent><QuestionForm quizId={quizId} /></CardContent>
              </Card>
            )}
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader><CardTitle className="text-base">Settings</CardTitle></CardHeader>
              <CardContent>
                <QuizForm
                  timezone={tz}
                  categories={categories}
                  quiz={{
                    id: quiz.id, title: quiz.title, description: quiz.description, passingScore: quiz.passingScore,
                    maxAttempts: quiz.maxAttempts, categoryId: quiz.categoryId, timeLimitMinutes: quiz.timeLimitMinutes,
                    shuffleQuestions: quiz.shuffleQuestions, shuffleOptions: quiz.shuffleOptions,
                    opensLocal: quiz.opensAt ? utcToZonedLocal(quiz.opensAt, tz) : "",
                    closesLocal: quiz.closesAt ? utcToZonedLocal(quiz.closesAt, tz) : "",
                    revealAnswers: quiz.revealAnswers,
                  }}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base">Visibility</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-muted-foreground">Only published quizzes are visible to enrolled students.</p>
                {quiz.isPublished ? (
                  <InlineAction action={setQuizPublishedAction} fields={{ id: quiz.id, published: "false" }} variant="outline">Unpublish</InlineAction>
                ) : (
                  <InlineAction action={setQuizPublishedAction} fields={{ id: quiz.id, published: "true" }} variant="default">Publish</InlineAction>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base text-destructive">Danger zone</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-muted-foreground">Quizzes with attempts can&apos;t be deleted. Unpublish them instead.</p>
                <InlineAction action={deleteQuizAction} fields={{ id: quiz.id }} variant="destructive" confirm="Delete this quiz and all its questions?">Delete quiz</InlineAction>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
