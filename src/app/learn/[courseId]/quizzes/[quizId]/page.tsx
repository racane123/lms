import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { ActionForm } from "@/components/shared/action-form";
import { PageHeader } from "@/components/shared/page-header";
import { SubmitButton } from "@/components/shared/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LearningSidebar } from "@/features/learning/components/learning-sidebar";
import { startQuizAction, submitQuizAction } from "@/features/quizzes/actions";
import { QuizTimer } from "@/features/quizzes/components/quiz-timer";
import { getQuizPage } from "@/features/quizzes/service";
import { formatDateTimeIn } from "@/lib/datetime";
import { orNotFound } from "@/lib/page-guard";
import { requireRole } from "@/lib/session";

export default async function QuizPage({ params }: { params: Promise<{ courseId: string; quizId: string }> }) {
  const { courseId, quizId } = await params;
  const ctx = await requireRole("STUDENT", "INSTRUCTOR", "ADMIN");
  const v = await orNotFound(getQuizPage(ctx, courseId, quizId));
  const isStudent = v.access.mode === "student";
  const q = v.quiz;

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-6xl">
        <PageHeader
          title={q.title}
          description={v.access.outline.title}
          actions={<Button asChild variant="outline" size="sm"><Link href={`/learn/${courseId}`}>Back to course</Link></Button>}
        />
        <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <LearningSidebar courseId={courseId} access={v.access} activeQuizId={quizId} />

          <section className="space-y-6">
            <div className="rounded-lg border bg-background p-5">
              {q.description && <p className="mb-3 text-sm">{q.description}</p>}
              <ul className="space-y-1 text-sm text-muted-foreground">
                <li>Passing score: {q.passingScore}%</li>
                {q.timeLimitMinutes && <li>Time limit: {q.timeLimitMinutes} minutes (starts when you press Start)</li>}
                {q.maxAttempts !== null && <li>Attempts allowed: {q.maxAttempts}{isStudent && v.remaining !== null && ` (${v.remaining} left)`}</li>}
                {q.opensAt && <li>Opens: {formatDateTimeIn(q.opensAt, v.tz)}</li>}
                {q.closesAt && <li>Closes: {formatDateTimeIn(q.closesAt, v.tz)}</li>}
                {isStudent && v.best !== null && <li>Best score: {v.best}%</li>}
              </ul>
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
                      <span className="flex flex-wrap items-center gap-2">
                        <Link className="font-medium hover:underline" href={`/learn/${courseId}/quizzes/${quizId}/attempts/${a.id}`}>{a.score}%</Link>
                        <Badge variant={a.passed ? "default" : "destructive"}>{a.passed ? "Passed" : "Not passed"}</Badge>
                        {a.timedOut && <Badge variant="outline">Timed out</Badge>}
                      </span>
                      <span className="text-muted-foreground">{a.submittedAt && formatDateTimeIn(a.submittedAt, v.tz)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* An attempt is in progress: show the questions (and the countdown, if timed). */}
            {isStudent && v.current && (
              <ActionForm action={submitQuizAction} className="space-y-4">
                <h2 className="font-semibold">Quiz in progress</h2>
                {v.current.deadlineMs !== null && <QuizTimer deadlineMs={v.current.deadlineMs} serverNowMs={v.current.serverNowMs} />}
                <input type="hidden" name="courseId" value={courseId} />
                <input type="hidden" name="quizId" value={quizId} />
                <input type="hidden" name="attemptId" value={v.current.id} />
                {v.questions.map((question, i) => (
                  <fieldset key={question.id} className="rounded-lg border bg-background p-4">
                    <legend className="px-1 text-sm font-medium">
                      {i + 1}. {question.prompt} <span className="text-xs font-normal text-muted-foreground">({question.points} pt{question.points > 1 ? "s" : ""})</span>
                    </legend>
                    {question.options.map((o) => (
                      <label key={o.id} className="flex cursor-pointer items-center gap-2 py-1 text-sm">
                        <input type="radio" name={`q_${question.id}`} value={o.id} />
                        {o.text}
                      </label>
                    ))}
                  </fieldset>
                ))}
                <SubmitButton pendingText="Submitting…" confirm="Submit your answers? Unanswered questions count as wrong.">Submit quiz</SubmitButton>
              </ActionForm>
            )}

            {/* No attempt in progress. */}
            {isStudent && !v.current && v.canStart && (
              <ActionForm action={startQuizAction} className="rounded-lg border bg-background p-5">
                <input type="hidden" name="courseId" value={courseId} />
                <input type="hidden" name="quizId" value={quizId} />
                <SubmitButton
                  pendingText="Starting…"
                  confirm={q.timeLimitMinutes ? `You'll have ${q.timeLimitMinutes} minutes once you start, and the clock keeps running if you leave. Start now?` : undefined}
                >
                  Start quiz
                </SubmitButton>
              </ActionForm>
            )}
            {isStudent && !v.current && v.availability === "upcoming" && q.opensAt && (
              <p role="status" className="rounded-lg border bg-background p-5 text-sm">This quiz opens {formatDateTimeIn(q.opensAt, v.tz)}.</p>
            )}
            {isStudent && !v.current && v.availability === "closed" && (
              <p role="status" className="rounded-lg border bg-background p-5 text-sm">This quiz is closed.</p>
            )}
            {isStudent && !v.current && v.availability === "open" && v.remaining === 0 && (
              <p role="status" className="rounded-lg border bg-background p-5 text-sm">You&apos;ve used all of your attempts for this quiz.</p>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
