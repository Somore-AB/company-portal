"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/features/auth/components/form-error";
import type { ActionState } from "../actions";
import { roleLabels, type AdminUserStatus } from "../labels";

// Actions arrive already bound to the user id by the server component: an action
// bound in client code doesn't work for forms submitted before JavaScript has loaded.
type FormAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;
type ButtonAction = () => Promise<ActionState>;

const idle: ActionState = { status: "idle", message: null };

function Result({ state }: { state: ActionState }) {
  if (state.status === "error") return <FormError message={state.message} />;
  if (state.status === "success") {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {state.message}
      </p>
    );
  }
  return null;
}

type RolesProps = {
  action: FormAction;
  isHeadAdmin: boolean;
  companyIds: string[];
  companies: { id: string; name: string }[];
  disabled: boolean;
};

export function RolesForm({ action, isHeadAdmin, companyIds, companies, disabled }: RolesProps) {
  const [state, formAction, pending] = useActionState(action, idle);

  return (
    <form action={formAction} className="grid gap-3">
      <fieldset className="grid gap-2" disabled={disabled}>
        <Label className="font-normal">
          <input type="checkbox" name="headAdmin" defaultChecked={isHeadAdmin} />
          {roleLabels.head_admin} (alla företag)
        </Label>
        <p className="mt-2 text-sm font-medium">{roleLabels.company_admin} för:</p>
        {companies.map((company) => (
          <Label key={company.id} className="font-normal">
            <input type="checkbox" name="companyIds" value={company.id} defaultChecked={companyIds.includes(company.id)} />
            {company.name}
          </Label>
        ))}
      </fieldset>
      <Result state={state} />
      <Button type="submit" disabled={disabled || pending} className="justify-self-start">
        Spara behörigheter
      </Button>
    </form>
  );
}

export function RenameForm({ action, fullName }: { action: FormAction; fullName: string }) {
  const [state, formAction, pending] = useActionState(action, idle);

  return (
    <form action={formAction} className="grid gap-2">
      <Label htmlFor="fullName">Namn</Label>
      <div className="flex gap-2">
        <Input id="fullName" name="fullName" defaultValue={fullName} maxLength={200} className="max-w-xs" />
        <Button type="submit" variant="outline" disabled={pending}>
          Spara namn
        </Button>
      </div>
      <Result state={state} />
    </form>
  );
}

type AccountProps = {
  name: string;
  status: AdminUserStatus;
  deactivateAction: ButtonAction;
  reactivateAction: ButtonAction;
  resendInviteAction: ButtonAction;
};

export function AccountActions({ name, status, deactivateAction, reactivateAction, resendInviteAction }: AccountProps) {
  const [deactivateState, deactivate, deactivating] = useActionState(deactivateAction, idle);
  const [reactivateState, reactivate, reactivating] = useActionState(reactivateAction, idle);
  const [inviteState, resend, resending] = useActionState(resendInviteAction, idle);

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {status === "invited" && (
          <form action={resend}>
            <Button type="submit" variant="outline" disabled={resending}>
              Skicka inbjudan igen
            </Button>
          </form>
        )}
        {status === "deactivated" ? (
          <form action={reactivate}>
            <Button type="submit" variant="outline" disabled={reactivating}>
              Återaktivera
            </Button>
          </form>
        ) : (
          <form
            action={deactivate}
            onSubmit={(event) => {
              if (!window.confirm(`Avaktivera ${name}? Alla behörigheter tas bort direkt och inloggning spärras.`)) {
                event.preventDefault();
              }
            }}
          >
            <Button type="submit" variant="destructive" disabled={deactivating}>
              Avaktivera
            </Button>
          </form>
        )}
      </div>
      <Result state={deactivateState} />
      <Result state={reactivateState} />
      <Result state={inviteState} />
    </div>
  );
}
