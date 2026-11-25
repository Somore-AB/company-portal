"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { FormError } from "@/features/auth/components/form-error";
import type { FormState } from "../actions";
import { assetStatusLabels, returnStatuses, type AssetStatus } from "../labels";

// Actions arrive already bound to their ids by the server component: an action
// bound in client code doesn't work for forms submitted before JavaScript has loaded.
type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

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

type AssignProps = {
  action: Action;
  employees: { id: string; label: string }[];
  label?: string;
  submitLabel?: string;
  withNotes?: boolean;
};

export function AssignForm({
  action,
  employees,
  label = "Lämna ut till",
  submitLabel = "Lämna ut",
  withNotes = true,
}: AssignProps) {
  const [state, formAction, pending] = useActionState(action, idle);

  if (employees.length === 0) {
    return <p className="text-sm text-muted-foreground">Det finns inga aktiva anställda att lämna ut till.</p>;
  }

  return (
    <form action={formAction} className="grid max-w-md gap-3">
      <div className="grid gap-2">
        <Label htmlFor="employeeId">{label}</Label>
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
      {withNotes && (
        <div className="grid gap-2">
          <Label htmlFor="loan-notes">Anteckning (valfri)</Label>
          <Input id="loan-notes" name="notes" maxLength={2000} autoComplete="off" />
        </div>
      )}
      <Result state={state} />
      <Button type="submit" disabled={pending} className="justify-self-start">
        {submitLabel}
      </Button>
    </form>
  );
}

export function ReturnForm({
  action,
  statusLabels = assetStatusLabels,
}: {
  action: Action;
  // Vehicles describe the same statuses differently.
  statusLabels?: Record<AssetStatus, string>;
}) {
  const [state, formAction, pending] = useActionState(action, idle);

  return (
    <form action={formAction} className="grid max-w-md gap-3">
      <div className="grid gap-2">
        <Label htmlFor="returnStatus">Skick vid återlämning</Label>
        <NativeSelect id="returnStatus" name="returnStatus" defaultValue="in_stock" className="w-full">
          {returnStatuses.map((status) => (
            <NativeSelectOption key={status} value={status}>
              {statusLabels[status]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <Result state={state} />
      <Button type="submit" variant="outline" disabled={pending} className="justify-self-start">
        Återlämna
      </Button>
    </form>
  );
}

export function ArchiveForm({ action, archived }: { action: (prev: FormState) => Promise<FormState>; archived: boolean }) {
  const [state, formAction, pending] = useActionState(action, idle);

  return (
    <form action={formAction} className="grid gap-2">
      <Button type="submit" variant="outline" disabled={pending}>
        {archived ? "Återställ" : "Arkivera"}
      </Button>
      <Result state={state} />
    </form>
  );
}
