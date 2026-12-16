import { getLearningAccess } from "@/features/learning/service";
import { db } from "@/lib/db";
import { getContext } from "@/lib/session";
import { getStorage } from "@/lib/storage";
import { IMAGE_EXTS, MIME, extOf } from "@/lib/storage/validate";
import { can } from "@/lib/permissions";

const notFound = () => new Response("Not found", { status: 404 });

export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key: parts } = await params;
  let segments: string[];
  try {
    segments = parts.map(decodeURIComponent);
  } catch {
    return notFound();
  }
  if (segments.some((s) => !s || s === "." || s === ".." || s.includes("\\"))) return notFound();

  const key = segments.join("/");
  const ext = extOf(key);
  const mime = MIME[ext];
  if (!mime) return notFound();

  const headers: Record<string, string> = { "Content-Type": mime, "X-Content-Type-Options": "nosniff" };
  const area = segments[0];

  if (area === "avatars" || area === "thumbnails") {
    // Public by design (they appear on the public catalog); keys are random and immutable.
    if (!IMAGE_EXTS.includes(ext)) return notFound();
    headers["Cache-Control"] = "public, max-age=31536000, immutable";
  } else if (area === "materials") {
    const material = await db.learningMaterial.findFirst({
      where: { fileKey: key },
      select: { fileName: true, lesson: { select: { module: { select: { courseId: true } } } } },
    });
    const ctx = await getContext();
    if (!material || !ctx) return notFound();
    try {
      await getLearningAccess(ctx, material.lesson.module.courseId); // enrolled student or course staff
    } catch {
      return notFound();
    }
    headers["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(material.fileName)}`;
    headers["Content-Security-Policy"] = "default-src 'none'; sandbox";
    headers["Cache-Control"] = "private, max-age=300";
  } else if (area === "submissions") {
    // Only the student who submitted it, or staff who can edit the course.
    const sub = await db.submission.findFirst({
      where: { fileKey: key },
      select: { fileName: true, userId: true, assignment: { select: { course: { select: { instructorId: true, organizationId: true } } } } },
    });
    const ctx = await getContext();
    if (!sub?.fileName || !ctx) return notFound();
    const course = sub.assignment.course;
    const allowed = sub.userId === ctx.userId ||
      can(ctx, "course:update", { ownerId: course.instructorId, organizationId: course.organizationId });
    if (!allowed) return notFound();
    headers["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(sub.fileName)}`;
    headers["Content-Security-Policy"] = "default-src 'none'; sandbox";
    headers["Cache-Control"] = "private, no-store";
  } else {
    return notFound();
  }

  try {
    const data = await getStorage().read(key);
    return new Response(new Uint8Array(data), { headers });
  } catch {
    return notFound();
  }
}
