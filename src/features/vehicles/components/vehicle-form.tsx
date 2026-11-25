"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { assetOwnershipLabels, assetOwnerships, manualAssetStatuses } from "@/features/assets/labels";
import { FormError } from "@/features/auth/components/form-error";
import type { FormState } from "../actions";
import { fuelTypeLabels, fuelTypes, vehicleStatusLabels } from "../labels";

type Values = Partial<Record<string, string>>;

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  initialValues?: Values;
  // While lent out, the status follows the loan and can't be edited here.
  isAssigned?: boolean;
  submitLabel: string;
  cancelHref: string;
};

const initialState: FormState = { status: "idle", message: null };

export function VehicleForm({ action, initialValues, isAssigned, submitLabel, cancelHref }: Props) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const values: Values = state.values ?? initialValues ?? {};

  return (
    <form action={formAction} className="grid max-w-2xl gap-6" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Registreringsnummer" name="registrationNumber" values={values} placeholder="ABC 123" required />
        <Field label="Märke" name="make" values={values} required />
        <Field label="Modell" name="model" values={values} />
        <Field label="Årsmodell" name="modelYear" inputMode="numeric" values={values} />
        <div className="grid gap-2">
          <Label htmlFor="fuelType">Drivmedel</Label>
          <NativeSelect id="fuelType" name="fuelType" defaultValue={values.fuelType ?? ""} className="w-full">
            <NativeSelectOption value="">Ej angivet</NativeSelectOption>
            {fuelTypes.map((value) => (
              <NativeSelectOption key={value} value={value}>
                {fuelTypeLabels[value]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <Field label="Mätarställning (km)" name="mileage" inputMode="numeric" values={values} />
        <div className="grid gap-2">
          <Label htmlFor="ownership">Ägandeform</Label>
          <NativeSelect id="ownership" name="ownership" defaultValue={values.ownership ?? "owned"} className="w-full">
            {assetOwnerships.map((value) => (
              <NativeSelectOption key={value} value={value}>
                {assetOwnershipLabels[value]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <Field label="Leasing upphör" name="leaseEndDate" type="date" values={values} />
        <Field label="Försäkringsbolag" name="insurer" values={values} />
        <Field label="Försäkring förnyas" name="insuranceRenewalDate" type="date" values={values} />
        <Field label="Nästa besiktning" name="nextInspectionDate" type="date" values={values} />
        {isAssigned ? (
          <div className="grid gap-2">
            <Label>Status</Label>
            <p className="text-sm text-muted-foreground">{vehicleStatusLabels.assigned} (ändras vid återlämning)</p>
          </div>
        ) : (
          <div className="grid gap-2">
            <Label htmlFor="status">Status</Label>
            <NativeSelect id="status" name="status" defaultValue={values.status ?? "in_stock"} className="w-full">
              {manualAssetStatuses.map((value) => (
                <NativeSelectOption key={value} value={value}>
                  {vehicleStatusLabels[value]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="fuelCardRef">Drivmedelskort (referens)</Label>
          <Input id="fuelCardRef" name="fuelCardRef" defaultValue={values.fuelCardRef ?? ""} maxLength={50} autoComplete="off" />
          <p className="text-xs text-muted-foreground">Bara kortets referens eller sista siffror, aldrig PIN-kod.</p>
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="notes">Anteckningar</Label>
        <Textarea id="notes" name="notes" rows={3} maxLength={5000} defaultValue={values.notes ?? ""} />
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
