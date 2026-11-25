"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentAdmin, requireMfaSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { assignSeatSchema, catalogSchema, subscriptionFormFields, subscriptionSchema, type SubscriptionInput } from "./schemas";

// Bound ids come back from the client, so they are validated like other input.
// RLS decides access; the database enforces seat limits (see the software migration).

export type FormState = {
  status: "idle" | "success" | "error";
  message: string | null;
  values?: Record<string, string>;
};

const ids = z.array(z.uuid());
const invalid: FormState = { status: "error", message: "Ogiltig förfrågan." };
const error = (message: string, values?: Record<string, string>): FormState => ({ status: "error", message, values });
const success = (message: string): FormState => ({ status: "success", message });

function dbErrorMessage(dbError: PostgrestError): string {
  switch (dbError.hint) {
    case "no_seats_left":
      return "Alla licenser är tilldelade. Öka antalet licenser eller avsluta en tilldelning.";
    case "company_wide_no_seats":
      return "Abonnemanget gäller hela företaget och har inga enskilda licenser.";
    case "subscription_inactive":
      return "Abonnemanget är uppsagt eller arkiverat.";
    case "employee_archived":
      return "Den anställda är arkiverad.";
    case "already_unassigned":
      return "Licensen är redan avslutad.";
    case "seats_in_use":
      return "Licenser är tilldelade. Avsluta tilldelningarna först.";
  }
  if (dbError.code === "23505") {
    return dbError.message.includes("software_assignments_one_active_idx")
      ? "Den anställda har redan en licens i abonnemanget."
      : "Det finns redan en produkt med det namnet.";
  }
  if (dbError.code === "23503") {
    return dbError.message.includes("software_catalog")
      ? "Produkten används av abonnemang och kan inte tas bort."
      : "Vald anställd eller produkt finns inte.";
  }
  if (dbError.code === "23514" && dbError.message.includes("website")) {
    return "Ange en webbadress som börjar med https://.";
  }
  if (dbError.code === "42501") return "Du saknar behörighet för den här ändringen.";
  console.error("Software write failed", { code: dbError.code, message: dbError.message });
  return "Något gick fel. Försök igen.";
}

// Catalog (Head Admin only; RLS enforces it as well)

async function requireHeadAdminForAction(): Promise<boolean> {
  const admin = await getCurrentAdmin();
  return admin.isHeadAdmin;
}

function readCatalogForm(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    vendor: String(formData.get("vendor") ?? ""),
    website: String(formData.get("website") ?? ""),
  };
}

export async function createCatalogItem(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await requireHeadAdminForAction())) return error("Du saknar behörighet.");
  const values = readCatalogForm(formData);
  const parsed = catalogSchema.safeParse(values);
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Ogiltiga uppgifter.", values);

  const supabase = await createClient();
  const { error: insertError } = await supabase.from("software_catalog").insert(parsed.data);
  if (insertError) return error(dbErrorMessage(insertError), values);

  revalidatePath("/admin/software");
  return success(`${parsed.data.name} har lagts till i katalogen.`);
}

export async function updateCatalogItem(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await requireHeadAdminForAction())) return error("Du saknar behörighet.");
  if (!ids.safeParse([id]).success) return invalid;
  const values = readCatalogForm(formData);
  const parsed = catalogSchema.safeParse(values);
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Ogiltiga uppgifter.", values);

  const supabase = await createClient();
  const { data, error: updateError } = await supabase.from("software_catalog").update(parsed.data).eq("id", id).select("id");
  if (updateError) return error(dbErrorMessage(updateError), values);
  if (data.length === 0) return error("Produkten hittades inte.", values);

  revalidatePath("/admin/software");
  return success("Ändringarna har sparats.");
}

export async function deleteCatalogItem(id: string): Promise<FormState> {
  if (!(await requireHeadAdminForAction())) return error("Du saknar behörighet.");
  if (!ids.safeParse([id]).success) return invalid;

  const supabase = await createClient();
  const { error: deleteError } = await supabase.from("software_catalog").delete().eq("id", id);
  if (deleteError) return error(dbErrorMessage(deleteError));

  revalidatePath("/admin/software");
  return success("Produkten har tagits bort.");
}

