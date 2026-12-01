import { ActionForm } from "@/components/shared/action-form";
import { InlineAction } from "@/components/shared/inline-action";
import { SubmitButton } from "@/components/shared/submit-button";
import { Input } from "@/components/ui/input";
import { formatBytes } from "@/lib/format";
import { MATERIAL_EXTS } from "@/lib/storage/validate";
import { deleteMaterialAction, uploadMaterialAction } from "../actions";

export function MaterialsPanel({
  lessonId, materials,
}: { lessonId: string; materials: { id: string; fileName: string; sizeBytes: number }[] }) {
  return (
    <div className="space-y-3">
      {materials.length === 0 ? (
        <p className="text-sm text-muted-foreground">No resources attached yet.</p>
      ) : (
        <ul className="divide-y rounded-md border">
          {materials.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
              <span className="min-w-0 truncate">{m.fileName} <span className="text-xs text-muted-foreground">({formatBytes(m.sizeBytes)})</span></span>
              <InlineAction action={deleteMaterialAction} fields={{ id: m.id }} variant="destructive" confirm="Remove this file?">Remove</InlineAction>
            </li>
          ))}
        </ul>
      )}
      <ActionForm action={uploadMaterialAction} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="lessonId" value={lessonId} />
        <Input type="file" name="file" accept={MATERIAL_EXTS.map((e) => `.${e}`).join(",")} aria-label="Resource file" className="min-w-48 flex-1" required />
        <SubmitButton size="sm" pendingText="Uploading…">Upload</SubmitButton>
      </ActionForm>
      <p className="text-xs text-muted-foreground">Up to 20 MB each. Documents, images, zip archives, and text or code files.</p>
    </div>
  );
}
