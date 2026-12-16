import { ActionForm } from "@/components/shared/action-form";
import { InlineAction } from "@/components/shared/inline-action";
import { SubmitButton } from "@/components/shared/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createCategoryAction, deleteCategoryAction, updateCategoryAction } from "../actions";

export function CategoryManager({
  courseId, categories, weightTotal,
}: { courseId: string; categories: { id: string; name: string; weight: number }[]; weightTotal: number }) {
  return (
    <div className="space-y-3">
      {categories.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No categories yet, so every graded item counts equally by points. Add categories (for example Quizzes 30%, Assignments 40%, Exam 30%) to weight them.
        </p>
      ) : (
        <>
          <ul className="divide-y rounded-md border bg-background">
            {categories.map((c) => (
              <li key={c.id} className="flex flex-wrap items-start gap-2 px-3 py-2">
                <ActionForm action={updateCategoryAction} className="flex flex-1 flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={c.id} />
                  <Input name="name" defaultValue={c.name} aria-label={`Name of ${c.name}`} required maxLength={40} className="min-w-40 flex-1" />
                  <Input name="weight" type="number" min={0} max={100} defaultValue={c.weight} aria-label={`Weight of ${c.name}`} required className="w-24" />
                  <span className="text-sm text-muted-foreground">%</span>
                  <SubmitButton size="sm" variant="outline" pendingText="…">Save</SubmitButton>
                </ActionForm>
                <InlineAction action={deleteCategoryAction} fields={{ id: c.id }} variant="destructive"
                  confirm={`Delete "${c.name}"? Its assignments and quizzes will stop counting toward the grade until you re-categorize them.`}>
                  Delete
                </InlineAction>
              </li>
            ))}
          </ul>
          <p className={`text-sm ${weightTotal === 100 ? "text-muted-foreground" : "text-amber-700"}`} role={weightTotal === 100 ? undefined : "status"}>
            Weights total {weightTotal}%{weightTotal === 100 ? "." : ". They'll be scaled proportionally, but they normally add up to 100%."}
          </p>
        </>
      )}

      <ActionForm action={createCategoryAction} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="courseId" value={courseId} />
        <div className="space-y-2">
          <Label htmlFor="cat-name">Category name</Label>
          <Input id="cat-name" name="name" required maxLength={40} placeholder="e.g. Written work" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="cat-weight">Weight (%)</Label>
          <Input id="cat-weight" name="weight" type="number" min={0} max={100} required className="w-28" />
        </div>
        <SubmitButton pendingText="Adding…">Add category</SubmitButton>
      </ActionForm>
    </div>
  );
}
