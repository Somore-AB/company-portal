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
import { detailFields } from "../details";
import {
  assetOwnershipLabels,
  assetOwnerships,
  assetStatusLabels,
  assetTypeLabels,
  manualAssetStatuses,
  type AssetType,
} from "../labels";

type Values = Partial<Record<string, string>>;

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  allowedTypes: AssetType[];
  initialValues?: Values;
  // While lent out, the status follows the loan and can't be edited here.
  isAssigned?: boolean;
  submitLabel: string;
  cancelHref: string;
};

const initialState: FormState = { status: "idle", message: null };

export function AssetForm({ action, allowedTypes, initialValues, isAssigned, submitLabel, cancelHref }: Props) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const values: Values = state.values ?? initialValues ?? {};
  const [type, setType] = useState<AssetType>((values.assetType as AssetType) ?? allowedTypes[0]);
  const fields = detailFields[type] ?? [];

  return (
    <form action={formAction} className="grid max-w-2xl gap-6" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="assetType">Typ</Label>
          <NativeSelect
            id="assetType"
            name="assetType"
            value={type}
            onChange={(event) => setType(event.target.value as AssetType)}
            className="w-full"
          >
            {allowedTypes.map((value) => (
              <NativeSelectOption key={value} value={value}>
                {assetTypeLabels[value]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <Field label="Tagg (inventarienummer)" name="assetTag" values={values} required />
        <Field label="Namn" name="name" values={values} required />
        <Field label="Märke" name="brand" values={values} />
        <Field label="Modell" name="model" values={values} />
        <Field label="Serienummer" name="serialNumber" values={values} />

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
        {isAssigned ? (
          <div className="grid gap-2">
            <Label>Status</Label>
            <p className="text-sm text-muted-foreground">{assetStatusLabels.assigned} (ändras vid återlämning)</p>
          </div>
        ) : (
          <div className="grid gap-2">
            <Label htmlFor="status">Status</Label>
            <NativeSelect id="status" name="status" defaultValue={values.status ?? "in_stock"} className="w-full">
              {manualAssetStatuses.map((value) => (
                <NativeSelectOption key={value} value={value}>
                  {assetStatusLabels[value]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}

        <Field label="Inköpsdatum" name="purchaseDate" type="date" values={values} />
        <Field label="Inköpspris (kr)" name="purchaseCost" inputMode="decimal" values={values} placeholder="12 345,50" />
        <Field label="Leverantör" name="supplier" values={values} />
        <Field label="Garanti till" name="warrantyUntil" type="date" values={values} />
        <Field label="Nästa besiktning/kontroll" name="nextInspectionDate" type="date" values={values} />
      </div>

      {fields.length > 0 && (
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-medium">{assetTypeLabels[type]}: detaljer</legend>
          {fields.map((field) => (
            <div key={`${type}.${field.key}`} className="grid gap-2">
              <Label htmlFor={`details.${field.key}`}>{field.label}</Label>
              <Input
                id={`details.${field.key}`}
                name={`details.${field.key}`}
                type={field.kind === "date" ? "date" : "text"}
                inputMode={field.kind === "number" ? "numeric" : undefined}
                defaultValue={values[`details.${field.key}`] ?? ""}
                autoComplete="off"
              />
              {field.hint && <p className="text-xs text-muted-foreground">{field.hint}</p>}
            </div>
          ))}
        </fieldset>
      )}

      <div className="grid gap-2">
        <Label htmlFor="notes">Anteckningar</Label>
        <Textarea id="notes" name="notes" rows={3} maxLength={5000} defaultValue={values.notes ?? ""} />
        <p className="text-xs text-muted-foreground">
          Spara aldrig koder, PIN eller larmkoder, varken här eller i andra fält.
        </p>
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
