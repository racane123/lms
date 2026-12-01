import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDefaultOrganization } from "@/lib/tenant";
import { RegisterForm } from "./register-form";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const org = await getDefaultOrganization();
  if (org.allowRegistration) return <RegisterForm />;

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader><CardTitle>Registration is closed</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>New accounts aren&apos;t being accepted right now.</p>
          <Link href="/login" className="underline">Log in to an existing account</Link>
        </CardContent>
      </Card>
    </main>
  );
}
