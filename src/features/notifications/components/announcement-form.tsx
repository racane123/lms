import { ActionForm } from "@/components/shared/action-form";
import { SubmitButton } from "@/components/shared/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { sendAnnouncementAction } from "../actions";

export function AnnouncementForm({ courseId }: { courseId: string }) {
  return (
    <ActionForm action={sendAnnouncementAction} className="space-y-3">
      <input type="hidden" name="courseId" value={courseId} />
      <div className="space-y-2">
        <Label htmlFor="ann-title">Title</Label>
        <Input id="ann-title" name="title" required maxLength={100} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="ann-body">Message (optional)</Label>
        <Textarea id="ann-body" name="body" rows={3} maxLength={1000} />
      </div>
      <SubmitButton pendingText="Sending…" confirm="Send this announcement to every enrolled student?">Send announcement</SubmitButton>
    </ActionForm>
  );
}
