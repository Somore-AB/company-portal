"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/features/auth/components/form-error";
import type { FormState } from "../actions";
import { LinkIcon } from "./link-icon";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  // Only for a saved link.
  deleteAction?: () => Promise<void>;
  link?: { id: string; groupName: string; name: string; url: string; iconVersion: string | null };
  companyId: string;
  // id of a <datalist> with the existing groups, so the same heading is reused.
  groupListId: string;
  submitLabel: string;
};

const initialState: FormState = { status: "idle", message: null };

// Adds a link, or edits and removes a saved one.
export function LinkForm({ action, deleteAction, link, companyId, groupListId, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const values: Partial<Record<string, string>> =
    state.values ?? (link ? { groupName: link.groupName, name: link.name, url: link.url } : {});
  const idPrefix = link ? `link-${link.id}` : "new-link";

  return (
    <div className="grid gap-2 rounded-lg border p-3">
      <div className="flex flex-wrap items-end gap-2">
        <form
          action={formAction}
          className="grid flex-1 gap-2 sm:grid-cols-[auto_9rem_11rem_minmax(12rem,1fr)_13rem_auto] sm:items-end"
        >
          <div className="flex h-9 items-center">
            {link ? <LinkIcon companyId={companyId} link={link} /> : <span className="size-8" />}
          </div>
          <div className="grid gap-1">
            <Label htmlFor={`${idPrefix}-group`} className="text-xs text-muted-foreground">
              Grupp
            </Label>
            <Input
              id={`${idPrefix}-group`}
              name="groupName"
              list={groupListId}
              maxLength={50}
              placeholder="Hemsidor"
              defaultValue={values.groupName ?? ""}
              autoComplete="off"
            />
          </div>
          <div className="grid gap-1">
            <Label htmlFor={`${idPrefix}-name`} className="text-xs text-muted-foreground">
              Namn
            </Label>
            <Input
              id={`${idPrefix}-name`}
              name="name"
              maxLength={100}
              placeholder="Rekyl"
              defaultValue={values.name ?? ""}
              autoComplete="off"
            />
          </div>
          <div className="grid gap-1">
            <Label htmlFor={`${idPrefix}-url`} className="text-xs text-muted-foreground">
              Adress
            </Label>
            <Input
              id={`${idPrefix}-url`}
              name="url"
              inputMode="url"
              maxLength={2000}
              placeholder="https://"
              defaultValue={values.url ?? ""}
              autoComplete="off"
            />
          </div>
          <div className="grid gap-1">
            <Label htmlFor={`${idPrefix}-logo`} className="text-xs text-muted-foreground">
              {link?.iconVersion ? "Byt logga (valfritt)" : "Logga (valfritt)"}
            </Label>
            <Input
              id={`${idPrefix}-logo`}
              name="logo"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon,.ico"
              className="text-xs"
            />
          </div>
          <Button type="submit" variant={link ? "outline" : "default"} disabled={pending}>
            {pending ? "Sparar…" : submitLabel}
          </Button>
        </form>
        {deleteAction && link && (
          <form
            action={deleteAction}
            onSubmit={(event) => {
              if (!window.confirm(`Ta bort länken ${link.name}?`)) event.preventDefault();
            }}
          >
            <Button type="submit" variant="destructive">
              Ta bort
            </Button>
          </form>
        )}
      </div>
      {state.status === "error" && <FormError message={state.message} />}
      {state.status === "success" && (
        <p role="status" className="text-sm text-muted-foreground">
          {state.message}
        </p>
      )}
    </div>
  );
}
