"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMfaSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { phoneSubscriptionFormFields, phoneSubscriptionSchema, type PhoneSubscriptionInput } from "./schemas";

// Bound ids come back from the client, so they are validated like other input.
// RLS decides access; the database enforces one holder per number.

export type FormState = {
  status: "idle" | "success" | "error";
  message: string | null;
  values?: Record<string, string>;
};

const ids = z.array(z.uuid());
const invalid: FormState = { status: "error", message: "Ogiltig förfrågan." };

function dbErrorMessage(error: PostgrestError): string {
  switch (error.hint) {
    case "subscription_inactive":
      return "Abonnemanget är uppsagt eller arkiverat.";
    case "employee_archived":
      return "Den anställda är arkiverad.";
    case "already_returned":
      return "Numret är redan återlämnat.";
    case "subscription_assigned":
      return "Numret har en innehavare. Återlämna det först.";
  }
  if (error.code === "23505") {
    return error.message.includes("phone_subscription_assignments_one_active_idx")
      ? "Numret har redan en innehavare."
      : "Numret finns redan i företaget.";
  }
  if (error.code === "23503") return "Vald anställd finns inte i företaget.";
  if (error.code === "42501") return "Du saknar behörighet att ändra i det här företaget.";
  console.error("Phone write failed", { code: error.code, message: error.message });
  return "Något gick fel. Försök igen.";
}

function readForm(formData: FormData): Record<string, string> {
  return Object.fromEntries(phoneSubscriptionFormFields.map((field) => [field, String(formData.get(field) ?? "")]));
}

function toRow(input: PhoneSubscriptionInput) {
  return {
    phone_number: input.phoneNumber,
    operator: input.operator,
    plan_name: input.planName,
    data_allowance: input.dataAllowance,
    sim_type: input.simType,
    monthly_cost: input.monthlyCost,
    contract_start: input.contractStart,
    contract_end: input.contractEnd,
    status: input.status,
    notes: input.notes,
  };
}

export async function createPhoneSubscription(companyId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId]).success) return invalid;
  const values = readForm(formData);
  const parsed = phoneSubscriptionSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("phone_subscriptions")
    .insert({ ...toRow(parsed.data), company_id: companyId })
    .select("id")
    .single();
  if (error) return { status: "error", message: dbErrorMessage(error), values };

  redirect(`/${companyId}/phones/${data.id}`);
}

export async function updatePhoneSubscription(
  companyId: string,
  subscriptionId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, subscriptionId]).success) return invalid;
  const values = readForm(formData);
  const parsed = phoneSubscriptionSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("phone_subscriptions")
    .update(toRow(parsed.data))
    .eq("company_id", companyId)
    .eq("id", subscriptionId)
    .select("id");
  if (error) return { status: "error", message: dbErrorMessage(error), values };
  if (data.length === 0) return { status: "error", message: "Abonnemanget hittades inte.", values };

  redirect(`/${companyId}/phones/${subscriptionId}`);
}

export async function setPhoneSubscriptionArchived(
  companyId: string,
  subscriptionId: string,
  archived: boolean,
): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, subscriptionId]).success || typeof archived !== "boolean") return invalid;

  const supabase = await createClient();
  const { error } = await supabase
    .from("phone_subscriptions")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("company_id", companyId)
    .eq("id", subscriptionId);
  if (error) return { status: "error", message: dbErrorMessage(error) };

  revalidatePath(`/${companyId}/phones/${subscriptionId}`);
  return { status: "success", message: archived ? "Abonnemanget är arkiverat." : "Abonnemanget är återställt." };
}

export async function assignPhone(
  companyId: string,
  subscriptionId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, subscriptionId]).success) return invalid;
  const employeeId = z.uuid("Välj en anställd.").safeParse(String(formData.get("employeeId") ?? ""));
  if (!employeeId.success) return { status: "error", message: employeeId.error.issues[0]?.message ?? null };

  const supabase = await createClient();
  const { error } = await supabase.from("phone_subscription_assignments").insert({
    company_id: companyId,
    subscription_id: subscriptionId,
    employee_id: employeeId.data,
  });
  if (error) return { status: "error", message: dbErrorMessage(error) };

  revalidatePath(`/${companyId}/phones/${subscriptionId}`);
  return { status: "success", message: "Numret är tilldelat." };
}

export async function returnPhone(companyId: string, subscriptionId: string): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, subscriptionId]).success) return invalid;

  // The database sets the real time and who ended it.
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("phone_subscription_assignments")
    .update({ returned_at: new Date().toISOString() })
    .eq("company_id", companyId)
    .eq("subscription_id", subscriptionId)
    .is("returned_at", null)
    .select("id");
  if (error) return { status: "error", message: dbErrorMessage(error) };
  if (data.length === 0) return { status: "error", message: "Numret har ingen innehavare." };

  revalidatePath(`/${companyId}/phones/${subscriptionId}`);
  return { status: "success", message: "Numret är återlämnat." };
}
