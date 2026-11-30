"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { areaResponsibleSchema, customAreaSchema, fixedAreaSchema } from "./schemas";

// Bound ids and areas come back from the client, so they are validated like any
// other input. RLS lets only Head Admins write; the check here gives a clear message.

export type ResponsibilityState = {
  status: "idle" | "success" | "error";
  message: string | null;
  values?: Record<string, string>;
};

const ids = z.array(z.uuid());

function dbErrorMessage(error: PostgrestError): string {
  if (error.code === "23505") return "Det finns redan ett område med det namnet.";
  if (error.code === "42501") return "Du saknar behörighet.";
  if (error.code === "P0001" && error.hint === "responsible_no_access") {
    return "Personen har inte åtkomst till företaget.";
  }
  console.error("Responsibility write failed", { code: error.code, message: error.message });
  return "Något gick fel. Försök igen.";
}

async function requireHeadAdminAction(): Promise<ResponsibilityState | null> {
  const admin = await getCurrentAdmin();
  return admin.isHeadAdmin ? null : { status: "error", message: "Du saknar behörighet." };
}

function readForm(formData: FormData, fields: readonly string[]): Record<string, string> {
  return Object.fromEntries(fields.map((field) => [field, String(formData.get(field) ?? "")]));
}

function revalidateCompany(companyId: string) {
  // "Hanteras av" shows on every section page and on the admin modules page.
  revalidatePath(`/${companyId}`, "layout");
  revalidatePath("/admin/companies");
}

// Sets, changes or clears (empty choice) the admin for a fixed area such as Fordon.
export async function setAreaResponsible(
  companyId: string,
  area: string,
  _prev: ResponsibilityState,
  formData: FormData,
): Promise<ResponsibilityState> {
  const denied = await requireHeadAdminAction();
  if (denied) return denied;
  const parsedArea = fixedAreaSchema.safeParse(area);
  if (!ids.safeParse([companyId]).success || !parsedArea.success) {
    return { status: "error", message: "Ogiltig förfrågan." };
  }

  const values = readForm(formData, ["userId", "notes"]);
  const parsed = areaResponsibleSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null, values };
  const { userId, notes } = parsed.data;

  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("responsibilities")
    .select("id")
    .eq("company_id", companyId)
    .eq("area", parsedArea.data)
    .maybeSingle();
  if (readError) return { status: "error", message: dbErrorMessage(readError), values };

  let error: PostgrestError | null = null;
  if (!userId) {
    if (existing) ({ error } = await supabase.from("responsibilities").delete().eq("id", existing.id));
  } else if (existing) {
    ({ error } = await supabase.from("responsibilities").update({ user_id: userId, notes }).eq("id", existing.id));
  } else {
    ({ error } = await supabase
      .from("responsibilities")
      .insert({ company_id: companyId, area: parsedArea.data, user_id: userId, notes }));
  }
  if (error) return { status: "error", message: dbErrorMessage(error), values };

  revalidateCompany(companyId);
  return { status: "success", message: userId ? "Sparat." : "Ansvarig borttagen." };
}

export async function addCustomArea(
  companyId: string,
  _prev: ResponsibilityState,
  formData: FormData,
): Promise<ResponsibilityState> {
  const denied = await requireHeadAdminAction();
  if (denied) return denied;
  if (!ids.safeParse([companyId]).success) return { status: "error", message: "Ogiltig förfrågan." };

  const values = readForm(formData, ["name", "userId", "notes"]);
  const parsed = customAreaSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null, values };

  const supabase = await createClient();
  const { error } = await supabase.from("responsibilities").insert({
    company_id: companyId,
    area: "other",
    custom_name: parsed.data.name,
    user_id: parsed.data.userId,
    notes: parsed.data.notes,
  });
  if (error) return { status: "error", message: dbErrorMessage(error), values };

  revalidateCompany(companyId);
  return { status: "success", message: `Området ${parsed.data.name} har lagts till.` };
}

export async function updateCustomArea(
  companyId: string,
  responsibilityId: string,
  _prev: ResponsibilityState,
  formData: FormData,
): Promise<ResponsibilityState> {
  const denied = await requireHeadAdminAction();
  if (denied) return denied;
  if (!ids.safeParse([companyId, responsibilityId]).success) return { status: "error", message: "Ogiltig förfrågan." };

  const values = readForm(formData, ["name", "userId", "notes"]);
  const parsed = customAreaSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("responsibilities")
    .update({ custom_name: parsed.data.name, user_id: parsed.data.userId, notes: parsed.data.notes })
    .eq("company_id", companyId)
    .eq("id", responsibilityId)
    .eq("area", "other")
    .select("id");
  if (error) return { status: "error", message: dbErrorMessage(error), values };
  if (data.length === 0) return { status: "error", message: "Området hittades inte.", values };

  revalidateCompany(companyId);
  return { status: "success", message: "Sparat." };
}

export async function deleteCustomArea(companyId: string, responsibilityId: string): Promise<ResponsibilityState> {
  const denied = await requireHeadAdminAction();
  if (denied) return denied;
  if (!ids.safeParse([companyId, responsibilityId]).success) return { status: "error", message: "Ogiltig förfrågan." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("responsibilities")
    .delete()
    .eq("company_id", companyId)
    .eq("id", responsibilityId)
    .eq("area", "other")
    .select("id");
  if (error) return { status: "error", message: dbErrorMessage(error) };
  if (data.length === 0) return { status: "error", message: "Området hittades inte." };

  revalidateCompany(companyId);
  return { status: "success", message: "Området har tagits bort." };
}