// Subscriptions

function readSubscriptionForm(formData: FormData): Record<string, string> {
  return Object.fromEntries(subscriptionFormFields.map((field) => [field, String(formData.get(field) ?? "")]));
}

function toRow(input: SubscriptionInput) {
  return {
    software_id: input.softwareId,
    plan_name: input.planName,
    licensing_model: input.licensingModel,
    total_seats: input.totalSeats,
    cost: input.cost,
    billing_period: input.billingPeriod,
    renewal_date: input.renewalDate,
    owner_employee_id: input.ownerEmployeeId,
    status: input.status,
    notes: input.notes,
  };
}

export async function createSubscription(companyId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId]).success) return invalid;
  const values = readSubscriptionForm(formData);
  const parsed = subscriptionSchema.safeParse(values);
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Ogiltiga uppgifter.", values);

  const supabase = await createClient();
  const { data, error: insertError } = await supabase
    .from("software_subscriptions")
    .insert({ ...toRow(parsed.data), company_id: companyId })
    .select("id")
    .single();
  if (insertError) return error(dbErrorMessage(insertError), values);

  redirect(`/${companyId}/software/${data.id}`);
}

export async function updateSubscription(
  companyId: string,
  subscriptionId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, subscriptionId]).success) return invalid;
  const values = readSubscriptionForm(formData);
  const parsed = subscriptionSchema.safeParse(values);
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Ogiltiga uppgifter.", values);

  const supabase = await createClient();
  const { data, error: updateError } = await supabase
    .from("software_subscriptions")
    .update(toRow(parsed.data))
    .eq("company_id", companyId)
    .eq("id", subscriptionId)
    .select("id");
  if (updateError) return error(dbErrorMessage(updateError), values);
  if (data.length === 0) return error("Abonnemanget hittades inte.", values);

  redirect(`/${companyId}/software/${subscriptionId}`);
}

export async function setSubscriptionArchived(companyId: string, subscriptionId: string, archived: boolean): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, subscriptionId]).success || typeof archived !== "boolean") return invalid;

  const supabase = await createClient();
  const { error: updateError } = await supabase
    .from("software_subscriptions")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("company_id", companyId)
    .eq("id", subscriptionId);
  if (updateError) return error(dbErrorMessage(updateError));

  revalidatePath(`/${companyId}/software/${subscriptionId}`);
  return success(archived ? "Abonnemanget är arkiverat." : "Abonnemanget är återställt.");
}

// Seats

export async function assignSeat(
  companyId: string,
  subscriptionId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, subscriptionId]).success) return invalid;
  const parsed = assignSeatSchema.safeParse({ employeeId: String(formData.get("employeeId") ?? "") });
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Välj en anställd.");

  const supabase = await createClient();
  const { error: insertError } = await supabase.from("software_assignments").insert({
    company_id: companyId,
    subscription_id: subscriptionId,
    employee_id: parsed.data.employeeId,
  });
  if (insertError) return error(dbErrorMessage(insertError));

  revalidatePath(`/${companyId}/software/${subscriptionId}`);
  return success("Licensen är tilldelad.");
}

export async function unassignSeat(companyId: string, subscriptionId: string, assignmentId: string): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, subscriptionId, assignmentId]).success) return invalid;

  // The database sets the actual time and who ended it.
  const supabase = await createClient();
  const { data, error: updateError } = await supabase
    .from("software_assignments")
    .update({ unassigned_at: new Date().toISOString() })
    .eq("company_id", companyId)
    .eq("subscription_id", subscriptionId)
    .eq("id", assignmentId)
    .select("id");
  if (updateError) return error(dbErrorMessage(updateError));
  if (data.length === 0) return error("Tilldelningen hittades inte.");

  revalidatePath(`/${companyId}/software/${subscriptionId}`);
  return success("Licensen är avslutad.");
}
