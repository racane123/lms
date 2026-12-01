import { Bell } from "lucide-react";
import Link from "next/link";
import type { Ctx } from "@/lib/permissions";
import { countUnread } from "../service";

export async function NotificationBell({ ctx }: { ctx: Ctx }) {
  const n = await countUnread(ctx);
  return (
    <Link
      href="/notifications"
      aria-label={n > 0 ? `Notifications, ${n} unread` : "Notifications"}
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-muted"
    >
      <Bell className="h-4 w-4" aria-hidden />
      {n > 0 && (
        <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] font-medium leading-4 text-primary-foreground">
          {n > 99 ? "99+" : n}
        </span>
      )}
    </Link>
  );
}
