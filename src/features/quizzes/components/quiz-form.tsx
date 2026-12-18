import { ActionForm } from "@/components/shared/action-form";
import { NativeSelect } from "@/components/shared/native-select";
import { SubmitButton } from "@/components/shared/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createQuizAction, updateQuizAction } from "../actions";

type Props = {
  timezone: string;
  courseId?: string; // when creating
  categories?: { id: string; name: string }[];
  quiz?: {
    id: string; title: string; description: string | null; passingScore: number; maxAttempts: number | null;
    categoryId: string | null; timeLimitMinutes: number | null; shuffleQuestions: boolean; shuffleOptions: boolean;
    opensLocal: string; closesLocal: string; revealAnswers: "NEVER" | "AFTER_SUBMIT" | "AFTER_CLOSE";
  };
};

export function QuizForm({ timezone, courseId, categories, quiz }: Props) {
  const uid = quiz?.id ?? "new";
  return (
    <ActionForm action={quiz ? updateQuizAction : createQuizAction} className="space-y-4">
      {quiz ? <input type="hidden" name="id" value={quiz.id} /> : <input type="hidden" name="courseId" value={courseId} />}
      <div className="space-y-2">
        <Label htmlFor={`title-${uid}`}>Title</Label>
        <Input id={`title-${uid}`} name="title" defaultValue={quiz?.title} required maxLength={120} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`desc-${uid}`}>Description (optional)</Label>
        <Textarea id={`desc-${uid}`} name="description" rows={3} defaultValue={quiz?.description ?? ""} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`pass-${uid}`}>Passing score (%)</Label>
          <Input id={`pass-${uid}`} name="passingScore" type="number" min={1} max={100} defaultValue={quiz?.passingScore ?? 70} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`att-${uid}`}>Attempt limit (blank = unlimited)</Label>
          <Input id={`att-${uid}`} name="maxAttempts" type="number" min={1} max={50} defaultValue={quiz?.maxAttempts ?? ""} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`time-${uid}`}>Time limit in minutes (blank = none)</Label>
          <Input id={`time-${uid}`} name="timeLimitMinutes" type="number" min={1} max={600} defaultValue={quiz?.timeLimitMinutes ?? ""} />
        </div>
        {categories && categories.length > 0 && (
          <div className="space-y-2">
            <Label htmlFor={`qcat-${uid}`}>Grade category</Label>
            <NativeSelect id={`qcat-${uid}`} name="categoryId" defaultValue={quiz?.categoryId ?? ""} className="w-full">
              <option value="">No category (not counted)</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor={`opens-${uid}`}>Opens (optional)</Label>
          <Input id={`opens-${uid}`} name="opensAt" type="datetime-local" defaultValue={quiz?.opensLocal ?? ""} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`closes-${uid}`}>Closes (optional)</Label>
          <Input id={`closes-${uid}`} name="closesAt" type="datetime-local" defaultValue={quiz?.closesLocal ?? ""} />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Times are in {timezone} time.</p>

      <div className="space-y-2">
        <Label htmlFor={`reveal-${uid}`}>Show correct answers</Label>
        <NativeSelect id={`reveal-${uid}`} name="revealAnswers" defaultValue={quiz?.revealAnswers ?? "AFTER_SUBMIT"} className="w-full">
          <option value="AFTER_SUBMIT">Right after submitting (score and correct answers)</option>
          <option value="AFTER_CLOSE">After the quiz closes (score only until then)</option>
          <option value="NEVER">Never (score only)</option>
        </NativeSelect>
      </div>

      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="shuffleQuestions" defaultChecked={quiz?.shuffleQuestions ?? false} /> Shuffle question order
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="shuffleOptions" defaultChecked={quiz?.shuffleOptions ?? false} /> Shuffle answer options
        </label>
      </div>
      <SubmitButton>{quiz ? "Save settings" : "Create quiz"}</SubmitButton>
    </ActionForm>
  );
}
