import type { NotificationType } from "@prisma/client";
import { courseRepo } from "@/features/courses/repository";
import { enrollmentRepo } from "@/features/enrollments/repository";
import { logActivity } from "@/lib/activity";
import { AppError, NotFoundError } from "@/lib/errors";
import { assertCan, type Ctx } from "@/lib/permissions";
import { rateLimit } from "@/lib/rate-limit";
import { channels } from "./channels";
import { notificationRepo } from "./repository";
import type { announcementSchema } from "./schemas";
import type { z } from "zod";

type Content = { type: NotificationType; title: string; body?: string; link?: string };

/** Throws on failure. Use for flows where delivery IS the feature (announcements). */
async function deliver(organizationId: string, userIds: string[], n: Content, opts: { dedupe?: boolean } = {}) {
  let ids = [...new Set(userIds)];
  if (opts.dedupe && n.link) {
    const skip = new Set(await notificationRepo.usersWithUnread(ids, n.type, n.link));
    ids = ids.filter((id) => !skip.has(id));
  }
  if (ids.length === 0) return 0;
  const batch = ids.map((userId) => ({ organizationId, userId, ...n }));
  await Promise.all(channels.map((c) => c.deliver(batch)));
  return ids.length;
}

/** Fire-and-forget for incidental notifications: a failure must never break the main action. */
export async function notifyUsers(organizationId: string, userIds: string[], n: Content, opts: { dedupe?: boolean } = {}) {
  try {
    await deliver(organizationId, userIds, n, opts);
  } catch (e) {
    console.error("Notification delivery failed", e);
  }
}

export async function notifyCourseStudents(organizationId: string, courseId: string, n: Content, opts: { dedupe?: boolean } = {}) {
  try {
    const rows = await enrollmentRepo.listByCourse(courseId);
    await deliver(organizationId, rows.filter((r) => r.status !== "DROPPED").map((r) => r.userId), n, opts);
  } catch (e) {
    console.error("Notification delivery failed", e);
  }
}

export async function sendCourseAnnouncement(ctx: Ctx, courseId: string, input: z.infer<typeof announcementSchema>) {
  const course = await courseRepo.findById(ctx.organizationId, courseId);
  if (!course) throw new NotFoundError("Course not found.");
  assertCan(ctx, "course:update", { ownerId: course.instructorId, organizationId: course.organizationId });
  rateLimit(`announce:${ctx.userId}`, 5, 60 * 60 * 1000);

  const rows = await enrollmentRepo.listByCourse(courseId);
  const recipients = rows.filter((r) => r.status !== "DROPPED").map((r) => r.userId);
  if (recipients.length === 0) throw new AppError("No students are enrolled in this course yet.");

  const sent = await deliver(ctx.organizationId, recipients, {
    type: "ANNOUNCEMENT", title: `${course.title}: ${input.title}`, body: input.body, link: `/learn/${courseId}`,
  });
  await logActivity(ctx, "course.announcement", "Course", courseId, { recipients: sent });
  return sent;
}

// ----- the signed-in user's own inbox (always scoped by ctx.userId) -----
export const listMyNotifications = (ctx: Ctx) => notificationRepo.list(ctx.userId);
export const countUnread = (ctx: Ctx) => notificationRepo.unreadCount(ctx.userId);
export const markRead = (ctx: Ctx, id: string) => notificationRepo.markRead(ctx.userId, id);
export const markAllRead = (ctx: Ctx) => notificationRepo.markAllRead(ctx.userId);
