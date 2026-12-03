import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ImportForm } from "@/features/accounts/components/import-form";
import { requireRole } from "@/lib/session";

export default async function ImportStudentsPage() {
  const ctx = await requireRole("ADMIN");
  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader
          title="Import students"
          description="Create student accounts in bulk from a spreadsheet."
          actions={<Button asChild variant="outline" size="sm" className="print:hidden"><Link href="/admin/users">Back to users</Link></Button>}
        />
        <Card className="print:hidden">
          <CardContent className="space-y-2 p-5 text-sm">
            <p>Save your class list as a <strong>CSV</strong> file with two columns:</p>
            <pre className="rounded-md bg-muted p-3 text-xs">{`student_id,name,section\n2024001234,Juan Dela Cruz,Grade 11 – A\n2024001235,Maria Santos,Grade 11 – A`}</pre>
            <p className="text-muted-foreground">The section column is optional. Sections must already exist in the current term. Existing students listed with a section are placed into it.</p>
          </CardContent>
        </Card>
        <ImportForm />
      </div>
    </AppShell>
  );
}
