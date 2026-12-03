import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { ActionForm } from "@/components/shared/action-form";
import { EmptyState } from "@/components/shared/empty-state";
import { InlineAction } from "@/components/shared/inline-action";
import { NativeSelect } from "@/components/shared/native-select";
import { PageHeader } from "@/components/shared/page-header";
import { SubmitButton } from "@/components/shared/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  addMembersAction, assignCourseAction, deleteSectionAction, moveMemberAction, removeMemberAction, unassignCourseAction,
} from "@/features/sections/actions";
import { SectionForm } from "@/features/sections/components/section-form";
import { getSectionDetail } from "@/features/sections/service";
import { listInstructors } from "@/features/users/service";
import { orNotFound } from "@/lib/page-guard";
import { requireRole } from "@/lib/session";
import { displayEmail } from "@/lib/student-id";

export default async function SectionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireRole("ADMIN");
  const { section, otherSections, assignableCourses } = await orNotFound(getSectionDetail(ctx, id));
  const advisers = await listInstructors(ctx);

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader
          title={section.name}
          description={`${section.term.name} · ${section.members.length} students`}
          actions={<Button asChild variant="outline" size="sm"><Link href={`/admin/sections?term=${section.termId}`}>All sections</Link></Button>}
        />

        <Card>
          <CardHeader><CardTitle className="text-base">Details</CardTitle></CardHeader>
          <CardContent>
            <SectionForm advisers={advisers} section={{ id: section.id, name: section.name, gradeLevel: section.gradeLevel, adviserId: section.adviserId }} />
          </CardContent>
        </Card>

        <section className="space-y-3" aria-labelledby="courses-h">
          <h2 id="courses-h" className="text-lg font-semibold">Courses</h2>
          {section.courses.length === 0 ? (
            <p className="text-sm text-muted-foreground">No courses assigned yet.</p>
          ) : (
            <ul className="divide-y rounded-lg border bg-background">
              {section.courses.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm">
                  <span>
                    <Link href={`/instructor/courses/${c.course.id}`} className="font-medium hover:underline">{c.course.title}</Link>{" "}
                    <span className="text-xs text-muted-foreground">{c.course.instructor.name}</span>{" "}
                    {c.course.status !== "PUBLISHED" && <Badge variant="secondary">{c.course.status.toLowerCase()}</Badge>}
                  </span>
                  <InlineAction action={unassignCourseAction} fields={{ courseId: c.course.id, sectionId: section.id }} variant="outline"
                    confirm={`Unassign ${c.course.title}? Students enrolled through this section will be withdrawn.`}>
                    Unassign
                  </InlineAction>
                </li>
              ))}
            </ul>
          )}
          {assignableCourses.length > 0 && (
            <ActionForm action={assignCourseAction} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="sectionId" value={section.id} />
              <div className="space-y-2">
                <Label htmlFor="assign-course">Course</Label>
                <NativeSelect id="assign-course" name="courseId" className="min-w-64">
                  {assignableCourses.map((c) => (
                    <option key={c.id} value={c.id}>{c.title} ({c.instructor.name}{c.status === "DRAFT" ? ", draft" : ""})</option>
                  ))}
                </NativeSelect>
              </div>
              <SubmitButton pendingText="Assigning…">Assign course</SubmitButton>
            </ActionForm>
          )}
          <p className="text-xs text-muted-foreground">Students are enrolled automatically once the course is published. Draft courses enroll them on publish.</p>
        </section>

        <section className="space-y-3" aria-labelledby="students-h">
          <h2 id="students-h" className="text-lg font-semibold">Students</h2>
          {section.members.length === 0 ? (
            <EmptyState title="No students in this section" description="Add them below, or import a CSV with a section column." />
          ) : (
            <div className="overflow-x-auto rounded-lg border bg-background">
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Student</TableHead><TableHead>Move to</TableHead><TableHead className="text-right">Remove</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {section.members.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell>
                        <div className="font-medium">{m.user.name}{!m.user.isActive && <Badge variant="destructive" className="ml-2">Deactivated</Badge>}</div>
                        <div className="text-xs text-muted-foreground">{m.user.studentId ? `ID ${m.user.studentId}` : displayEmail(m.user.email)}</div>
                      </TableCell>
                      <TableCell>
                        {otherSections.length > 0 ? (
                          <ActionForm action={moveMemberAction} className="flex items-center gap-2">
                            <input type="hidden" name="sectionId" value={section.id} />
                            <input type="hidden" name="userId" value={m.user.id} />
                            <NativeSelect name="toSectionId" aria-label={`Move ${m.user.name} to`}>
                              {otherSections.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                            </NativeSelect>
                            <SubmitButton size="sm" variant="outline" pendingText="…">Move</SubmitButton>
                          </ActionForm>
                        ) : <span className="text-xs text-muted-foreground">No other sections</span>}
                      </TableCell>
                      <TableCell className="text-right">
                        <InlineAction action={removeMemberAction} fields={{ sectionId: section.id, userId: m.user.id }} variant="outline"
                          confirm={`Remove ${m.user.name} from ${section.name}? They'll be withdrawn from this section's courses.`}>
                          Remove
                        </InlineAction>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <ActionForm action={addMembersAction} className="space-y-2">
            <input type="hidden" name="sectionId" value={section.id} />
            <Label htmlFor="ids">Student IDs</Label>
            <Textarea id="ids" name="ids" rows={4} placeholder="One per line, or separated by commas" />
            <SubmitButton pendingText="Adding…">Add students</SubmitButton>
          </ActionForm>
        </section>

        <Card>
          <CardHeader><CardTitle className="text-base text-destructive">Danger zone</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">A section can be deleted once it has no students and no courses.</p>
            <InlineAction action={deleteSectionAction} fields={{ id: section.id }} variant="destructive" confirm="Delete this section?">Delete section</InlineAction>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
