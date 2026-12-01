import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { ActionForm } from "@/components/shared/action-form";
import { EmptyState } from "@/components/shared/empty-state";
import { InlineAction } from "@/components/shared/inline-action";
import { PageHeader } from "@/components/shared/page-header";
import { SubmitButton } from "@/components/shared/submit-button";
import { markAllReadAction, markReadAction } from "@/features/notifications/actions";
import { listMyNotifications } from "@/features/notifications/service";
import { formatDateTime } from "@/lib/format";
import { requireUser } from "@/lib/session";

export default async function NotificationsPage() {
  const ctx = await requireUser();
  const items = await listMyNotifications(ctx);
  const unread = items.filter((n) => !n.readAt).length;

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-3xl">
        <PageHeader
          title="Notifications"
          description={unread ? `${unread} unread` : "You're all caught up."}
          actions={unread > 0 && (
            <ActionForm action={markAllReadAction}>
              <SubmitButton variant="outline" size="sm" pendingText="Updating…">Mark all as read</SubmitButton>
            </ActionForm>
          )}
        />
        {items.length === 0 ? (
          <EmptyState title="No notifications yet" description="Enrollments, quiz results, and course updates will show up here." />
        ) : (
          <ul className="space-y-2">
            {items.map((n) => (
              <li key={n.id} className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border p-4 ${n.readAt ? "bg-background" : "border-primary/40 bg-primary/5"}`}>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{n.title}</p>
                  {n.body && <p className="mt-0.5 text-sm text-muted-foreground">{n.body}</p>}
                  <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(n.createdAt)}</p>
                </div>
                <div className="flex items-center gap-1">
                  {n.link && <Link href={n.link} className="text-sm underline">Open</Link>}
                  {!n.readAt && <InlineAction action={markReadAction} fields={{ id: n.id }}>Mark read</InlineAction>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
