"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { FormError } from "@/features/auth/components/form-error";
import type { FormState } from "../actions";

// Actions arrive already bound to their ids by the server component: an action
// bound in client code doesn't work for forms submitted before JavaScript has loaded.
type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;
type ButtonAction = () => Promise<FormState>;

const idle: FormState = { status: "idle", message: null };

function Result({ state }: { state: FormState }) {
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

export function AssignSeatForm({ action, employees }: { action: FormAction; employees: { id: string; label: string }[] }) {
  const [state, formAction, pending] = useActionState(action, idle);

  if (employees.length === 0) {
    return <p className="text-sm text-muted-foreground">Alla aktiva anställda har redan en licens.</p>;
  }

  return (
    <form action={formAction} className="grid max-w-md gap-3">
      <div className="grid gap-2">
        <Label htmlFor="employeeId">Tilldela licens till</Label>
        <NativeSelect id="employeeId" name="employeeId" defaultValue="" className="w-full" required>
          <NativeSelectOption value="" disabled>
            Välj anställd
          </NativeSelectOption>
          {employees.map((employee) => (
            <NativeSelectOption key={employee.id} value={employee.id}>
              {employee.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <Result state={state} />
      <Button type="submit" disabled={pending} className="justify-self-start">
        Tilldela
      </Button>
    </form>
  );
}

export function ActionButton({
  action,
  label,
  variant = "outline",
  confirmText,
}: {
  action: ButtonAction;
  label: string;
  variant?: "outline" | "destructive";
  confirmText?: string;
}) {
  const [state, formAction, pending] = useActionState(action, idle);

  return (
    <form
      action={formAction}
      className="grid gap-1"
      onSubmit={(event) => {
        if (confirmText && !window.confirm(confirmText)) event.preventDefault();
      }}
    >
      <Button type="submit" variant={variant} size="sm" disabled={pending}>
        {label}
      </Button>
      <Result state={state} />
    </form>
  );
}
