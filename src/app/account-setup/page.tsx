import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { ActionForm } from "@/components/shared/action-form";
import { SubmitButton } from "@/components/shared/submit-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { completeSetupAction } from "@/features/accounts/actions";
import { getSetupInfo } from "@/features/accounts/service";
import { requireUser } from "@/lib/session";

export default async function AccountSetupPage() {
  const ctx = await requireUser({ allowSetup: true });
  const info = await getSetupInfo(ctx);
  if (!info.mustChangePassword && !info.notice) redirect("/home");

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-lg">
        <CardHeader><CardTitle>Set up your account</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          <p className="text-sm text-muted-foreground">Welcome, {ctx.name}. Please finish these steps to continue.</p>
          <ActionForm action={completeSetupAction} className="space-y-4">
            {info.mustChangePassword && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="currentPassword">Temporary password</Label>
                  <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="newPassword">New password</Label>
                  <Input id="newPassword" name="newPassword" type="password" autoComplete="new-password" minLength={8} required />
                  <p className="text-xs text-muted-foreground">At least 8 characters.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm">Confirm new password</Label>
                  <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
                </div>
              </>
            )}
            {info.notice && (
              <div className="space-y-2">
                <p className="text-sm font-medium">Privacy notice</p>
                <div tabIndex={0} aria-label="Privacy notice text" className="max-h-64 overflow-y-auto whitespace-pre-line rounded-md border bg-muted/40 p-3 text-sm">
                  {info.notice}
                </div>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" name="accept" required className="mt-1" />
                  I have read and accept the privacy notice.
                </label>
              </div>
            )}
            <SubmitButton pendingText="Saving…">Continue</SubmitButton>
          </ActionForm>
          <div className="border-t pt-3"><SignOutButton /></div>
        </CardContent>
      </Card>
    </main>
  );
}
