"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authErrorMessage } from "@/features/auth/errors";
import { setPasswordSchema } from "@/features/auth/schemas";
import { createClient } from "@/lib/supabase/client";
import { FormError } from "./form-error";

export function SetPasswordForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = setPasswordSchema.safeParse({
      password: form.get("password"),
      confirmPassword: form.get("confirmPassword"),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? null);
      return;
    }

    startTransition(async () => {
      const { error: updateError } = await createClient().auth.updateUser({ password: parsed.data.password });
      if (updateError) {
        // Accounts with MFA must verify a code before changing the password.
        if (updateError.code === "insufficient_aal") {
          router.replace("/mfa?next=/set-password");
          return;
        }
        setError(authErrorMessage(updateError));
        return;
      }
      // The proxy sends password-only sessions on to MFA setup or verification.
      router.replace("/");
      router.refresh();
    });
  }

  return (
    <form method="post" onSubmit={onSubmit} className="grid gap-4" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="password">Nytt lösenord</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
        <p className="text-xs text-muted-foreground">Minst 8 tecken.</p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="confirmPassword">Upprepa lösenordet</Label>
        <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required />
      </div>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Sparar…" : "Spara lösenord"}
      </Button>
    </form>
  );
}
