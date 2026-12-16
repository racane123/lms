import Link from "next/link";
import type { LearningAccess } from "../service";

export function LearningSidebar({
  courseId, access, activeLessonId, activeQuizId,
}: {
  courseId: string; access: LearningAccess; activeLessonId?: string; activeQuizId?: string;activeAssignmentId?: string;
}) {
  const link = (active: boolean) =>
    `flex items-start gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted ${active ? "bg-muted font-medium" : ""}`;

  return (
    <nav aria-label="Course outline" className="max-h-72 space-y-4 overflow-y-auto rounded-lg border bg-background p-3 lg:max-h-none">
      {access.outline.modules.map((m) => (
        <div key={m.id}>
          <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{m.title}</p>
          <ul>
            {m.lessons.map((l) => {
              const done = access.completedIds.has(l.id);
              return (
                <li key={l.id}>
                  <Link href={`/learn/${courseId}/lessons/${l.id}`} className={link(l.id === activeLessonId)} aria-current={l.id === activeLessonId ? "page" : undefined}>
                    <span aria-label={done ? "Completed" : "Not completed"} className={done ? "text-emerald-600" : "text-muted-foreground"}>
                      {done ? "✓" : "○"}
                    </span>
                    <span>{l.title}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      {access.outline.quizzes.length > 0 && (
        <div>
          <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Quizzes</p>
          <ul>
            {access.outline.quizzes.map((q) => {
              const passed = q.attempts.some((a) => a.passed);
              return (
                <li key={q.id}>
                  <Link href={`/learn/${courseId}/quizzes/${q.id}`} className={link(q.id === activeQuizId)} aria-current={q.id === activeQuizId ? "page" : undefined}>
                    <span aria-label={passed ? "Passed" : "Not passed"} className={passed ? "text-emerald-600" : "text-muted-foreground"}>
                      {passed ? "✓" : "?"}
                    </span>
                    <span>{q.title}{!q.isPublished && " (draft)"}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {access.outline.assignments.length > 0 && (
        <div>
          <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Assignments</p>
          <ul>
            {access.outline.assignments.map((a) => {
              const sub = a.submissions[0];
              const mark = sub?.gradedAt ? "✓" : sub ? "•" : "○";
              const label = sub?.gradedAt ? "Graded" : sub ? "Submitted" : "Not submitted";
              return (
                <li key={a.id}>
                  <Link href={`/learn/${courseId}/assignments/${a.id}`} className={link(a.id === activeAssignmentId)} aria-current={a.id === activeAssignmentId ? "page" : undefined}>
                    <span aria-label={label} className={sub?.gradedAt ? "text-emerald-600" : "text-muted-foreground"}>{mark}</span>
                    <span>{a.title}{!a.isPublished && " (draft)"}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </nav>
  );
}
