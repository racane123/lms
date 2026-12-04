import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { CourseForm } from "@/features/courses/components/course-form";
import { listCategories } from "@/features/courses/service";
import { requireRole } from "@/lib/session";

export default async function NewCoursePage() {
  const ctx = await requireRole("INSTRUCTOR", "ADMIN");
  const categories = await listCategories(ctx.organizationId);
  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-2xl">
        <PageHeader title="New course" description="Start with the basics. You'll add modules and lessons next." />
        <Card><CardContent className="p-6"><CourseForm categories={categories} /></CardContent></Card>
      </div>
    </AppShell>
  );
}
