"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { FormError } from "@/features/auth/components/form-error";
import { ResponsibleName } from "@/features/responsibilities/components/responsible-name";
import type { Responsibility } from "@/features/responsibilities/queries";
import type { ModulesState } from "../actions";
import { moduleLabels, type CompanyModule } from "../labels";

const idle: ModulesState = { status: "idle", message: null };

type Props = {
  company: { id: string; name: string; modules: CompanyModule[] };
  responsibilities: Responsibility[];
  // Module names as renamed by a Head Admin (falls back to the built-in names).
  labels: Record<CompanyModule, string>;
  // Bound in the server component: an action bound in client code doesn't work
  // for forms submitted before JavaScript has loaded.
  action: (prev: ModulesState, formData: FormData) => Promise<ModulesState>;
};

export function CompanyModulesForm({ company, responsibilities, labels, action }: Props) {
  const [state, formAction, pending] = useActionState(action, idle);

  return (
    <form action={formAction} className="grid gap-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-medium">{company.name}</h3>
        <Link href="/admin/responsibilities" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          Ändra ansvariga
        </Link>
      </div>
      <ul className="grid gap-2">
        {(Object.keys(moduleLabels) as CompanyModule[]).map((module) => {
          const responsible = responsibilities.find((row) => row.area === module);
          return (
            <li key={module} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <Label className="font-normal">
                <input type="checkbox" name="modules" value={module} defaultChecked={company.modules.includes(module)} />
                {labels[module]}
              </Label>
              <span className="text-sm text-muted-foreground">
                Hanteras av {responsible ? <ResponsibleName responsibility={responsible} /> : "ingen ansvarig"}
              </span>
            </li>
          );
        })}
      </ul>
      {state.status === "error" && <FormError message={state.message} />}
      {state.status === "success" && (
        <p role="status" className="text-sm text-muted-foreground">
          {state.message}
        </p>
      )}
      <Button type="submit" variant="outline" disabled={pending} className="justify-self-start">
        Spara moduler
      </Button>
    </form>
  );
}
