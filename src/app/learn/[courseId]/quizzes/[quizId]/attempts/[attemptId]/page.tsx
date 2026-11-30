import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getAttemptResult } from "@/features/quizzes/service";
import { orNotFound } from "@/lib/page-guard";
import { requireRole } from "@/lib/session";

export default async function AttemptResultPage({
  params,
}: {
  params: Promise<{ courseId: string; quizId: string; attemptId: string }>;
}) {
  const { courseId, quizId, attemptId } = await params;
  const ctx = await requireRole("STUDENT");
  const { attempt, rows } = await orNotFound(getAttemptResult(ctx, courseId, quizId, attemptId));

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader
          title="Quiz results"
          description={attempt.quiz.title}
          actions={
            <>
              <Button asChild variant="outline" size="sm"><Link href={`/learn/${courseId}/quizzes/${quizId}`}>Quiz page</Link></Button>
              <Button asChild size="sm"><Link href={`/learn/${courseId}`}>Continue course</Link></Button>
            </>
          }
        />

        <div className="flex items-center gap-4 rounded-lg border bg-background p-5">
          <p className="text-4xl font-semibold tracking-tight">{attempt.score}%</p>
          <div>
            <Badge variant={attempt.passed ? "default" : "destructive"}>{attempt.passed ? "Passed" : "Not passed"}</Badge>
            <p className="mt-1 text-sm text-muted-foreground">Passing score: {attempt.quiz.passingScore}%</p>
          </div>
        </div>

        <ol className="space-y-3">
          {rows.map((r, i) => {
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
      </div>
    </AppShell>
  );
}
