"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMfaSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { departmentSchema, employeeFormFields, employeeSchema, type EmployeeInput } from "./schemas";

// Ids bound to these actions come back from the client, so they are validated
// like any other input. RLS decides whether the caller may touch the company.

export type FormState = {
  status: "idle" | "success" | "error";
  message: string | null;
  values?: Record<string, string>;
};

const ids = z.array(z.uuid());

function invalidIds(): FormState {
  return { status: "error", message: "Ogiltig förfrågan." };
}

function dbErrorMessage(error: PostgrestError, duplicateMessage: string): string {
  if (error.code === "P0001" && error.hint === "responsible_no_access") {
    return "Den valda ansvariga har inte åtkomst till företaget.";
  }
  switch (error.code) {
    case "23505":
      return duplicateMessage;
    case "23503":
      return "Vald avdelning finns inte i företaget.";
    case "42501":
      return "Du saknar behörighet att ändra i det här företaget.";
    default:
      console.error("Database write failed", { code: error.code, message: error.message });
      return "Något gick fel. Försök igen.";
  }
}

function readEmployeeForm(formData: FormData): Record<string, string> {
  return Object.fromEntries(employeeFormFields.map((field) => [field, String(formData.get(field) ?? "")]));
}

function toRow(input: EmployeeInput) {
  return {
    employee_number: input.employeeNumber,
    first_name: input.firstName,
    last_name: input.lastName,
    work_email: input.workEmail,
    work_phone: input.workPhone,
    job_title: input.jobTitle,
    department_id: input.departmentId,
    responsible_user_id: input.responsibleId,
    employment_status: input.employmentStatus,
    start_date: input.startDate,
    end_date: input.endDate,
    notes: input.notes,
  };
}

const DUPLICATE_EMPLOYEE_NUMBER = "Anställningsnumret används redan i företaget.";

export async function createEmployee(companyId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireMfaSession();
  const validIds = ids.safeParse([companyId]);
  if (!validIds.success) return invalidIds();

  const values = readEmployeeForm(formData);
  const parsed = employeeSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("employees")
    .insert({ ...toRow(parsed.data), company_id: companyId })
    .select("id")
    .single();
  if (error) return { status: "error", message: dbErrorMessage(error, DUPLICATE_EMPLOYEE_NUMBER), values };

  redirect(`/${companyId}/employees/${data.id}`);
}

export async function updateEmployee(
  companyId: string,
  employeeId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, employeeId]).success) return invalidIds();

  const values = readEmployeeForm(formData);
  const parsed = employeeSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("employees")
    .update(toRow(parsed.data))
    .eq("company_id", companyId)
    .eq("id", employeeId)
    .select("id");
  if (error) return { status: "error", message: dbErrorMessage(error, DUPLICATE_EMPLOYEE_NUMBER), values };
  if (data.length === 0) {
    return { status: "error", message: "Den anställda hittades inte eller så saknar du behörighet.", values };
  }

  redirect(`/${companyId}/employees/${employeeId}`);
}

export async function setEmployeeArchived(companyId: string, employeeId: string, archived: boolean): Promise<void> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, employeeId]).success || typeof archived !== "boolean") {
    throw new Error("Invalid archive request");
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("employees")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("company_id", companyId)
    .eq("id", employeeId);
  if (error) throw new Error(`Failed to archive employee: ${error.message}`);

  revalidatePath(`/${companyId}/employees/${employeeId}`);
}

const DUPLICATE_DEPARTMENT = "Det finns redan en avdelning med det namnet.";

export async function createDepartment(companyId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId]).success) return invalidIds();

  const values = { name: String(formData.get("name") ?? "") };
  const parsed = departmentSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null, values };

  const supabase = await createClient();
  const { error } = await supabase.from("departments").insert({ company_id: companyId, name: parsed.data.name });
  if (error) return { status: "error", message: dbErrorMessage(error, DUPLICATE_DEPARTMENT), values };

  revalidatePath(`/${companyId}/departments`);
  return { status: "success", message: `Avdelningen ${parsed.data.name} har lagts till.` };
}

export async function renameDepartment(
  companyId: string,
  departmentId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, departmentId]).success) return invalidIds();

  const values = { name: String(formData.get("name") ?? "") };
  const parsed = departmentSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("departments")
    .update({ name: parsed.data.name })
    .eq("company_id", companyId)
    .eq("id", departmentId)
    .select("id");
  if (error) return { status: "error", message: dbErrorMessage(error, DUPLICATE_DEPARTMENT), values };
  if (data.length === 0) return { status: "error", message: "Avdelningen hittades inte.", values };

  revalidatePath(`/${companyId}/departments`);
  return { status: "success", message: "Namnet har sparats." };
}

export async function deleteDepartment(companyId: string, departmentId: string): Promise<void> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, departmentId]).success) throw new Error("Invalid delete request");

  const supabase = await createClient();
  const { error } = await supabase
    .from("departments")
    .delete()
    .eq("company_id", companyId)
    .eq("id", departmentId);
  if (error) throw new Error(`Failed to delete department: ${error.message}`);

  revalidatePath(`/${companyId}/departments`);
}
