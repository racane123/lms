"use server";

import { runAction } from "@/lib/action-runner";
import type { FormState } from "@/lib/action-state";
import { idSchema } from "@/lib/zod-helpers";
import { announcementSchema } from "./schemas";
import { markAllRead, markRead, sendCourseAnnouncement } from "./service";

const ALL = ["STUDENT", "INSTRUCTOR", "ADMIN"] as const;

export const markReadAction = async (_: FormState, fd: FormData) =>
  runAction([...ALL], async (ctx) => { await markRead(ctx, idSchema.parse(fd.get("id"))); }, { revalidate: ["/notifications"] });

export const markAllReadAction = async (_: FormState, _fd: FormData) =>
  runAction([...ALL], async (ctx) => { await markAllRead(ctx); }, { revalidate: ["/notifications"] });

export const sendAnnouncementAction = async (_: FormState, fd: FormData) =>
  runAction(["INSTRUCTOR", "ADMIN"], async (ctx) => {
    await sendCourseAnnouncement(ctx, idSchema.parse(fd.get("courseId")), announcementSchema.parse(Object.fromEntries(fd)));
  }, { success: "Announcement sent to enrolled students." });
