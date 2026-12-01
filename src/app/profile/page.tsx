import { AppShell } from "@/components/layout/app-shell";
import { ActionForm } from "@/components/shared/action-form";
import { InlineAction } from "@/components/shared/inline-action";
import { PageHeader } from "@/components/shared/page-header";
import { SubmitButton } from "@/components/shared/submit-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { removeAvatarAction, updateProfileAction, uploadAvatarAction } from "@/features/profile/actions";
import { ChangePasswordForm } from "@/features/profile/components/change-password-form";
import { getMyProfile } from "@/features/profile/service";
import { requireUser } from "@/lib/session";
import { displayEmail } from "@/lib/student-id";

export default async function ProfilePage() {
  const ctx = await requireUser();
  const me = await getMyProfile(ctx);

  return (
    <AppShell ctx={ctx}>
      <div className="mx-auto max-w-2xl space-y-6">
        <PageHeader title="Profile settings" description={`${displayEmail(me.email)} · ${me.role.toLowerCase()}`} />
        <Card>
          <CardHeader><CardTitle className="text-base">Photo</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-4">
              {me.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={me.image} alt="Your profile photo" className="h-16 w-16 rounded-full border object-cover" />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-xl font-medium">{me.name.charAt(0).toUpperCase()}</div>
              )}
              <ActionForm action={uploadAvatarAction} className="flex flex-1 flex-wrap items-center gap-2">
                <Input type="file" name="file" accept=".png,.jpg,.jpeg,.gif,.webp" aria-label="Profile photo" className="min-w-48 flex-1" required />
                <SubmitButton size="sm" pendingText="Uploading…">Upload</SubmitButton>
              </ActionForm>
            </div>
            <p className="text-xs text-muted-foreground">PNG, JPG, GIF or WebP, up to 2 MB.</p>
            {me.image && <InlineAction action={removeAvatarAction} fields={{}} variant="outline">Remove photo</InlineAction>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Details</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={updateProfileAction} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Full name</Label>
                <Input id="name" name="name" defaultValue={me.name} required maxLength={80} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone (optional)</Label>
                <Input id="phone" name="phone" defaultValue={me.profile?.phone ?? ""} maxLength={30} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="bio">Bio (optional)</Label>
                <Textarea id="bio" name="bio" rows={4} defaultValue={me.profile?.bio ?? ""} maxLength={500} />
              </div>
              <SubmitButton>Save changes</SubmitButton>
            </ActionForm>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Password</CardTitle></CardHeader>
          <CardContent><ChangePasswordForm /></CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
