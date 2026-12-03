import { ActionForm } from "@/components/shared/action-form";
import { InlineAction } from "@/components/shared/inline-action";
import { SubmitButton } from "@/components/shared/submit-button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createTermAction, deleteTermAction, renameTermAction, setCurrentTermAction } from "../actions";

type Term = { id: string; name: string; isCurrent: boolean; _count: { sections: number } };

export function TermManager({ terms }: { terms: Term[] }) {
  return (
    <div className="space-y-4">
      {terms.length === 0 ? (
        <p className="text-sm text-muted-foreground">No terms yet. Add your first school year or term below.</p>
      ) : (
        <ul className="divide-y rounded-md border bg-background">
          {terms.map((t) => (
            <li key={t.id} className="flex flex-wrap items-start gap-2 px-3 py-2">
              <ActionForm action={renameTermAction} className="flex min-w-48 flex-1 items-center gap-2">
                <input type="hidden" name="id" value={t.id} />
                <Input name="name" defaultValue={t.name} aria-label={`Rename ${t.name}`} required maxLength={60} />
                <SubmitButton size="sm" variant="outline" pendingText="…">Rename</SubmitButton>
              </ActionForm>
              <span className="text-xs text-muted-foreground">{t._count.sections} sections</span>
              {t.isCurrent ? <Badge>Current</Badge> : (
                <InlineAction action={setCurrentTermAction} fields={{ id: t.id }} variant="outline">Set as current</InlineAction>
              )}
              <InlineAction action={deleteTermAction} fields={{ id: t.id }} variant="destructive" confirm={`Delete the term "${t.name}"?`}>Delete</InlineAction>
            </li>
          ))}
        </ul>
      )}

      <ActionForm action={createTermAction} className="flex flex-wrap items-end gap-3">
        <div className="space-y-2">
          <Label htmlFor="term-name">Term name</Label>
          <Input id="term-name" name="name" required maxLength={60} placeholder="e.g. SY 2026–2027 · Semester 1" />
        </div>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" name="makeCurrent" /> Make this the current term
        </label>
        <SubmitButton pendingText="Adding…">Add term</SubmitButton>
      </ActionForm>
    </div>
  );
}
