import type { NotificationType } from "@prisma/client";
import { db } from "@/lib/db";

export type NotificationPayload = {
  organizationId: string; userId: string; type: NotificationType;
  title: string; body?: string; link?: string;
};

export interface NotificationChannel {
  name: string;
  deliver(batch: NotificationPayload[]): Promise<void>;
}

const inAppChannel: NotificationChannel = {
  name: "in-app",
  async deliver(batch) {
    await db.notification.createMany({ data: batch });
  },
};

// Future: add emailChannel (uses lib/email) and pushChannel here. No call sites change.
export const channels: NotificationChannel[] = [inAppChannel];
