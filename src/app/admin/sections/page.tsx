import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SectionForm } from "@/features/sections/components/section-form";
import { TermManager } from "@/features/sections/components/term-manager";
import { listTermsAndSections } from "@/features/sections/service";
import { listInstructors } from "@/features/users/service";
import { requireRole } from "@/lib/session";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default async function AdminSectionsPage({ searchParams }: { searchParams: Promise<{ term?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireRole("ADMIN");
  const { terms, selected, sections } = await listTermsAndSections(ctx, sp.term);
  const advisers = await listInstructors(ctx);

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader title="Sections" description="Terms, classes, and which courses each class takes." />

        <details className="rounded-lg border bg-background" open={terms.length === 0}>
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium">Terms (school years or semesters)</summary>
          <div className="p-4 pt-0"><TermManager terms={terms} /></div>
        </details>

        {selected && (
          <>
            <nav className="flex flex-wrap gap-2" aria-label="Terms">
              {terms.map((t) => (
                <Link
                  key={t.id} href={`/admin/sections?term=${t.id}`}
                  aria-current={t.id === selected.id ? "page" : undefined}
                  className={`rounded-full border px-3 py-1 text-sm ${t.id === selected.id ? "bg-primary text-primary-foreground" : "bg-background hover:bg-muted"}`}
                >
                  {t.name}{t.isCurrent && " ★"}
                </Link>
              ))}
            </nav>

            <Card>
              <CardHeader><CardTitle className="text-base">Add a section to {selected.name}</CardTitle></CardHeader>
              <CardContent><SectionForm advisers={advisers} termId={selected.id} /></CardContent>
            </Card>

            {sections.length === 0 ? (
              <EmptyState title="No sections in this term yet" description="Add one above, then add students and assign courses." />
            ) : (
              <div className="overflow-x-auto rounded-lg border bg-background">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Section</TableHead><TableHead>Grade level</TableHead><TableHead>Adviser</TableHead>
                      <TableHead className="text-right">Students</TableHead><TableHead className="text-right">Courses</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sections.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell><Link href={`/admin/sections/${s.id}`} className="font-medium hover:underline">{s.name}</Link></TableCell>
                        <TableCell>{s.gradeLevel ?? "–"}</TableCell>
                        <TableCell>{s.adviser?.name ?? "–"}</TableCell>
                        <TableCell className="text-right">{s._count.members}</TableCell>
                        <TableCell className="text-right">{s._count.courses}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
            {selected.isCurrent ? <Badge>This is the current term</Badge> : null}
          </>
        )}
      </div>
    </AppShell>
  );
}
