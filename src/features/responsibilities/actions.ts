"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { getCurrentAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { CompanyModule } from "@/features/companies/labels";
import { fixedAreaLabels, type ResponsibilityArea } from "./labels";
import { areaLabelSchema, type Cell, cellsSchema, customNameSchema, fixedAreaSchema, readCells } from "./schemas";

// One form per row of the area × company table. Bound areas and names come back
// from the client, so they are validated like any other input. RLS lets only Head
// Admins write; the check here gives a clear message.

export type ResponsibilityState = {
  status: "idle" | "success" | "error";
  message: string | null;
  values?: Record<string, string>;
};

type ExistingRow = { id: string; company_id: string; user_id: string; notes: string | null; custom_name: string | null };
type Supabase = Awaited<ReturnType<typeof createClient>>;

const DUPLICATE = "Det finns redan ett område med det namnet.";

function dbErrorMessage(error: PostgrestError): string {
  if (error.code === "23505") return DUPLICATE;
  if (error.code === "42501") return "Du saknar behörighet.";
  if (error.code === "P0001" && error.hint === "responsible_no_access") {
    return "En vald person har inte åtkomst till företaget.";
  }
  console.error("Responsibility write failed", { code: error.code, message: error.message });
  return "Något gick fel. Försök igen.";
}

async function denied(): Promise<ResponsibilityState | null> {
  const admin = await getCurrentAdmin();
  return admin.isHeadAdmin ? null : { status: "error", message: "Du saknar behörighet." };
}

function formValues(formData: FormData): Record<string, string> {
  return Object.fromEntries([...formData.entries()].flatMap(([key, value]) => (typeof value === "string" ? [[key, value]] : [])));
}

const sameName = (a: string | null, b: string) =>
  a !== null && a.toLocaleLowerCase("sv") === b.toLocaleLowerCase("sv");

async function loadArea(supabase: Supabase, area: ResponsibilityArea) {
  return supabase.from("responsibilities").select("id, company_id, user_id, notes, custom_name").eq("area", area);
}

// Inserts, updates or deletes one row per company so the table matches the form.
// Not one transaction: a failure stops at that company and the rest is left as it was.
async function applyCells(
  supabase: Supabase,
  existing: ExistingRow[],
  cells: Cell[],
  area: ResponsibilityArea,
  customName: string | null,
): Promise<PostgrestError | null> {
  for (const cell of cells) {
    const row = existing.find((candidate) => candidate.company_id === cell.companyId);
    let error: PostgrestError | null = null;
    if (!cell.userId) {
      if (row) ({ error } = await supabase.from("responsibilities").delete().eq("id", row.id));
    } else if (!row) {
      ({ error } = await supabase.from("responsibilities").insert({
        company_id: cell.companyId,
        area,
        custom_name: customName,
        user_id: cell.userId,
        notes: cell.notes,
      }));
    } else {
      // user_id only when changed: re-saving someone who lost access would trip the access check.
      const changes = {
        ...(row.user_id !== cell.userId ? { user_id: cell.userId } : {}),
        ...(row.notes !== cell.notes ? { notes: cell.notes } : {}),
        ...(customName !== null && row.custom_name !== customName ? { custom_name: customName } : {}),
      };
      if (Object.keys(changes).length > 0) {
        ({ error } = await supabase.from("responsibilities").update(changes).eq("id", row.id));
      }
    }
    if (error) return error;
  }
  return null;
}

function revalidate() {
  // "Hanteras av" shows on every company's section pages.
  revalidatePath("/", "layout");
}

export async function saveFixedArea(area: string, _prev: ResponsibilityState, formData: FormData): Promise<ResponsibilityState> {
  const refused = await denied();
  if (refused) return refused;
  const values = formValues(formData);
  const parsedArea = fixedAreaSchema.safeParse(area);
  const label = areaLabelSchema.safeParse(values.name ?? "");
  const cells = cellsSchema.safeParse(readCells(formData));
  if (!parsedArea.success) return { status: "error", message: "Ogiltig förfrågan.", values };
  if (!label.success) return { status: "error", message: label.error.issues[0]?.message ?? null, values };
  if (!cells.success) return { status: "error", message: cells.error.issues[0]?.message ?? null, values };

  const supabase = await createClient();
  // The built-in name (or an empty field) means no custom name is stored.
  const labelError =
    label.data === null || label.data === fixedAreaLabels[parsedArea.data]
      ? (await supabase.from("area_labels").delete().eq("area", parsedArea.data)).error
      : (await supabase.from("area_labels").upsert({ area: parsedArea.data, label: label.data }, { onConflict: "area" })).error;
  if (labelError) return { status: "error", message: dbErrorMessage(labelError), values };

  const { data: existing, error: readError } = await loadArea(supabase, parsedArea.data);
  if (readError) return { status: "error", message: dbErrorMessage(readError), values };

  const error = await applyCells(supabase, existing, cells.data, parsedArea.data, null);
  if (error) return { status: "error", message: dbErrorMessage(error), values };

  // "Visa" on a module area is the company's module (its tab). Anställda is always shown.
  if (parsedArea.data !== "employees") {
    const moduleError = await syncModule(supabase, parsedArea.data, cells.data);
    if (moduleError) return { status: "error", message: dbErrorMessage(moduleError), values };
  }

  revalidate();
  return { status: "success", message: "Sparat." };
}

