"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authErrorMessage } from "@/features/auth/errors";
import { loginSchema } from "@/features/auth/schemas";
import { createClient } from "@/lib/supabase/client";
import { FormError } from "./form-error";

// Signs in from the browser so Supabase rate-limits per user IP, not per server IP.
export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = loginSchema.safeParse({ email: form.get("email"), password: form.get("password") });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? null);
      return;
    }

    startTransition(async () => {
      const { error: signInError } = await createClient().auth.signInWithPassword(parsed.data);
      if (signInError) {
        setError(authErrorMessage(signInError));
        return;
      }
      router.replace("/mfa");
      router.refresh();
    });
  }

  // method="post" keeps credentials out of the URL if the form is submitted before hydration.
  return (
    <form method="post" onSubmit={onSubmit} className="grid gap-4" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="email">E-postadress</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Lösenord</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Loggar in…" : "Logga in"}
      </Button>
      <Link href="/forgot-password" className="text-center text-sm text-muted-foreground underline-offset-4 hover:underline">
        Glömt lösenordet?
      </Link>
    </form>
  );
}
