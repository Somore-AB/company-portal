import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmLink } from "@/features/auth/components/confirm-link";
import { emailLinkSchema } from "@/features/auth/schemas";

export const metadata: Metadata = { title: "Bekräfta – Företagsportal" };

export default async function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  const parsed = emailLinkSchema.safeParse(await searchParams);

  if (!parsed.success) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Ogiltig länk</CardTitle>
          <CardDescription>Länken är ogiltig eller ofullständig. Be om en ny.</CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/login" className="text-sm underline-offset-4 hover:underline">
            Till inloggningen
          </Link>
        </CardContent>
      </Card>
    );
  }

  const { token_hash, type } = parsed.data;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{type === "invite" ? "Aktivera ditt konto" : "Återställ ditt lösenord"}</CardTitle>
        <CardDescription>Klicka på Fortsätt för att välja ett lösenord.</CardDescription>
      </CardHeader>
      <CardContent>
        <ConfirmLink tokenHash={token_hash} type={type} />
      </CardContent>
    </Card>
  );
}
