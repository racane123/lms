import Link from "next/link";
import type { Role } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { ActionForm } from "@/components/shared/action-form";
import { EmptyState } from "@/components/shared/empty-state";
import { InlineAction } from "@/components/shared/inline-action";
import { NativeSelect } from "@/components/shared/native-select";
import { PageHeader } from "@/components/shared/page-header";
import { SubmitButton } from "@/components/shared/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { changeRoleAction, setUserActiveAction } from "@/features/users/actions";
import { listUsers } from "@/features/users/service";
import { formatDate } from "@/lib/format";
import { requireRole } from "@/lib/session";

const roles: Role[] = ["STUDENT", "INSTRUCTOR", "ADMIN"];
const PAGE_SIZE = 25;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; status?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await requireRole("ADMIN");
  const role = roles.includes(sp.role as Role) ? (sp.role as Role) : undefined;
  const status = sp.status === "active" || sp.status === "inactive" ? sp.status : undefined;
  const q = sp.q?.trim() || undefined;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const { rows, total } = await listUsers(ctx, { q, role, status, page, pageSize: PAGE_SIZE });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (p: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (role) u.set("role", role);
    if (status) u.set("status", status);
    u.set("page", String(p));
    return `/admin/users?${u}`;
  };

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-6xl">
        <PageHeader title="Users" description={`${total} user${total === 1 ? "" : "s"}. Filter by role to manage students and instructors.`} />

        <form method="get" className="mb-4 flex flex-wrap items-center gap-3" role="search">
          <Input name="q" defaultValue={q} placeholder="Search name or email" aria-label="Search users" className="max-w-xs" />
          <NativeSelect name="role" defaultValue={role ?? ""} aria-label="Role">
            <option value="">All roles</option>
            {roles.map((r) => <option key={r} value={r}>{r.toLowerCase()}</option>)}
          </NativeSelect>
          <NativeSelect name="status" defaultValue={status ?? ""} aria-label="Status">
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="inactive">Deactivated</option>
          </NativeSelect>
          <Button type="submit">Filter</Button>
          {(q || role || status) && <Button asChild variant="ghost"><Link href="/admin/users">Clear</Link></Button>}
        </form>

        {rows.length === 0 ? (
          <EmptyState title="No users match" description="Try different filters." />
        ) : (
          <div className="overflow-x-auto rounded-lg border bg-background">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead><TableHead>Role</TableHead><TableHead>Status</TableHead>
                  <TableHead>Joined</TableHead><TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((u) => {
                  const isSelf = u.id === ctx.userId;
                  return (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="font-medium">{u.name}{isSelf && <span className="text-xs text-muted-foreground"> (you)</span>}</div>
                        <div className="text-xs text-muted-foreground">{u.email}</div>
                      </TableCell>
                      <TableCell>
                        {isSelf ? <Badge variant="secondary">{u.role.toLowerCase()}</Badge> : (
                          <ActionForm action={changeRoleAction} className="flex items-center gap-2">
                            <input type="hidden" name="id" value={u.id} />
                            <NativeSelect name="role" defaultValue={u.role} aria-label={`Role for ${u.name}`}>
                              {roles.map((r) => <option key={r} value={r}>{r.toLowerCase()}</option>)}
                            </NativeSelect>
                            <SubmitButton size="sm" variant="outline" pendingText="…">Save</SubmitButton>
                          </ActionForm>
                        )}
                      </TableCell>
                      <TableCell><Badge variant={u.isActive ? "default" : "destructive"}>{u.isActive ? "Active" : "Deactivated"}</Badge></TableCell>
                      <TableCell>{formatDate(u.createdAt)}</TableCell>
                      <TableCell className="text-right">
                        {!isSelf && (
                          u.isActive ? (
                            <InlineAction action={setUserActiveAction} fields={{ id: u.id, active: "false" }} variant="outline" confirm={`Deactivate ${u.name}? They will be signed out immediately.`}>Deactivate</InlineAction>
                          ) : (
                            <InlineAction action={setUserActiveAction} fields={{ id: u.id, active: "true" }} variant="outline">Activate</InlineAction>
                          )
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        {pages > 1 && (
          <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Pagination">
            {page > 1 ? <Link className="underline" href={qs(page - 1)}>← Previous</Link> : <span />}
            <span className="text-muted-foreground">Page {page} of {pages}</span>
            {page < pages ? <Link className="underline" href={qs(page + 1)}>Next →</Link> : <span />}
          </nav>
        )}
      </div>
    </AppShell>
  );
}
