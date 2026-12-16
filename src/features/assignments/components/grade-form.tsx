import { ActionForm } from "@/components/shared/action-form";
import { SubmitButton } from "@/components/shared/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { gradeSubmissionAction } from "../actions";

export function GradeForm({
  submissionId, maxPoints, score, feedback,
}: { submissionId: string; maxPoints: number; score: number | null; feedback: string | null }) {
  return (
    <ActionForm action={gradeSubmissionAction} className="space-y-3">
      <input type="hidden" name="submissionId" value={submissionId} />
      <div className="space-y-2">
        <Label htmlFor={`score-${submissionId}`}>Score (out of {maxPoints})</Label>
        <Input id={`score-${submissionId}`} name="score" type="number" step="0.01" min={0} max={maxPoints} defaultValue={score ?? ""} className="w-32" />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`fb-${submissionId}`}>Feedback</Label>
        <Textarea id={`fb-${submissionId}`} name="feedback" rows={3} defaultValue={feedback ?? ""} />
      </div>
      <SubmitButton pendingText="Saving…">Save grade</SubmitButton>
      <p className="text-xs text-muted-foreground">Leave the score blank to return the work ungraded so the student can resubmit.</p>
    </ActionForm>
  );
}
