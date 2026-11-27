import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SetPasswordForm } from "@/features/auth/components/set-password-form";
import { mustChangePassword } from "@/lib/auth/routes";
import { requireSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Lösenord – Företagsportal" };

export default async function SetPasswordPage() {
  const claims = await requireSession();
  // Two-step login comes first: set up (new account) or verified (existing).
  if (claims.aal !== "aal2") redirect("/mfa?next=/set-password");
  const forced = mustChangePassword(claims);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{forced ? "Välj ett eget lösenord" : "Byt lösenord"}</CardTitle>
        {forced && (
          <CardDescription>
            Du loggade in med ett tillfälligt lösenord. Välj ett eget innan du fortsätter.
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="grid gap-4">
        <SetPasswordForm />
        {!forced && (
          <Link href="/" className="text-center text-sm text-muted-foreground underline-offset-4 hover:underline">
            Avbryt
          </Link>
        )}
      </CardContent>
    </Card>
  );
}