async function syncModule(supabase: Supabase, module: CompanyModule, cells: Cell[]): Promise<PostgrestError | null> {
  const { data, error } = await supabase.from("company_modules").select("company_id").eq("module", module);
  if (error) return error;
  const enabled = new Set(data.map((row) => row.company_id));

  const toEnable = cells.filter((cell) => cell.show && !enabled.has(cell.companyId)).map((cell) => cell.companyId);
  const toDisable = cells.filter((cell) => !cell.show && enabled.has(cell.companyId)).map((cell) => cell.companyId);
  if (toEnable.length > 0) {
    const { error: insertError } = await supabase
      .from("company_modules")
      .insert(toEnable.map((companyId) => ({ company_id: companyId, module })));
    if (insertError) return insertError;
  }
  if (toDisable.length > 0) {
    const { error: deleteError } = await supabase
      .from("company_modules")
      .delete()
      .eq("module", module)
      .in("company_id", toDisable);
    if (deleteError) return deleteError;
  }
  return null;
}

// A custom area exists in a company only where it is ticked, and then needs someone.
function customCells(cells: Cell[]): Cell[] | null {
  if (cells.some((cell) => cell.show && !cell.userId)) return null;
  return cells.map((cell) => (cell.show ? cell : { ...cell, userId: null }));
}
const NEEDS_RESPONSIBLE = "Välj en ansvarig för varje företag som är bockat.";

export async function saveCustomArea(
  currentName: string,
  _prev: ResponsibilityState,
  formData: FormData,
): Promise<ResponsibilityState> {
  const refused = await denied();
  if (refused) return refused;
  const values = formValues(formData);
  const current = customNameSchema.safeParse(currentName);
  const name = customNameSchema.safeParse(values.name ?? "");
  const cells = cellsSchema.safeParse(readCells(formData));
  if (!current.success) return { status: "error", message: "Ogiltig förfrågan.", values };
  if (!name.success) return { status: "error", message: name.error.issues[0]?.message ?? null, values };
  if (!cells.success) return { status: "error", message: cells.error.issues[0]?.message ?? null, values };
  const wanted = customCells(cells.data);
  if (!wanted) return { status: "error", message: NEEDS_RESPONSIBLE, values };

  const supabase = await createClient();
  const { data: all, error: readError } = await loadArea(supabase, "other");
  if (readError) return { status: "error", message: dbErrorMessage(readError), values };
  if (!sameName(current.data, name.data) && all.some((row) => sameName(row.custom_name, name.data))) {
    return { status: "error", message: DUPLICATE, values };
  }

  const existing = all.filter((row) => sameName(row.custom_name, current.data));
  const error = await applyCells(supabase, existing, wanted, "other", name.data);
  if (error) return { status: "error", message: dbErrorMessage(error), values };

  revalidate();
  return {
    status: "success",
    message: wanted.some((cell) => cell.userId) ? "Sparat." : `Området ${name.data} har tagits bort.`,
  };
}

export async function addCustomArea(_prev: ResponsibilityState, formData: FormData): Promise<ResponsibilityState> {
  const refused = await denied();
  if (refused) return refused;
  const values = formValues(formData);
  const name = customNameSchema.safeParse(values.name ?? "");
  const cells = cellsSchema.safeParse(readCells(formData));
  if (!name.success) return { status: "error", message: name.error.issues[0]?.message ?? null, values };
  if (!cells.success) return { status: "error", message: cells.error.issues[0]?.message ?? null, values };
  const wanted = customCells(cells.data);
  if (!wanted) return { status: "error", message: NEEDS_RESPONSIBLE, values };
  if (!wanted.some((cell) => cell.userId)) {
    return { status: "error", message: "Bocka i minst ett företag och välj en ansvarig.", values };
  }

  const supabase = await createClient();
  const { data: all, error: readError } = await loadArea(supabase, "other");
  if (readError) return { status: "error", message: dbErrorMessage(readError), values };
  if (all.some((row) => sameName(row.custom_name, name.data))) return { status: "error", message: DUPLICATE, values };

  const error = await applyCells(supabase, [], wanted, "other", name.data);
  if (error) return { status: "error", message: dbErrorMessage(error), values };

  revalidate();
  return { status: "success", message: `Området ${name.data} har lagts till.` };
}
