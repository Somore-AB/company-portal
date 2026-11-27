"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/features/auth/components/form-error";
import { createAccount, type CreateAccountState } from "../actions";
import { roleLabels, type AdminRole } from "../labels";
import { TemporaryPassword } from "./temporary-password";

const initialState: CreateAccountState = { status: "idle", message: null };

export function CreateAccountForm({ companies }: { companies: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(createAccount, initialState);
  const [role, setRole] = useState<AdminRole>("company_admin");
  const values = state.values;

  return (
    <div className="grid max-w-md gap-6">
      {state.status === "success" && state.temporaryPassword && (
        <div className="grid gap-2">
          <p className="font-medium">{state.message} Tillfälligt lösenord:</p>
          <TemporaryPassword password={state.temporaryPassword} />
        </div>
      )}

      <form action={formAction} className="grid gap-4" noValidate>
        <div className="grid gap-2">
          <Label htmlFor="fullName">Namn</Label>
          <Input id="fullName" name="fullName" autoComplete="off" defaultValue={values?.fullName} required />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="email">E-postadress</Label>
          <Input id="email" name="email" type="email" autoComplete="off" defaultValue={values?.email} required />
          <p className="text-xs text-muted-foreground">Används som användarnamn vid inloggning. Inget mejl skickas.</p>
        </div>

        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Roll</legend>
          {(Object.keys(roleLabels) as AdminRole[]).map((value) => (
            <Label key={value} className="font-normal">
              <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} />
              {roleLabels[value]}
            </Label>
          ))}
        </fieldset>

        {role === "company_admin" && (
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">Företag</legend>
            {companies.map((company) => (
              <Label key={company.id} className="font-normal">
                <input
                  type="checkbox"
                  name="companyIds"
                  value={company.id}
                  defaultChecked={values?.companyIds.includes(company.id)}
                />
                {company.name}
              </Label>
            ))}
          </fieldset>
        )}

        {state.status === "error" && <FormError message={state.message} />}
        <Button type="submit" disabled={pending} className="justify-self-start">
          {pending ? "Skapar…" : "Skapa konto"}
        </Button>
      </form>
    </div>
  );
}
