"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assignSchema, returnSchema } from "@/features/assets/schemas";
import { requireMfaSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { vehicleFormFields, vehicleSchema, type VehicleInput } from "./schemas";

// Bound ids come back from the client, so they are validated like other input.
// RLS decides access; the database enforces the loan rules and status sync.

export type FormState = {
  status: "idle" | "success" | "error";
  message: string | null;
  values?: Record<string, string>;
};

const ids = z.array(z.uuid());
const invalid: FormState = { status: "error", message: "Ogiltig förfrågan." };

function dbErrorMessage(error: PostgrestError): string {
  switch (error.hint) {
    case "asset_not_available":
      return "Fordonet är inte tillgängligt för utlämning.";
    case "employee_archived":
      return "Den anställda är arkiverad.";
    case "already_returned":
      return "Utlämningen är redan återlämnad.";
    case "asset_is_assigned":
      return "Fordonet är utlämnat. Återlämna det först.";
    case "status_requires_assignment":
      return "Status Utlämnad sätts genom att lämna ut fordonet.";
  }
  if (error.code === "23505") {
    return error.message.includes("vehicle_assignments_one_active_idx")
      ? "Fordonet är redan utlämnat."
      : "Registreringsnumret finns redan i företaget.";
  }
  if (error.code === "23514" && error.message.includes("vehicles_archived_not_assigned")) {
    return "Ett utlämnat fordon kan inte arkiveras.";
  }
  if (error.code === "23503") return "Vald anställd finns inte i företaget.";
  if (error.code === "42501") return "Du saknar behörighet att ändra i det här företaget.";
  console.error("Vehicle write failed", { code: error.code, message: error.message });
  return "Något gick fel. Försök igen.";
}

function readForm(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of vehicleFormFields) {
    const value = formData.get(field);
    if (typeof value === "string") values[field] = value;
  }
  return values;
}

function toRow(input: VehicleInput) {
  return {
    registration_number: input.registrationNumber,
    make: input.make,
    model: input.model,
    model_year: input.modelYear,
    fuel_type: input.fuelType,
    ownership: input.ownership,
    lease_end_date: input.leaseEndDate,
    insurer: input.insurer,
    insurance_renewal_date: input.insuranceRenewalDate,
    next_inspection_date: input.nextInspectionDate,
    mileage: input.mileage,
    fuel_card_ref: input.fuelCardRef,
    notes: input.notes,
    ...(input.status ? { status: input.status } : {}),
  };
}

export async function createVehicle(companyId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId]).success) return invalid;
  const values = readForm(formData);
  const parsed = vehicleSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vehicles")
    .insert({ ...toRow(parsed.data), company_id: companyId })
    .select("id")
    .single();
  if (error) return { status: "error", message: dbErrorMessage(error), values };

  redirect(`/${companyId}/vehicles/${data.id}`);
}

export async function updateVehicle(
  companyId: string,
  vehicleId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, vehicleId]).success) return invalid;
  const values = readForm(formData);
  const parsed = vehicleSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vehicles")
    .update(toRow(parsed.data))
    .eq("company_id", companyId)
    .eq("id", vehicleId)
    .select("id");
  if (error) return { status: "error", message: dbErrorMessage(error), values };
  if (data.length === 0) return { status: "error", message: "Fordonet hittades inte.", values };

  redirect(`/${companyId}/vehicles/${vehicleId}`);
}

export async function setVehicleArchived(companyId: string, vehicleId: string, archived: boolean): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, vehicleId]).success || typeof archived !== "boolean") return invalid;

  const supabase = await createClient();
  const { error } = await supabase
    .from("vehicles")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("company_id", companyId)
    .eq("id", vehicleId);
  if (error) return { status: "error", message: dbErrorMessage(error) };

  revalidatePath(`/${companyId}/vehicles/${vehicleId}`);
  return { status: "success", message: archived ? "Fordonet är arkiverat." : "Fordonet är återställt." };
}

export async function assignVehicle(
  companyId: string,
  vehicleId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, vehicleId]).success) return invalid;
  const parsed = assignSchema.safeParse({
    employeeId: String(formData.get("employeeId") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null };

  const supabase = await createClient();
  const { error } = await supabase.from("vehicle_assignments").insert({
    company_id: companyId,
    vehicle_id: vehicleId,
    employee_id: parsed.data.employeeId,
    notes: parsed.data.notes,
  });
  if (error) return { status: "error", message: dbErrorMessage(error) };

  revalidatePath(`/${companyId}/vehicles/${vehicleId}`);
  return { status: "success", message: "Fordonet är utlämnat." };
}

export async function returnVehicle(
  companyId: string,
  vehicleId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, vehicleId]).success) return invalid;
  const parsed = returnSchema.safeParse({ returnStatus: String(formData.get("returnStatus") ?? "") });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vehicle_assignments")
    .update({ return_status: parsed.data.returnStatus })
    .eq("company_id", companyId)
    .eq("vehicle_id", vehicleId)
    .is("returned_at", null)
    .select("id");
  if (error) return { status: "error", message: dbErrorMessage(error) };
  if (data.length === 0) return { status: "error", message: "Fordonet är inte utlämnat." };

  revalidatePath(`/${companyId}/vehicles/${vehicleId}`);
  return { status: "success", message: "Fordonet är återlämnat." };
}
