import { randomUUID } from "crypto";
import { curriculumRepo } from "@/features/curriculum/repository";
import { AppError, NotFoundError } from "@/lib/errors";
import { assertCan, type Ctx } from "@/lib/permissions";
import { rateLimit } from "@/lib/rate-limit";
import { getStorage } from "@/lib/storage";
import { readUpload } from "@/lib/storage/validate";
import { materialRepo } from "./repository";

const MAX_PER_LESSON = 10;

async function loadLesson(ctx: Ctx, lessonId: string) {
  const lesson = await curriculumRepo.lessonWithCourse(ctx.organizationId, lessonId);
  if (!lesson) throw new NotFoundError("Lesson not found.");
  assertCan(ctx, "course:update", { ownerId: lesson.module.course.instructorId, organizationId: lesson.module.course.organizationId });
  return lesson;
}

export async function listMaterials(ctx: Ctx, lessonId: string) {
  await loadLesson(ctx, lessonId);
  return materialRepo.listByLesson(lessonId);
}

export async function addMaterial(ctx: Ctx, lessonId: string, file: unknown) {
  await loadLesson(ctx, lessonId);
  rateLimit(`upload:${ctx.userId}`, 20, 10 * 60 * 1000);
  if ((await materialRepo.count(lessonId)) >= MAX_PER_LESSON) {
    throw new AppError(`A lesson can have at most ${MAX_PER_LESSON} resources.`);
  }
  const { buffer, ext, mime, originalName } = await readUpload(file, "material");
  const key = `materials/${lessonId}/${randomUUID()}.${ext}`;
  await getStorage().upload({ key, data: buffer, contentType: mime });
  await materialRepo.create({ lessonId, fileName: originalName, fileKey: key, mimeType: mime, sizeBytes: buffer.length });
}

export async function deleteMaterial(ctx: Ctx, materialId: string) {
  const m = await materialRepo.findWithCourse(ctx.organizationId, materialId);
  if (!m) throw new NotFoundError("File not found.");
  const course = m.lesson.module.course;
  assertCan(ctx, "course:update", { ownerId: course.instructorId, organizationId: course.organizationId });
  await materialRepo.delete(materialId);
  await getStorage().delete(m.fileKey).catch(() => {});
}
