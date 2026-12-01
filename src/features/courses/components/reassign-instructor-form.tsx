import { ActionForm } from "@/components/shared/action-form";
import { NativeSelect } from "@/components/shared/native-select";
import { SubmitButton } from "@/components/shared/submit-button";
import { reassignInstructorAction } from "../actions";

export function ReassignInstructorForm({
  courseId, currentId, instructors,
}: { courseId: string; currentId: string; instructors: { id: string; name: string; role: string }[] }) {
  return (
    <ActionForm action={reassignInstructorAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={courseId} />
      <NativeSelect name="instructorId" defaultValue={currentId} aria-label="Instructor" className="min-w-40 flex-1">
        {instructors.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.role.toLowerCase()})</option>)}
      </NativeSelect>
      <SubmitButton size="sm">Reassign</SubmitButton>
    </ActionForm>
  );
}
