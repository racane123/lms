import { AppShell } from "@/components/layout/app-shell";
import { ActionForm } from "@/components/shared/action-form";
import { PageHeader } from "@/components/shared/page-header";
import { SubmitButton } from "@/components/shared/submit-button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateSettingsAction } from "@/features/settings/actions";
import { getSettings } from "@/features/settings/service";
import { requireRole } from "@/lib/session";
import { Textarea } from "@/components/ui/textarea";

export default async function AdminSettingsPage() {
  const ctx = await requireRole("ADMIN");
  const s = await getSettings(ctx);

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Platform settings" />
        <Card>
          <CardContent className="p-6">
            <ActionForm action={updateSettingsAction} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="name">Platform name</Label>
                <Input id="name" name="name" defaultValue={s.name} required maxLength={60} />
                <p className="text-xs text-muted-foreground">Shown in the header and navigation.</p>
              </div>
              <div className="flex items-start gap-3">
                <input id="allowRegistration" name="allowRegistration" type="checkbox" defaultChecked={s.allowRegistration} className="mt-1" />
                <div>
                  <Label htmlFor="allowRegistration">Allow new registrations</Label>
                  <p className="text-xs text-muted-foreground">When off, the registration page is closed and sign-ups are rejected. Existing users are unaffected.</p>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="privacyNotice">Privacy notice (optional)</Label>
                <Textarea id="privacyNotice" name="privacyNotice" rows={10} defaultValue={s.privacyNotice ?? ""} />
                <div className="space-y-2">
                  <Label htmlFor="timezone">Time zone</Label>
                  <Input id="timezone" name="timezone" defaultValue={s.timezone} required />
                  <p className="text-xs text-muted-foreground">An IANA name such as Asia/Manila. Assignment due dates are entered and shown in this zone.</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  When set, every user must accept it at their next login. Editing the text asks everyone to accept again (version {s.privacyNoticeVersion}). Have your school&apos;s data protection officer approve the wording.
                </p>
              </div>
              <SubmitButton>Save settings</SubmitButton>
            </ActionForm>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
