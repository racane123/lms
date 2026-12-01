import Link from "next/link";
import { navByRole } from "@/config/navigation";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import type { SessionContext } from "@/lib/session";
import { getOrganizationName } from "@/lib/tenant";
import { SignOutButton } from "./sign-out-button";
import { displayEmail } from "@/lib/student-id";


export async function AppShell({ ctx, children }: { ctx: SessionContext; children: React.ReactNode }) {
  const items = navByRole[ctx.role];
  const orgName = await getOrganizationName(ctx.organizationId);

  return (
    <div className="flex min-h-screen flex-col bg-muted/30 md:flex-row">
      <header className="flex items-center justify-between gap-2 border-b bg-background px-4 py-2 md:hidden print:hidden">
        <nav className="flex gap-1 overflow-x-auto" aria-label="Main">
          {items.filter((i) => i.href !== "/notifications").map((item) => (
            <Link key={item.href} href={item.href} className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium hover:bg-muted">
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-1">
          <NotificationBell ctx={ctx} />
          <SignOutButton />
        </div>
      </header>

      <aside className="hidden w-60 shrink-0 flex-col border-r bg-background md:flex print:hidden">
        <div className="flex items-center justify-between px-5 py-4">
          <span className="truncate text-lg font-semibold tracking-tight">{orgName}</span>
          <NotificationBell ctx={ctx} />
        </div>
        <nav className="flex-1 space-y-1 px-3" aria-label="Main">
          {items.map((item) => (
            <Link key={item.href} href={item.href} className="block rounded-md px-3 py-2 text-sm font-medium text-foreground/80 hover:bg-muted hover:text-foreground">
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="space-y-2 border-t p-4">
          <div className="flex items-center gap-2">
            {ctx.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={ctx.image} alt="" className="h-8 w-8 rounded-full border object-cover" />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm font-medium">{ctx.name.charAt(0).toUpperCase()}</div>
            )}
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{ctx.name}</div>
              <div className="truncate text-xs text-muted-foreground">{displayEmail(ctx.email)}</div>
            </div>
          </div>
          <SignOutButton />
        </div>
      </aside>

      <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 p-4 outline-none md:p-8">{children}</main>
    </div>
  );
}
