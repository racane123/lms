import { ActionForm } from "@/components/shared/action-form";
import { NativeSelect } from "@/components/shared/native-select";
import { SubmitButton } from "@/components/shared/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createAssignmentAction, updateAssignmentAction } from "../actions";

type Props = {
  categories: { id: string; name: string }[];
  timezone: string;
  courseId?: string; // when creating
  assignment?: {
    id: string; title: string; instructions: string | null; dueLocal: string;
    maxPoints: number; categoryId: string | null; allowLate: boolean;
  };
};

export function AssignmentForm({ categories, timezone, courseId, assignment }: Props) {
  const uid = assignment?.id ?? "new";
  return (
    <ActionForm action={assignment ? updateAssignmentAction : createAssignmentAction} className="space-y-4">
      {assignment ? <input type="hidden" name="id" value={assignment.id} /> : <input type="hidden" name="courseId" value={courseId} />}
      <div className="space-y-2">
        <Label htmlFor={`title-${uid}`}>Title</Label>
        <Input id={`title-${uid}`} name="title" defaultValue={assignment?.title} required maxLength={150} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`ins-${uid}`}>Instructions</Label>
        <Textarea id={`ins-${uid}`} name="instructions" rows={5} defaultValue={assignment?.instructions ?? ""} />
        <p className="text-xs text-muted-foreground">Markdown is supported.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor={`due-${uid}`}>Due date and time</Label>
          <Input id={`due-${uid}`} name="dueAt" type="datetime-local" defaultValue={assignment?.dueLocal ?? ""} />
          <p className="text-xs text-muted-foreground">{timezone} time. Leave blank for no deadline.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`pts-${uid}`}>Points</Label>
          <Input id={`pts-${uid}`} name="maxPoints" type="number" min={1} max={1000} defaultValue={assignment?.maxPoints ?? 100} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`cat-${uid}`}>Category</Label>
          <NativeSelect id={`cat-${uid}`} name="categoryId" defaultValue={assignment?.categoryId ?? ""} className="w-full">
            <option value="">No category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </NativeSelect>
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="allowLate" defaultChecked={assignment?.allowLate ?? true} />
        Allow late submissions (they`re marked late)
      </label>
      <SubmitButton>{assignment ? "Save changes" : "Create assignment"}</SubmitButton>
    </ActionForm>
  );
}
