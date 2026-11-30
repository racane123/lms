import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { ActionForm } from "@/components/shared/action-form";
import { PageHeader } from "@/components/shared/page-header";
import { SubmitButton } from "@/components/shared/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LearningSidebar } from "@/features/learning/components/learning-sidebar";
import { submitQuizAction } from "@/features/quizzes/actions";
import { getQuizPage } from "@/features/quizzes/service";
import { formatDate } from "@/lib/format";
import { orNotFound } from "@/lib/page-guard";
import { requireRole } from "@/lib/session";

export default async function QuizPage({ params }: { params: Promise<{ courseId: string; quizId: string }> }) {
  const { courseId, quizId } = await params;
  const ctx = await requireRole("STUDENT", "INSTRUCTOR", "ADMIN");
  const v = await orNotFound(getQuizPage(ctx, courseId, quizId));
  const isStudent = v.access.mode === "student";

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-6xl">
        <PageHeader
          title={v.quiz.title}
          description={v.access.outline.title}
          actions={
            <Button asChild variant="outline" size="sm">
              <Link href={`/learn/${courseId}`}>Back to course</Link>
            </Button>
          }
        />
        <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <LearningSidebar courseId={courseId} access={v.access} activeQuizId={quizId} />

          <section className="space-y-6">
            <div className="rounded-lg border bg-background p-5">
              {v.quiz.description && <p className="mb-3 text-sm">{v.quiz.description}</p>}
              <p className="text-sm text-muted-foreground">
                Passing score: {v.quiz.passingScore}%
                {v.quiz.maxAttempts !== null && ` · Attempts allowed: ${v.quiz.maxAttempts}`}
                {isStudent && v.best !== null && ` · Best score: ${v.best}%`}
              </p>
              {!isStudent && (
                <p className="mt-3 text-sm text-amber-900">
                  Preview mode: quizzes can&apos;t be taken here.{" "}
                  <Link className="underline" href={`/instructor/courses/${courseId}/quizzes/${quizId}`}>Edit this quiz</Link>
                </p>
              )}
            </div>

            {isStudent && v.attempts.length > 0 && (
              <div className="rounded-lg border bg-background p-5">
                <h2 className="mb-2 font-semibold">Your attempts</h2>
                <ul className="divide-y text-sm">
                  {v.attempts.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                      <span>
                        <Link className="font-medium hover:underline" href={`/learn/${courseId}/quizzes/${quizId}/attempts/${a.id}`}>
                          {a.score}%
                        </Link>{" "}
                        <Badge variant={a.passed ? "default" : "destructive"}>{a.passed ? "Passed" : "Not passed"}</Badge>
                      </span>
                      <span className="text-muted-foreground">{a.submittedAt && formatDate(a.submittedAt)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {isStudent && v.remaining === 0 && (
              <p className="rounded-lg border bg-background p-5 text-sm">You&apos;ve used all of your attempts for this quiz.</p>
            )}

            {isStudent && v.questions.length > 0 && (
              <ActionForm action={submitQuizAction} className="space-y-4">
                <h2 className="font-semibold">{v.attempts.length > 0 ? "Try again" : "Take the quiz"}</h2>
                <input type="hidden" name="courseId" value={courseId} />
                <input type="hidden" name="quizId" value={quizId} />
                {v.questions.map((q, i) => (
                  <fieldset key={q.id} className="rounded-lg border bg-background p-4">
                    <legend className="px-1 text-sm font-medium">
                      {i + 1}. {q.prompt} <span className="text-xs font-normal text-muted-foreground">({q.points} pt{q.points > 1 ? "s" : ""})</span>
                    </legend>
                    {q.options.map((o) => (
                      <label key={o.id} className="flex cursor-pointer items-center gap-2 py-1 text-sm">
                        <input type="radio" name={`q_${q.id}`} value={o.id} required />
                        {o.text}
                      </label>
                    ))}
                  </fieldset>
                ))}
                <SubmitButton pendingText="Submitting…" confirm="Submit your answers?">Submit quiz</SubmitButton>
              </ActionForm>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
