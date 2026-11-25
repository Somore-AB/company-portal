"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError } from "@/features/auth/components/form-error";
import type { FormState } from "../actions";

// Actions arrive already bound to their ids by the server component: an action
// bound in client code doesn't work for forms submitted before JavaScript has loaded.
type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;
type ButtonAction = () => Promise<FormState>;

const idle: FormState = { status: "idle", message: null };

function Result({ state }: { state: FormState }) {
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

type Item = { name: string; vendor: string | null; website: string | null };

function CatalogFields({ item, values }: { item?: Item; values?: Record<string, string> }) {
  return (
    <>
      <Input name="name" aria-label="Namn" placeholder="Namn" defaultValue={values?.name ?? item?.name ?? ""} maxLength={200} required />
      <Input name="vendor" aria-label="Leverantör" placeholder="Leverantör" defaultValue={values?.vendor ?? item?.vendor ?? ""} maxLength={200} />
      <Input
        name="website"
        aria-label="Webbplats"
        placeholder="https://"
        type="url"
        defaultValue={values?.website ?? item?.website ?? ""}
        maxLength={500}
      />
    </>
  );
}

export function NewCatalogForm({ action }: { action: FormAction }) {
  const [state, formAction, pending] = useActionState(action, idle);

  return (
    <form action={formAction} className="grid gap-2">
      <h3 className="font-medium">Ny produkt</h3>
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
        <CatalogFields values={state.status === "error" ? state.values : undefined} />
        <Button type="submit" disabled={pending}>
          Lägg till
        </Button>
      </div>
      <Result state={state} />
    </form>
  );
}

type RowProps = { item: Item & { usage: number }; updateAction: FormAction; deleteAction: ButtonAction };

export function CatalogRow({ item, updateAction, deleteAction }: RowProps) {
  const [state, formAction, pending] = useActionState(updateAction, idle);
  const [deleteState, remove, deleting] = useActionState(deleteAction, idle);

  return (
    <li className="grid gap-2 rounded-lg border p-3">
      <form action={formAction} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
        <CatalogFields item={item} values={state.status === "error" ? state.values : undefined} />
        <Button type="submit" variant="outline" disabled={pending}>
          Spara
        </Button>
      </form>
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <span>{item.usage === 1 ? "Används av 1 abonnemang" : `Används av ${item.usage} abonnemang`}</span>
        {item.usage === 0 && (
          <form
            action={remove}
            onSubmit={(event) => {
              if (!window.confirm(`Ta bort ${item.name} från katalogen?`)) event.preventDefault();
            }}
          >
            <Button type="submit" variant="destructive" size="sm" disabled={deleting}>
              Ta bort
            </Button>
          </form>
        )}
      </div>
      <Result state={state} />
      <Result state={deleteState} />
    </li>
  );
}
