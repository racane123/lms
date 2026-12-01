import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { ActionForm } from "@/components/shared/action-form";
import { PageHeader } from "@/components/shared/page-header";
import { ProgressBar } from "@/components/shared/progress-bar";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { setLessonCompletionAction } from "@/features/learning/actions";
import { LearningSidebar } from "@/features/learning/components/learning-sidebar";
import { LessonContent } from "@/features/learning/components/lesson-content";
import { ResumeTracker } from "@/features/learning/components/resume-tracker";
import { getLessonView } from "@/features/learning/service";
import { orNotFound } from "@/lib/page-guard";
import { requireRole } from "@/lib/session";
import { toEmbedUrl } from "@/lib/video";
import { formatBytes } from "@/lib/format"


export default async function LessonPage({ params }: { params: Promise<{ courseId: string; lessonId: string }> }) {
  const { courseId, lessonId } = await params;
  const ctx = await requireRole("STUDENT", "INSTRUCTOR", "ADMIN");
  const v = await orNotFound(getLessonView(ctx, courseId, lessonId));
  const embed = v.lesson.videoUrl ? toEmbedUrl(v.lesson.videoUrl) : null;
  const isStudent = v.mode === "student";

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-6xl">
        <PageHeader
          title={v.outline.title}
          actions={
            <Button asChild variant="outline" size="sm">
              <Link href={isStudent ? "/dashboard" : `/instructor/courses/${courseId}`}>{isStudent ? "Back to dashboard" : "Back to editor"}</Link>
            </Button>
          }
        />
        {!isStudent && (
          <p className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Preview mode: progress isn&apos;t tracked and quizzes can&apos;t be taken.
          </p>
        )}
        {isStudent && (
          <div className="mb-6 space-y-1">
            <ProgressBar value={v.progress.percent} label="Course progress" />
            <p className="text-xs text-muted-foreground">
              {v.progress.completed} of {v.progress.total} lessons completed ({v.progress.percent}%)
            </p>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <LearningSidebar courseId={courseId} access={v} activeLessonId={lessonId} />

          <article className="space-y-6 rounded-lg border bg-background p-6">
            <h2 className="text-xl font-semibold tracking-tight">{v.lesson.title}</h2>

            {v.lesson.videoUrl && (
              embed ? (
                <iframe
                  src={embed} title={v.lesson.title} loading="lazy" allowFullScreen
                  allow="encrypted-media; picture-in-picture; fullscreen"
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="aspect-video w-full rounded-lg border"
                />
              ) : (
                <p className="text-sm text-muted-foreground">The video link for this lesson isn&apos;t valid.</p>
              )
            )}
            {v.lesson.type === "VIDEO" && !v.lesson.videoUrl && (
              <p className="text-sm text-muted-foreground">The instructor hasn&apos;t added the video for this lesson yet.</p>
            )}

            {v.lesson.content
              ? <LessonContent markdown={v.lesson.content} />
              : !v.lesson.videoUrl && <p className="text-sm text-muted-foreground">This lesson has no content yet.</p>}
            {v.lesson.materials.length > 0 && (
              <section aria-labelledby="resources">
                <h3 id="resources" className="mb-2 text-sm font-semibold">Resources</h3>
                <ul className="space-y-1 text-sm">
                  {v.lesson.materials.map((m) => (
                    <li key={m.id}>
                      <a href={`/api/files/${m.fileKey}`} className="underline">{m.fileName}</a>{" "}
                      <span className="text-xs text-muted-foreground">({formatBytes(m.sizeBytes)})</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <div className="flex gap-2">
                {v.prevId && <Button asChild variant="outline" size="sm"><Link href={`/learn/${courseId}/lessons/${v.prevId}`}>← Previous</Link></Button>}
                {v.nextId && <Button asChild variant="outline" size="sm"><Link href={`/learn/${courseId}/lessons/${v.nextId}`}>Next →</Link></Button>}
              </div>

              {isStudent && (
                <ActionForm action={setLessonCompletionAction} className="flex flex-col items-end">
                  <input type="hidden" name="courseId" value={courseId} />
                  <input type="hidden" name="lessonId" value={lessonId} />
                  {v.isCompleted ? (
                    <>
                      <input type="hidden" name="completed" value="false" />
                      <SubmitButton variant="outline" pendingText="Updating…">✓ Completed. Mark as not done</SubmitButton>
                    </>
                  ) : (
                    <>
                      <input type="hidden" name="completed" value="true" />
                      <input type="hidden" name="advance" value={v.nextId ? "true" : "false"} />
                      <SubmitButton pendingText="Saving…">{v.nextId ? "Mark complete & continue" : "Mark complete"}</SubmitButton>
                    </>
                  )}
                </ActionForm>
              )}
            </div>
          </article>
        </div>
      </div>
      {isStudent && <ResumeTracker courseId={courseId} lessonId={lessonId} />}
    </AppShell>
  );
}
