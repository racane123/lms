import Link from "next/link";
import { ActionForm } from "@/components/shared/action-form";
import { EmptyState } from "@/components/shared/empty-state";
import { InlineAction } from "@/components/shared/inline-action";
import { NativeSelect } from "@/components/shared/native-select";
import { SubmitButton } from "@/components/shared/submit-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  addLessonAction, addModuleAction, deleteLessonAction, deleteModuleAction,
  moveLessonAction, moveModuleAction, renameModuleAction,
} from "../actions";

type ModuleData = {
  id: string; title: string;
  lessons: { id: string; title: string; type: "TEXT" | "VIDEO" }[];
};

export function CurriculumManager({ courseId, modules }: { courseId: string; modules: ModuleData[] }) {
  return (
    <section className="space-y-4" aria-labelledby="curriculum-heading">
      <h2 id="curriculum-heading" className="text-lg font-semibold">Curriculum</h2>

      {modules.length === 0 && (
        <EmptyState title="No modules yet" description="Add your first module below, then add lessons to it." />
      )}

      {modules.map((m, mi) => (
        <Card key={m.id}>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <ActionForm action={renameModuleAction} className="flex min-w-0 flex-1 items-center gap-2">
              <input type="hidden" name="id" value={m.id} />
              <Input name="title" defaultValue={m.title} aria-label="Module title" required />
              <SubmitButton size="sm" variant="outline">Rename</SubmitButton>
            </ActionForm>
            <div className="flex items-center gap-1">
              {mi > 0 && <InlineAction action={moveModuleAction} fields={{ id: m.id, direction: "up" }} ariaLabel="Move module up">↑</InlineAction>}
              {mi < modules.length - 1 && <InlineAction action={moveModuleAction} fields={{ id: m.id, direction: "down" }} ariaLabel="Move module down">↓</InlineAction>}
              <InlineAction action={deleteModuleAction} fields={{ id: m.id }} variant="destructive" confirm="Delete this module and all of its lessons? Student progress on those lessons will be lost.">
                Delete
              </InlineAction>
            </div>
          </CardHeader>

          <CardContent className="space-y-3">
            {m.lessons.length === 0 ? (
              <p className="text-sm text-muted-foreground">No lessons in this module yet.</p>
            ) : (
              <ul className="divide-y rounded-md border">
                {m.lessons.map((l, li) => (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <Link href={`/instructor/courses/${courseId}/lessons/${l.id}`} className="text-sm font-medium hover:underline">
                      {l.title}
                    </Link>
                    <span className="flex items-center gap-1">
                      <Badge variant="outline">{l.type === "VIDEO" ? "Video" : "Text"}</Badge>
                      {li > 0 && <InlineAction action={moveLessonAction} fields={{ id: l.id, direction: "up" }} ariaLabel="Move lesson up">↑</InlineAction>}
                      {li < m.lessons.length - 1 && <InlineAction action={moveLessonAction} fields={{ id: l.id, direction: "down" }} ariaLabel="Move lesson down">↓</InlineAction>}
                      <InlineAction action={deleteLessonAction} fields={{ id: l.id }} variant="destructive" confirm="Delete this lesson? Student progress on it will be lost.">
                        Delete
                      </InlineAction>
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <ActionForm action={addLessonAction} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="moduleId" value={m.id} />
              <Input name="title" placeholder="New lesson title" aria-label="New lesson title" required className="min-w-48 flex-1" />
              <NativeSelect name="type" defaultValue="TEXT" aria-label="Lesson type">
                <option value="TEXT">Text</option>
                <option value="VIDEO">Video</option>
              </NativeSelect>
              <SubmitButton size="sm" pendingText="Adding…">Add lesson</SubmitButton>
            </ActionForm>
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardContent className="p-4">
          <ActionForm action={addModuleAction} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="courseId" value={courseId} />
            <Input name="title" placeholder="New module title" aria-label="New module title" required className="min-w-48 flex-1" />
            <SubmitButton pendingText="Adding…">Add module</SubmitButton>
          </ActionForm>
        </CardContent>
      </Card>
    </section>
  );
}
