"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/features/auth/components/form-error";
import type { FormState } from "../actions";
import {
  billingPeriodLabels,
  billingPeriods,
  licensingModelLabels,
  licensingModels,
  subscriptionStatusLabels,
  subscriptionStatuses,
  type LicensingModel,
} from "../labels";

type Values = Partial<Record<string, string>>;

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  products: { id: string; name: string }[];
  employees: { id: string; label: string }[];
  initialValues?: Values;
  submitLabel: string;
  cancelHref: string;
};

const initialState: FormState = { status: "idle", message: null };

export function SubscriptionForm({ action, products, employees, initialValues, submitLabel, cancelHref }: Props) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const values: Values = state.values ?? initialValues ?? {};
  const [model, setModel] = useState<LicensingModel>((values.licensingModel as LicensingModel) ?? "per_seat");

  return (
    <form action={formAction} className="grid max-w-2xl gap-6" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="softwareId">Produkt</Label>
          <NativeSelect id="softwareId" name="softwareId" defaultValue={values.softwareId ?? ""} className="w-full" required>
            <NativeSelectOption value="" disabled>
              Välj produkt
            </NativeSelectOption>
            {products.map((product) => (
              <NativeSelectOption key={product.id} value={product.id}>
                {product.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <Field label="Plan" name="planName" values={values} placeholder="t.ex. Business Standard" />

        <div className="grid gap-2">
          <Label htmlFor="licensingModel">Licensmodell</Label>
          <NativeSelect
            id="licensingModel"
            name="licensingModel"
            value={model}
            onChange={(event) => setModel(event.target.value as LicensingModel)}
            className="w-full"
          >
            {licensingModels.map((value) => (
              <NativeSelectOption key={value} value={value}>
                {licensingModelLabels[value]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        {model === "per_seat" ? (
          <Field label="Antal licenser" name="totalSeats" inputMode="numeric" values={values} />
        ) : (
          <div />
        )}

        <Field label="Kostnad (kr)" name="cost" inputMode="decimal" values={values} placeholder="1 200,00" />
        <div className="grid gap-2">
          <Label htmlFor="billingPeriod">Betalningsperiod</Label>
          <NativeSelect id="billingPeriod" name="billingPeriod" defaultValue={values.billingPeriod ?? "monthly"} className="w-full">
            {billingPeriods.map((value) => (
              <NativeSelectOption key={value} value={value}>
                {billingPeriodLabels[value]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <Field label="Förnyas" name="renewalDate" type="date" values={values} />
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
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="ownerEmployeeId">Ansvarig</Label>
          <NativeSelect id="ownerEmployeeId" name="ownerEmployeeId" defaultValue={values.ownerEmployeeId ?? ""} className="w-full">
            <NativeSelectOption value="">Ingen</NativeSelectOption>
            {employees.map((employee) => (
              <NativeSelectOption key={employee.id} value={employee.id}>
                {employee.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="notes">Anteckningar</Label>
        <Textarea id="notes" name="notes" rows={3} maxLength={5000} defaultValue={values.notes ?? ""} />
        <p className="text-xs text-muted-foreground">Spara aldrig lösenord eller licensnycklar här.</p>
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
