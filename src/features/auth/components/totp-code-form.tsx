"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authErrorMessage } from "@/features/auth/errors";
import { totpCodeSchema } from "@/features/auth/schemas";
import type { NextPath } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/client";
import { FormError } from "./form-error";

// Verifies a code for a TOTP factor, which raises the session to aal2.
export function TotpCodeForm({ factorId, next }: { factorId: string; next: NextPath }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = totpCodeSchema.safeParse(new FormData(event.currentTarget).get("code"));
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? null);
      return;
    }

    startTransition(async () => {
      const { error: verifyError } = await createClient().auth.mfa.challengeAndVerify({
        factorId,
        code: parsed.data,
      });
      if (verifyError) {
        setError(authErrorMessage(verifyError));
        return;
      }
      router.replace(next);
      router.refresh();
    });
  }

  return (
    <form method="post" onSubmit={onSubmit} className="grid gap-4" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="code">Engångskod</Label>
        <Input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          autoFocus
        />
      </div>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Verifierar…" : "Verifiera"}
      </Button>
    </form>
  );
}
