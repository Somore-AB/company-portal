import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SetPasswordForm } from "@/features/auth/components/set-password-form";
import { requireSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Välj lösenord – Företagsportal" };

export default async function SetPasswordPage() {
  await requireSession();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Välj lösenord</CardTitle>
      </CardHeader>
      <CardContent>
        <SetPasswordForm />
      </CardContent>
    </Card>
  );
}
