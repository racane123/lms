import { ActionForm } from "@/components/shared/action-form";
import { SubmitButton } from "@/components/shared/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { addQuestionAction, updateQuestionAction } from "../actions";

type Props = {
  quizId: string;
  question?: { id: string; prompt: string; points: number; options: { text: string; isCorrect: boolean }[] };
};

export function QuestionForm({ quizId, question }: Props) {
  const slots = [0, 1, 2, 3].map((i) => question?.options[i]);
  const uid = question?.id ?? "new";
  return (
    <ActionForm action={question ? updateQuestionAction : addQuestionAction} className="space-y-3">
      <input type="hidden" name="quizId" value={quizId} />
      {question && <input type="hidden" name="id" value={question.id} />}
      <div className="space-y-2">
        <Label htmlFor={`prompt-${uid}`}>Question</Label>
        <Textarea id={`prompt-${uid}`} name="prompt" rows={2} defaultValue={question?.prompt} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`points-${uid}`}>Points</Label>
        <Input id={`points-${uid}`} name="points" type="number" min={1} max={100} defaultValue={question?.points ?? 1} className="w-24" required />
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Answer options. Select the correct one.</legend>
        {slots.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              type="radio" name="correct" value={String(i + 1)} defaultChecked={o?.isCorrect}
              aria-label={`Option ${i + 1} is the correct answer`} required
            />
            <Input name={`option${i + 1}`} defaultValue={o?.text} placeholder={`Option ${i + 1}${i < 2 ? "" : " (optional)"}`} aria-label={`Option ${i + 1} text`} />
          </div>
        ))}
      </fieldset>
      <SubmitButton>{question ? "Save question" : "Add question"}</SubmitButton>
    </ActionForm>
  );
}
