"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/features/auth/components/form-error";
import { inviteAdmin, type InviteState } from "../actions";
import { roleLabels, type AdminRole } from "../labels";

const initialState: InviteState = { status: "idle", message: null };

export function InviteForm({ companies }: { companies: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(inviteAdmin, initialState);
  const [role, setRole] = useState<AdminRole>("company_admin");
  const values = state.values;

  return (
    <form action={formAction} className="grid max-w-md gap-4" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="fullName">Namn</Label>
        <Input id="fullName" name="fullName" autoComplete="off" defaultValue={values?.fullName} required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="email">E-postadress</Label>
        <Input id="email" name="email" type="email" autoComplete="off" defaultValue={values?.email} required />
      </div>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Roll</legend>
        {(Object.keys(roleLabels) as AdminRole[]).map((value) => (
          <Label key={value} className="font-normal">
            <input
              type="radio"
              name="role"
              value={value}
              checked={role === value}
              onChange={() => setRole(value)}
            />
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
      {state.status === "success" && (
        <p role="status" className="text-sm text-green-700 dark:text-green-400">
          {state.message}
        </p>
      )}
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? "Skickar…" : "Skicka inbjudan"}
      </Button>
    </form>
  );
}
