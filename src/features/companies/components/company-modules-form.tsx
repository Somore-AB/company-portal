"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { FormError } from "@/features/auth/components/form-error";
import type { ModulesState } from "../actions";
import { moduleLabels, type CompanyModule } from "../labels";

const idle: ModulesState = { status: "idle", message: null };

type Props = {
  company: { id: string; name: string; modules: CompanyModule[] };
  // Bound in the server component: an action bound in client code doesn't work
  // for forms submitted before JavaScript has loaded.
  action: (prev: ModulesState, formData: FormData) => Promise<ModulesState>;
};

export function CompanyModulesForm({ company, action }: Props) {
  const [state, formAction, pending] = useActionState(action, idle);

  return (
    <form action={formAction} className="grid gap-3 rounded-lg border p-4">
      <h3 className="font-medium">{company.name}</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        {(Object.keys(moduleLabels) as CompanyModule[]).map((module) => (
          <Label key={module} className="font-normal">
            <input type="checkbox" name="modules" value={module} defaultChecked={company.modules.includes(module)} />
            {moduleLabels[module]}
          </Label>
        ))}
      </div>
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
