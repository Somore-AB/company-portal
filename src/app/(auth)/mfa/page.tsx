import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BackToParkedAccount } from "@/features/auth/components/account-switch";
import { MfaStep } from "@/features/auth/components/mfa-step";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { safeNextPath } from "@/lib/auth/routes";
import { requireSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Tvåstegsverifiering – Företagsportal" };

export default async function MfaPage({ searchParams }: PageProps<"/mfa">) {
  const claims = await requireSession();
  const next = safeNextPath((await searchParams).next);
  if (claims.aal === "aal2") redirect(next);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tvåstegsverifiering</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <MfaStep next={next} />
        <BackToParkedAccount />
        <div className="flex justify-center">
          <SignOutButton />
        </div>
      </CardContent>
    </Card>
  );
}
