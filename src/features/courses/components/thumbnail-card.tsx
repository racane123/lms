import { ActionForm } from "@/components/shared/action-form";
import { InlineAction } from "@/components/shared/inline-action";
import { SubmitButton } from "@/components/shared/submit-button";
import { Input } from "@/components/ui/input";
import { removeThumbnailAction, uploadThumbnailAction } from "../actions";

export function ThumbnailCard({ courseId, url }: { courseId: string; url: string | null }) {
  return (
    <div className="space-y-3">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Course thumbnail" className="aspect-video w-full rounded-md border object-cover" />
      ) : (
        <div className="flex aspect-video items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">No thumbnail</div>
      )}
      <ActionForm action={uploadThumbnailAction} className="space-y-2">
        <input type="hidden" name="id" value={courseId} />
        <Input type="file" name="file" accept=".png,.jpg,.jpeg,.gif,.webp" aria-label="Thumbnail image" required />
        <p className="text-xs text-muted-foreground">PNG, JPG, GIF or WebP, up to 2 MB.</p>
        <SubmitButton size="sm" pendingText="Uploading…">Upload</SubmitButton>
      </ActionForm>
      {url && (
        <InlineAction action={removeThumbnailAction} fields={{ id: courseId }} variant="outline">Remove thumbnail</InlineAction>
      )}
    </div>
  );
}
