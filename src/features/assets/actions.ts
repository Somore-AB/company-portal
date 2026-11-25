"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMfaSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { detailSchemas, readDetails, type Details } from "./details";
import { assetFormFields, assetSchema, assignSchema, returnSchema, type AssetInput } from "./schemas";

// Bound ids come back from the client, so they are validated like other input.
// RLS decides access; the database enforces the loan rules and status sync.

export type FormState = {
  status: "idle" | "success" | "error";
  message: string | null;
  values?: Record<string, string>;
};

const ids = z.array(z.uuid());
const invalid: FormState = { status: "error", message: "Ogiltig förfrågan." };

// Database rules report a hint (see the assets migration) or a constraint name.
function dbErrorMessage(error: PostgrestError): string {
  switch (error.hint) {
    case "asset_not_available":
      return "Utrustningen är inte tillgänglig för utlämning.";
    case "employee_archived":
      return "Den anställda är arkiverad.";
    case "already_returned":
      return "Utlämningen är redan återlämnad.";
    case "asset_is_assigned":
      return "Utrustningen är utlämnad. Återlämna den först.";
    case "status_requires_assignment":
      return "Status Utlämnad sätts genom att lämna ut utrustningen.";
  }
  if (error.code === "23505") {
    return error.message.includes("asset_assignments_one_active_idx")
      ? "Utrustningen är redan utlämnad."
      : "Taggen används redan i företaget.";
  }
  if (error.code === "23514" && error.message.includes("assets_archived_not_assigned")) {
    return "Utlämnad utrustning kan inte arkiveras.";
  }
  if (error.code === "23503") return "Vald anställd finns inte i företaget.";
  if (error.code === "42501") return "Du saknar behörighet att ändra i det här företaget.";
  console.error("Asset write failed", { code: error.code, message: error.message });
  return "Något gick fel. Försök igen.";
}

function readAssetForm(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of assetFormFields) {
    const value = formData.get(field);
    if (typeof value === "string") values[field] = value;
  }
  for (const [key, value] of Object.entries(readDetails(formData))) values[`details.${key}`] = value;
  return values;
}

type Parsed = { input: AssetInput; details: Details } | { error: string };

function parseAsset(formData: FormData): Parsed {
  const parsed = assetSchema.safeParse(readAssetForm(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Ogiltiga uppgifter." };
  const details = detailSchemas[parsed.data.assetType].safeParse(readDetails(formData));
  if (!details.success) return { error: details.error.issues[0]?.message ?? "Ogiltiga detaljer." };
  return { input: parsed.data, details: details.data };
}

function toRow(input: AssetInput, details: Details) {
  return {
    asset_tag: input.assetTag,
    asset_type: input.assetType,
    name: input.name,
    brand: input.brand,
    model: input.model,
    serial_number: input.serialNumber,
    ownership: input.ownership,
    purchase_date: input.purchaseDate,
    purchase_cost: input.purchaseCost,
    supplier: input.supplier,
    warranty_until: input.warrantyUntil,
    next_inspection_date: input.nextInspectionDate,
    notes: input.notes,
    details,
    ...(input.status ? { status: input.status } : {}),
  };
}

export async function createAsset(companyId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId]).success) return invalid;

  const values = readAssetForm(formData);
  const parsed = parseAsset(formData);
  if ("error" in parsed) return { status: "error", message: parsed.error, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("assets")
    .insert({ ...toRow(parsed.input, parsed.details), company_id: companyId })
    .select("id")
    .single();
  if (error) return { status: "error", message: dbErrorMessage(error), values };

  redirect(`/${companyId}/assets/${data.id}`);
}

export async function updateAsset(
  companyId: string,
  assetId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, assetId]).success) return invalid;

  const values = readAssetForm(formData);
  const parsed = parseAsset(formData);
  if ("error" in parsed) return { status: "error", message: parsed.error, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("assets")
    .update(toRow(parsed.input, parsed.details))
    .eq("company_id", companyId)
    .eq("id", assetId)
    .select("id");
  if (error) return { status: "error", message: dbErrorMessage(error), values };
  if (data.length === 0) return { status: "error", message: "Utrustningen hittades inte.", values };

  redirect(`/${companyId}/assets/${assetId}`);
}

export async function setAssetArchived(
  companyId: string,
  assetId: string,
  archived: boolean,
): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, assetId]).success || typeof archived !== "boolean") return invalid;

  const supabase = await createClient();
  const { error } = await supabase
    .from("assets")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("company_id", companyId)
    .eq("id", assetId);
  if (error) return { status: "error", message: dbErrorMessage(error) };

  revalidatePath(`/${companyId}/assets/${assetId}`);
  return { status: "success", message: archived ? "Utrustningen är arkiverad." : "Utrustningen är återställd." };
}

export async function assignAsset(
  companyId: string,
  assetId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, assetId]).success) return invalid;

  const parsed = assignSchema.safeParse({
    employeeId: String(formData.get("employeeId") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null };

  const supabase = await createClient();
  const { error } = await supabase.from("asset_assignments").insert({
    company_id: companyId,
    asset_id: assetId,
    employee_id: parsed.data.employeeId,
    notes: parsed.data.notes,
  });
  if (error) return { status: "error", message: dbErrorMessage(error) };

  revalidatePath(`/${companyId}/assets/${assetId}`);
  return { status: "success", message: "Utrustningen är utlämnad." };
}

export async function returnAsset(
  companyId: string,
  assetId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, assetId]).success) return invalid;

  const parsed = returnSchema.safeParse({ returnStatus: String(formData.get("returnStatus") ?? "") });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null };

  // The database sets returned_at/returned_by and updates the asset's status.
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("asset_assignments")
    .update({ return_status: parsed.data.returnStatus })
    .eq("company_id", companyId)
    .eq("asset_id", assetId)
    .is("returned_at", null)
    .select("id");
  if (error) return { status: "error", message: dbErrorMessage(error) };
  if (data.length === 0) return { status: "error", message: "Utrustningen är inte utlämnad." };

  revalidatePath(`/${companyId}/assets/${assetId}`);
  return { status: "success", message: "Utrustningen är återlämnad." };
}
