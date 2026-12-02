"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { FormError } from "@/features/auth/components/form-error";
import type { ResponsibilityState } from "../actions";
import type { Candidate, Responsibility } from "../queries";

// The action arrives already bound by the server component: an action bound in
// client code doesn't work for forms submitted before JavaScript has loaded.
type FormAction = (prev: ResponsibilityState, formData: FormData) => Promise<ResponsibilityState>;

// shown = "Visa" is ticked; locked = always shown (Anställda), so the box can't be changed.
export type AreaCell = {
  companyId: string;
  companyName: string;
  current: Responsibility | null;
  shown: boolean;
  locked: boolean;
  candidates: Candidate[];
};

type Props = {
  // The area's current name; omitted for the "add a new area" row.
  name?: string;
  // Built-in name of a module area: shown as a hint, and used again if the field is emptied.
  defaultName?: string;
  cells: AreaCell[];
  action: FormAction;
  emptyLabel: string;
  submitLabel?: string;
};

const idle: ResponsibilityState = { status: "idle", message: null };

export function AreaRowForm({ name, defaultName, cells, action, emptyLabel, submitLabel = "Spara" }: Props) {
  const [state, formAction, pending] = useActionState(action, idle);
  const values = state.values;
  const areaName = name ?? "nytt område";

  return (
    <form action={formAction} className="grid gap-2 border-b py-3 last:border-b-0">
      <div className="flex items-start gap-3">
        <div className="grid w-44 shrink-0 gap-1">
          <Input
            name="name"
            aria-label="Område"
            placeholder={defaultName ?? "Område, t.ex. Hemsida"}
            defaultValue={values?.name ?? name ?? ""}
            maxLength={100}
          />
          {defaultName !== undefined && defaultName !== name && (
            <span className="text-xs text-muted-foreground">Standard: {defaultName}</span>
          )}
        </div>
        {cells.map((cell) => (
          <Cell key={cell.companyId} cell={cell} values={values} emptyLabel={emptyLabel} areaName={areaName} />
        ))}
        <Button type="submit" variant="outline" disabled={pending} className="w-24 shrink-0">
          {submitLabel}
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

function Cell({
  cell,
  values,
  emptyLabel,
  areaName,
}: {
  cell: AreaCell;
  values: Record<string, string> | undefined;
  emptyLabel: string;
  areaName: string;
}) {
  const { companyId, companyName, current, candidates, shown, locked } = cell;
  // Keep someone who lost access selectable, so the form shows who is set today.
  const options =
    current && !candidates.some((candidate) => candidate.id === current.userId)
      ? [...candidates, { id: current.userId, name: `${current.name} (har inte längre åtkomst)` }]
      : candidates;
  // After a failed save, show what was submitted: a ticked box sends "1", an unticked one nothing.
  const showChecked = locked || (values ? values[`show_${companyId}`] === "1" : shown);

  return (
    <div className="grid min-w-40 flex-1 gap-1">
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <input
          type="checkbox"
          name={`show_${companyId}`}
          value="1"
          defaultChecked={showChecked}
          disabled={locked}
          aria-label={`Visa ${areaName} i ${companyName}`}
        />
        {locked ? "Visas alltid" : "Visa"}
      </label>
      <NativeSelect
        name={`user_${companyId}`}
        aria-label={`${areaName}, ${companyName}`}
        defaultValue={values?.[`user_${companyId}`] ?? current?.userId ?? ""}
        className="w-full"
      >
        <NativeSelectOption value="">{emptyLabel}</NativeSelectOption>
        {options.map((candidate) => (
          <NativeSelectOption key={candidate.id} value={candidate.id}>
            {candidate.name}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <Input
        name={`notes_${companyId}`}
        aria-label={`Anteckning, ${areaName}, ${companyName}`}
        placeholder="Anteckning"
        defaultValue={values?.[`notes_${companyId}`] ?? current?.notes ?? ""}
        maxLength={500}
        className="h-7 text-xs"
      />
    </div>
  );
}
