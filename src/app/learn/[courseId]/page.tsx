import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { resolveStartLesson } from "@/features/learning/service";
import { orNotFound } from "@/lib/page-guard";
import { requireRole } from "@/lib/session";

export default async function LearnEntryPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const ctx = await requireRole("STUDENT", "INSTRUCTOR", "ADMIN");
  const start = await orNotFound(resolveStartLesson(ctx, courseId));
  if (start.lessonId) redirect(`/learn/${courseId}/lessons/${start.lessonId}`);

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-2xl">
        <PageHeader title={start.title} />
        <EmptyState title="No lessons yet" description="The instructor hasn't added any lessons to this course." />
      </div>
    </AppShell>
  );
}
