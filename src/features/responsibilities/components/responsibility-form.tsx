"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { FormError } from "@/features/auth/components/form-error";
import type { ResponsibilityState } from "../actions";
import type { Candidate, Responsibility } from "../queries";

// Actions arrive already bound by the server component: an action bound in client
// code doesn't work for forms submitted before JavaScript has loaded.
type FormAction = (prev: ResponsibilityState, formData: FormData) => Promise<ResponsibilityState>;
type ButtonAction = () => Promise<ResponsibilityState>;

const idle: ResponsibilityState = { status: "idle", message: null };

type Props = {
  // A fixed area shows its label; a custom area (label omitted) has an editable name.
  label?: string;
  current: Responsibility | null;
  candidates: Candidate[];
  action: FormAction;
  deleteAction?: ButtonAction;
  submitLabel?: string;
};

function Result({ state }: { state: ResponsibilityState }) {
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

export function ResponsibilityForm({ label, current, candidates, action, deleteAction, submitLabel = "Spara" }: Props) {
  const [state, formAction, pending] = useActionState(action, idle);
  const [deleteState, deleteFormAction, deleting] = useActionState(deleteAction ?? (async () => idle), idle);
  const isCustom = label === undefined;
  const values = state.values;

  // Keep someone who lost access selectable, so the form shows who is set today.
  const options =
    current && !candidates.some((candidate) => candidate.id === current.userId)
      ? [...candidates, { id: current.userId, name: `${current.name} (har inte längre åtkomst)` }]
      : candidates;

  return (
    <div className="grid gap-2 rounded-lg border p-3">
      <form action={formAction} className="grid items-end gap-2 sm:grid-cols-[12rem_1fr_1fr_auto]">
        {isCustom ? (
          <Input
            name="name"
            aria-label="Område"
            placeholder="Område, t.ex. Hemsida"
            defaultValue={values?.name ?? current?.customName ?? ""}
            maxLength={100}
          />
        ) : (
          <span className="self-center text-sm font-medium">{label}</span>
        )}
        <NativeSelect
          name="userId"
          aria-label={`Ansvarig för ${label ?? current?.customName ?? "området"}`}
          defaultValue={values?.userId ?? current?.userId ?? ""}
          className="w-full"
        >
          <NativeSelectOption value="">{isCustom ? "Välj ansvarig…" : "Ingen ansvarig"}</NativeSelectOption>
          {options.map((candidate) => (
            <NativeSelectOption key={candidate.id} value={candidate.id}>
              {candidate.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Input
          name="notes"
          aria-label="Anteckning"
          placeholder="Anteckning (valfritt)"
          defaultValue={values?.notes ?? current?.notes ?? ""}
          maxLength={500}
        />
        <Button type="submit" variant="outline" disabled={pending}>
          {submitLabel}
        </Button>
      </form>
      {deleteAction && (
        <form
          action={deleteFormAction}
          onSubmit={(event) => {
            if (!window.confirm(`Ta bort området ${current?.customName ?? ""}?`)) event.preventDefault();
          }}
          className="justify-self-start"
        >
          <Button type="submit" variant="ghost" size="sm" disabled={deleting}>
            Ta bort området
          </Button>
        </form>
      )}
      <Result state={state} />
      <Result state={deleteState} />
    </div>
  );
}
