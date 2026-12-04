"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/features/auth/components/form-error";
import type { FormState } from "../actions";
import { employmentStatusLabels, employmentStatuses } from "../labels";

type Option = { id: string; name: string };
type Values = Partial<Record<string, string>>;

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  departments: Option[];
  // Admins who may be chosen, plus the current one if they have lost access, so
  // saving other changes keeps them.
  admins: (Option & { hasAccess: boolean })[];
  initialValues?: Values;
  submitLabel: string;
  cancelHref: string;
};

const initialState: FormState = { status: "idle", message: null };

export function EmployeeForm({ action, departments, admins, initialValues, submitLabel, cancelHref }: Props) {
  const [state, formAction, pending] = useActionState(action, initialState);
  // After a failed submit, show what was entered rather than the saved values.
  const values: Values = state.values ?? initialValues ?? {};

  return (
    <form action={formAction} className="grid max-w-2xl gap-6" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Förnamn" name="firstName" values={values} required autoComplete="off" />
        <Field label="Efternamn" name="lastName" values={values} required autoComplete="off" />
        <Field label="Anställningsnummer" name="employeeNumber" values={values} required autoComplete="off" />
        <Field label="Befattning" name="jobTitle" values={values} autoComplete="off" />
        <Field label="E-post (arbete)" name="workEmail" type="email" values={values} autoComplete="off" />
        <Field label="Telefon (arbete)" name="workPhone" type="tel" values={values} autoComplete="off" />

        <div className="grid gap-2">
          <Label htmlFor="departmentId">Avdelning</Label>
          <NativeSelect id="departmentId" name="departmentId" defaultValue={values.departmentId ?? ""} className="w-full">
            <NativeSelectOption value="">Ingen avdelning</NativeSelectOption>
            {departments.map((department) => (
              <NativeSelectOption key={department.id} value={department.id}>
                {department.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="responsibleId">Ansvarig</Label>
          <NativeSelect
            id="responsibleId"
            name="responsibleId"
            defaultValue={values.responsibleId ?? ""}
            className="w-full"
          >
            <NativeSelectOption value="">Ingen ansvarig</NativeSelectOption>
            {admins.map((admin) => (
              <NativeSelectOption key={admin.id} value={admin.id}>
                {admin.hasAccess ? admin.name : `${admin.name} (har inte längre åtkomst)`}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="employmentStatus">Status</Label>
          <NativeSelect
            id="employmentStatus"
            name="employmentStatus"
            defaultValue={values.employmentStatus ?? "active"}
            className="w-full"
          >
            {employmentStatuses.map((status) => (
              <NativeSelectOption key={status} value={status}>
                {employmentStatusLabels[status]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div />
        <Field label="Startdatum" name="startDate" type="date" values={values} />
        <Field label="Slutdatum" name="endDate" type="date" values={values} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="notes">Anteckningar</Label>
        <Textarea id="notes" name="notes" rows={4} maxLength={5000} defaultValue={values.notes ?? ""} />
        <p className="text-xs text-muted-foreground">
          Skriv inte personnummer, hälsouppgifter, privata adresser eller koder här.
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
      <Input id={name} name={name} defaultValue={values[name] ?? ""} {...props} />
    </div>
  );
}
