import type { NotificationType } from "@prisma/client";
import { db } from "@/lib/db";

export const notificationRepo = {
  usersWithUnread: async (userIds: string[], type: NotificationType, link: string) =>
    (await db.notification.findMany({
      where: { userId: { in: userIds }, type, link, readAt: null },
      select: { userId: true },
    })).map((r) => r.userId),

  list: (userId: string, take = 50) =>
    db.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take }),

  unreadCount: (userId: string) => db.notification.count({ where: { userId, readAt: null } }),

  markRead: (userId: string, id: string) =>
    db.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: new Date() } }),

  markAllRead: (userId: string) =>
    db.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } }),
};
