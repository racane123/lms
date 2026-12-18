import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getAttemptResult } from "@/features/quizzes/service";
import { formatDateTimeIn } from "@/lib/datetime";
import { orNotFound } from "@/lib/page-guard";
import { requireRole } from "@/lib/session";

export default async function AttemptResultPage({
  params,
}: {
  params: Promise<{ courseId: string; quizId: string; attemptId: string }>;
}) {
  const { courseId, quizId, attemptId } = await params;
  const ctx = await requireRole("STUDENT");
  const v = await orNotFound(getAttemptResult(ctx, courseId, quizId, attemptId));
  const a = v.attempt;

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader
          title="Quiz results"
          description={a.quizTitle}
          actions={
            <>
              <Button asChild variant="outline" size="sm"><Link href={`/learn/${courseId}/quizzes/${quizId}`}>Quiz page</Link></Button>
              <Button asChild size="sm"><Link href={`/learn/${courseId}`}>Continue course</Link></Button>
            </>
          }
        />

        <div className="flex items-center gap-4 rounded-lg border bg-background p-5">
          <p className="text-4xl font-semibold tracking-tight">{a.score}%</p>
          <div className="space-y-1">
            <div className="flex flex-wrap gap-2">
              <Badge variant={a.passed ? "default" : "destructive"}>{a.passed ? "Passed" : "Not passed"}</Badge>
              {a.timedOut && <Badge variant="outline">Timed out</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">Passing score: {a.passingScore}%</p>
          </div>
        </div>

        {a.timedOut && (
          <p className="rounded-lg border bg-background p-4 text-sm">
            This attempt wasn&apos;t submitted before time ran out, so it was closed with a score of 0.
          </p>
        )}

        {v.reveal && v.rows && v.rows.length > 0 && (
          <ol className="space-y-3">
            {v.rows.map((r, i) => {
              const correct = r.question.options.find((o) => o.isCorrect);
              const chosen = r.question.options.find((o) => o.id === r.selectedOptionId);
              return (
                <li key={r.id} className="rounded-lg border bg-background p-4">
                  <p className="text-sm font-medium">{i + 1}. {r.question.prompt}</p>
                  <p className="mt-2 text-sm">
                    <span className={r.isCorrect ? "text-emerald-700" : "text-destructive"}>
                      {r.isCorrect ? "✓ Correct" : "✗ Incorrect"}
                    </span>
                    <span className="text-muted-foreground"> · Your answer: {chosen?.text ?? "No answer"}</span>
                  </p>
                  {!r.isCorrect && correct && <p className="mt-1 text-sm text-muted-foreground">Correct answer: {correct.text}</p>}
                </li>
              );
            })}
          </ol>
        )}

        {!v.reveal && !a.timedOut && (
          <p className="rounded-lg border bg-background p-4 text-sm text-muted-foreground">
            {v.policy === "AFTER_CLOSE" && v.closesAt
              ? `Correct answers aren't shown yet. They'll be available after ${formatDateTimeIn(v.closesAt, v.tz)}.`
              : "Correct answers aren't shown for this quiz."}
          </p>
        )}
      </div>
    </AppShell>
  );
}
