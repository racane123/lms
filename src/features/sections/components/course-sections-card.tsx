import { ActionForm } from "@/components/shared/action-form";
import { InlineAction } from "@/components/shared/inline-action";
import { NativeSelect } from "@/components/shared/native-select";
import { SubmitButton } from "@/components/shared/submit-button";
import { assignCourseAction, unassignCourseAction } from "../actions";

type Props = {
  courseId: string;
  termName: string | null;
  assigned: { sectionId: string; name: string; term: string; members: number }[];
  available: { id: string; name: string }[];
};

export function CourseSectionsCard({ courseId, termName, assigned, available }: Props) {
  return (
    <div className="space-y-3">
      {assigned.length === 0 ? (
        <p className="text-sm text-muted-foreground">Not assigned to any section yet.</p>
      ) : (
        <ul className="divide-y rounded-md border">
          {assigned.map((s) => (
            <li key={s.sectionId} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
              <span>{s.name} <span className="text-xs text-muted-foreground">({s.term} · {s.members} students)</span></span>
              <InlineAction action={unassignCourseAction} fields={{ courseId, sectionId: s.sectionId }} variant="outline"
                confirm={`Unassign ${s.name}? Students enrolled through this section will be withdrawn from the course.`}>
                Unassign
              </InlineAction>
            </li>
          ))}
        </ul>
      )}

      {!termName ? (
        <p className="text-xs text-muted-foreground">No current term is set. An administrator needs to create one under Sections.</p>
      ) : available.length === 0 ? (
        <p className="text-xs text-muted-foreground">No more sections available in {termName}.</p>
      ) : (
        <ActionForm action={assignCourseAction} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="courseId" value={courseId} />
          <NativeSelect name="sectionId" aria-label="Add a section" className="min-w-40 flex-1">
            {available.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </NativeSelect>
          <SubmitButton size="sm" pendingText="Assigning…">Assign section</SubmitButton>
        </ActionForm>
      )}
      <p className="text-xs text-muted-foreground">Students in assigned sections are enrolled automatically once the course is published.</p>
    </div>
  );
}
