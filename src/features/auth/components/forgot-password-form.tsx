"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authErrorMessage } from "@/features/auth/errors";
import { emailSchema } from "@/features/auth/schemas";
import { createClient } from "@/lib/supabase/client";
import { FormError } from "./form-error";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = emailSchema.safeParse(new FormData(event.currentTarget).get("email"));
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? null);
      return;
    }

    startTransition(async () => {
      setError(null);
      // The link in the email is built by the Swedish template from the Site URL.
      const { error: resetError } = await createClient().auth.resetPasswordForEmail(parsed.data);
      // Show the same confirmation whether or not the account exists; only rate limits are reported.
      if (resetError && resetError.status === 429) {
        setError(authErrorMessage(resetError));
        return;
      }
      setSent(true);
    });
  }

  if (sent) {
    return (
      <div className="grid gap-4 text-sm">
        <p>Om det finns ett konto med den e-postadressen har vi skickat en länk för att välja ett nytt lösenord.</p>
        <Link href="/login" className="underline-offset-4 hover:underline">
          Tillbaka till inloggningen
        </Link>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={onSubmit} className="grid gap-4" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="email">E-postadress</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required />
      </div>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Skickar…" : "Skicka länk"}
      </Button>
      <Link href="/login" className="text-center text-sm text-muted-foreground underline-offset-4 hover:underline">
        Tillbaka till inloggningen
      </Link>
    </form>
  );
}
