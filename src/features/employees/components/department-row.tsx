"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError } from "@/features/auth/components/form-error";
import type { FormState } from "../actions";

type Props = {
  department: { id: string; name: string; employeeCount: number };
  renameAction: (prev: FormState, formData: FormData) => Promise<FormState>;
  deleteAction: () => Promise<void>;
};

const initialState: FormState = { status: "idle", message: null };

export function DepartmentRow({ department, renameAction, deleteAction }: Props) {
  const [state, formAction, pending] = useActionState(renameAction, initialState);
  const countText =
    department.employeeCount === 1 ? "1 anställd" : `${department.employeeCount.toLocaleString("sv-SE")} anställda`;

  return (
    <li className="grid gap-2 rounded-lg border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <form action={formAction} className="flex flex-1 items-center gap-2">
          <Input
            name="name"
            aria-label={`Namn på avdelningen ${department.name}`}
            defaultValue={state.values?.name ?? department.name}
            maxLength={200}
            className="max-w-xs"
          />
          <Button type="submit" variant="outline" size="sm" disabled={pending}>
            Byt namn
          </Button>
        </form>
        <span className="text-sm text-muted-foreground">{countText}</span>
        <form
          action={deleteAction}
          onSubmit={(event) => {
            const message =
              department.employeeCount > 0
                ? `Ta bort ${department.name}? ${countText} blir utan avdelning.`
                : `Ta bort ${department.name}?`;
            if (!window.confirm(message)) event.preventDefault();
          }}
        >
          <Button type="submit" variant="destructive" size="sm">
            Ta bort
          </Button>
        </form>
      </div>
      {state.status === "error" && <FormError message={state.message} />}
      {state.status === "success" && (
        <p role="status" className="text-sm text-muted-foreground">
          {state.message}
        </p>
      )}
    </li>
  );
}
