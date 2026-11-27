"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changeOwnPassword, type PasswordState } from "@/features/auth/actions";
import { FormError } from "./form-error";

const idle: PasswordState = { status: "idle", message: null };

export function SetPasswordForm() {
  const [state, formAction, pending] = useActionState(changeOwnPassword, idle);

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="password">Nytt lösenord</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
        <p className="text-xs text-muted-foreground">Minst 8 tecken.</p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="confirmPassword">Upprepa lösenordet</Label>
        <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required />
      </div>
      {state.status === "error" && <FormError message={state.message} />}
      <Button type="submit" disabled={pending}>
        {pending ? "Sparar…" : "Spara lösenord"}
      </Button>
    </form>
  );
}
