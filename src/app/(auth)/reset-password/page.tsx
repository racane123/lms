import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResetForm } from "./reset-form";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { token, error } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader><CardTitle>Choose a new password</CardTitle></CardHeader>
        <CardContent>
          {!token || error ? (
            <div className="space-y-3 text-sm">
              <p role="alert">This reset link is invalid or has expired.</p>
              <Link href="/forgot-password" className="underline">Request a new link</Link>
            </div>
          ) : (
            <ResetForm token={token} />
          )}
        </CardContent>
      </Card>
    </main>
  );
}
