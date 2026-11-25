"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/features/auth/components/form-error";
import type { FormState } from "../actions";

const initialState: FormState = { status: "idle", message: null };

export function NewDepartmentForm({ action }: { action: (prev: FormState, formData: FormData) => Promise<FormState> }) {
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="grid max-w-md gap-2">
      <Label htmlFor="new-department">Ny avdelning</Label>
      <div className="flex gap-2">
        <Input id="new-department" name="name" maxLength={200} defaultValue={state.values?.name ?? ""} required />
        <Button type="submit" disabled={pending}>
          Lägg till
        </Button>
      </div>
      {state.status === "error" && <FormError message={state.message} />}
      {state.status === "success" && (
        <p role="status" className="text-sm text-muted-foreground">
          {state.message}
        </p>
      )}
    </form>
  );
}
