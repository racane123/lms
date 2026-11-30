import { ActionForm } from "@/components/shared/action-form";
import { SubmitButton } from "@/components/shared/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createQuizAction, updateQuizAction } from "../actions";

type Props = {
  courseId?: string; // when creating
  quiz?: { id: string; title: string; description: string | null; passingScore: number; maxAttempts: number | null };
};

export function QuizForm({ courseId, quiz }: Props) {
  return (
    <ActionForm action={quiz ? updateQuizAction : createQuizAction} className="space-y-4">
      {quiz ? <input type="hidden" name="id" value={quiz.id} /> : <input type="hidden" name="courseId" value={courseId} />}
      <div className="space-y-2">
        <Label htmlFor="title">Title</Label>
        <Input id="title" name="title" defaultValue={quiz?.title} required maxLength={120} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">Description (optional)</Label>
        <Textarea id="description" name="description" rows={3} defaultValue={quiz?.description ?? ""} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="passingScore">Passing score (%)</Label>
          <Input id="passingScore" name="passingScore" type="number" min={1} max={100} defaultValue={quiz?.passingScore ?? 70} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="maxAttempts">Attempt limit (blank = unlimited)</Label>
          <Input id="maxAttempts" name="maxAttempts" type="number" min={1} max={50} defaultValue={quiz?.maxAttempts ?? ""} />
        </div>
      </div>
      <SubmitButton>{quiz ? "Save settings" : "Create quiz"}</SubmitButton>
    </ActionForm>
  );
}
