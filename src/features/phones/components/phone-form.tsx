"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/features/auth/components/form-error";
import { subscriptionStatusLabels, subscriptionStatuses } from "@/features/software/labels";
import type { FormState } from "../actions";
import { simTypeLabels, simTypes } from "../labels";

type Values = Partial<Record<string, string>>;

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  initialValues?: Values;
  submitLabel: string;
  cancelHref: string;
};

const initialState: FormState = { status: "idle", message: null };

export function PhoneForm({ action, initialValues, submitLabel, cancelHref }: Props) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const values: Values = state.values ?? initialValues ?? {};

  return (
    <form action={formAction} className="grid max-w-2xl gap-6" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Telefonnummer" name="phoneNumber" type="tel" values={values} placeholder="070-123 45 67" required />
        <Field label="Operatör" name="operator" values={values} required />
        <Field label="Abonnemang" name="planName" values={values} />
        <Field label="Datamängd" name="dataAllowance" values={values} placeholder="t.ex. 20 GB" />
        <div className="grid gap-2">
          <Label htmlFor="simType">SIM</Label>
          <NativeSelect id="simType" name="simType" defaultValue={values.simType ?? "sim"} className="w-full">
            {simTypes.map((value) => (
              <NativeSelectOption key={value} value={value}>
                {simTypeLabels[value]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <Field label="Månadskostnad (kr)" name="monthlyCost" inputMode="decimal" values={values} placeholder="299,00" />
        <Field label="Avtal från" name="contractStart" type="date" values={values} />
        <Field label="Avtal till" name="contractEnd" type="date" values={values} />
        <div className="grid gap-2">
          <Label htmlFor="status">Status</Label>
          <NativeSelect id="status" name="status" defaultValue={values.status ?? "active"} className="w-full">
            {subscriptionStatuses.map((value) => (
              <NativeSelectOption key={value} value={value}>
                {subscriptionStatusLabels[value]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="notes">Anteckningar</Label>
        <Textarea id="notes" name="notes" rows={3} maxLength={5000} defaultValue={values.notes ?? ""} />
        <p className="text-xs text-muted-foreground">Spara aldrig PIN- eller PUK-koder här.</p>
      </div>

      {state.status === "error" && <FormError message={state.message} />}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Sparar…" : submitLabel}
        </Button>
        <Link href={cancelHref} className={buttonVariants({ variant: "outline" })}>
          Avbryt
        </Link>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  values,
  ...props
}: { label: string; name: string; values: Values } & React.ComponentProps<"input">) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} defaultValue={values[name] ?? ""} autoComplete="off" {...props} />
    </div>
  );
}
