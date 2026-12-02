import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BackToParkedAccount } from "@/features/auth/components/account-switch";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = { title: "Logga in – Företagsportal" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const switchExpired = (await searchParams).switch === "expired";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Logga in</CardTitle>
        <CardDescription>Företagsportalen är endast för administratörer.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6">
        {switchExpired && (
          <p role="status" className="text-sm text-muted-foreground">
            Det sparade kontot är inte längre inloggat. Logga in igen.
          </p>
        )}
        <LoginForm />
        <BackToParkedAccount />
      </CardContent>
    </Card>
  );
}
