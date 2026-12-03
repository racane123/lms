import { ActionForm } from "@/components/shared/action-form";
import { NativeSelect } from "@/components/shared/native-select";
import { SubmitButton } from "@/components/shared/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createSectionAction, updateSectionAction } from "../actions";

type Props = {
  advisers: { id: string; name: string }[];
  termId?: string; // when creating
  section?: { id: string; name: string; gradeLevel: string | null; adviserId: string | null };
};

export function SectionForm({ advisers, termId, section }: Props) {
  const uid = section?.id ?? "new";
  return (
    <ActionForm action={section ? updateSectionAction : createSectionAction} className="grid gap-3 sm:grid-cols-4">
      {section ? <input type="hidden" name="id" value={section.id} /> : <input type="hidden" name="termId" value={termId} />}
      <div className="space-y-2">
        <Label htmlFor={`sn-${uid}`}>Section name</Label>
        <Input id={`sn-${uid}`} name="name" defaultValue={section?.name} required maxLength={60} placeholder="e.g. Grade 11 – A" />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`gl-${uid}`}>Grade level</Label>
        <Input id={`gl-${uid}`} name="gradeLevel" defaultValue={section?.gradeLevel ?? ""} maxLength={30} placeholder="e.g. 11" />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`ad-${uid}`}>Adviser</Label>
        <NativeSelect id={`ad-${uid}`} name="adviserId" defaultValue={section?.adviserId ?? ""} className="w-full">
          <option value="">No adviser</option>
          {advisers.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </NativeSelect>
      </div>
      <div className="flex items-end">
        <SubmitButton pendingText="Saving…">{section ? "Save section" : "Add section"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
