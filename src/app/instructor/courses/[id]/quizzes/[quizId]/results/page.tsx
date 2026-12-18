import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getQuizResults } from "@/features/quizzes/service";
import { formatDate } from "@/lib/format";
import { orNotFound } from "@/lib/page-guard";
import { requireRole } from "@/lib/session";
import {displayEmail} from "@/lib/student-id";

export default async function QuizResultsPage({ params }: { params: Promise<{ id: string; quizId: string }> }) {
  const { id, quizId } = await params;
  const ctx = await requireRole("INSTRUCTOR", "ADMIN");
  const { quiz, attempts, summary, questionStats } = await orNotFound(getQuizResults(ctx, quizId));
  if (quiz.courseId !== id) notFound();

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader
          title="Quiz results"
          description={quiz.title}
          actions={<Button asChild variant="outline" size="sm"><Link href={`/instructor/courses/${id}/quizzes/${quizId}`}>Back to quiz</Link></Button>}
        />

        <div className="grid grid-cols-3 gap-4">
          <StatCard label="Attempts" value={summary.attempts} />
          <StatCard label="Average score" value={`${summary.avgScore}%`} />
          <StatCard label="Pass rate" value={`${summary.passRate}%`} />
        </div>

        {attempts.length === 0 ? (
          <EmptyState title="No attempts yet" description="Results appear here once students submit the quiz." />
        ) : (
          <>
            <section>
              <h2 className="mb-2 text-lg font-semibold">By question</h2>
              <div className="overflow-x-auto rounded-lg border bg-background">
                <Table>
                  <TableHeader><TableRow><TableHead>Question</TableHead><TableHead className="text-right">Answers</TableHead><TableHead className="text-right">% correct</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {questionStats.map((q) => (
                      <TableRow key={q.id}>
                        <TableCell className="max-w-md truncate">{q.prompt}</TableCell>
                        <TableCell className="text-right">{q.total}</TableCell>
                        <TableCell className="text-right">{q.percentCorrect === null ? "–" : `${q.percentCorrect}%`}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </section>

            <section>
              <h2 className="mb-2 text-lg font-semibold">All attempts</h2>
              <div className="overflow-x-auto rounded-lg border bg-background">
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Score</TableHead><TableHead>Result</TableHead><TableHead>Submitted</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {attempts.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell>
                          <div className="font-medium">{a.user.name}</div>
                          <div className="text-xs text-muted-foreground">{displayEmail(a.user.email)}</div>
                        </TableCell>
                        <TableCell>{a.score}%</TableCell>
                        <TableCell>
                          <Badge variant={a.passed ? "default" : "destructive"}>
                            {a.passed ? "Passed" : "Not passed"}
                          </Badge>

                          {a.timedOut && (
                            <Badge variant="outline" className="ml-1">
                              Timed out
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>{a.submittedAt && formatDate(a.submittedAt)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
