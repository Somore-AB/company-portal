import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { EmploymentStatus } from "./labels";
import { containsPattern } from "@/lib/search";
import type { EmployeeListQuery } from "./schemas";

// The company_id filters scope the UI to the company in the URL; RLS decides access.

export const EMPLOYEES_PAGE_SIZE = 25;

export type EmployeeListItem = {
  id: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  jobTitle: string | null;
  departmentName: string | null;
  status: EmploymentStatus;
  archived: boolean;
};

export async function listEmployees(
  companyId: string,
  query: EmployeeListQuery,
): Promise<{ rows: EmployeeListItem[]; total: number; outOfRange: boolean }> {
  const supabase = await createClient();
  let builder = supabase
    .from("employees")
    .select(
      "id, employee_number, first_name, last_name, job_title, employment_status, archived_at, department:departments!employees_department_fkey(name)",
      { count: "exact" },
    )
    .eq("company_id", companyId);

  if (query.q) builder = builder.ilike("search_text", containsPattern(query.q));
  if (query.status) builder = builder.eq("employment_status", query.status);
  if (query.department) builder = builder.eq("department_id", query.department);
  builder = query.archived ? builder.not("archived_at", "is", null) : builder.is("archived_at", null);

  const from = (query.page - 1) * EMPLOYEES_PAGE_SIZE;
  const { data, count, error } = await builder
    .order("last_name")
    .order("first_name")
    .order("id")
    .range(from, from + EMPLOYEES_PAGE_SIZE - 1);

  // PostgREST answers a page past the end with "range not satisfiable".
  if (error?.code === "PGRST103") return { rows: [], total: 0, outOfRange: true };
  if (error) throw new Error(`Failed to list employees: ${error.message}`);

  return {
    rows: data.map((row) => ({
      id: row.id,
      employeeNumber: row.employee_number,
      firstName: row.first_name,
      lastName: row.last_name,
      jobTitle: row.job_title,
      departmentName: row.department?.name ?? null,
      status: row.employment_status,
      archived: row.archived_at !== null,
    })),
    total: count ?? 0,
    outOfRange: false,
  };
}

export async function getEmployee(companyId: string, employeeId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("employees")
    .select("*, department:departments!employees_department_fkey(id, name)")
    .eq("company_id", companyId)
    .eq("id", employeeId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load employee: ${error.message}`);
  if (!data) return null;

  const responsible = data.responsible_user_id
    ? ((await listAdminContacts(companyId)).find((contact) => contact.id === data.responsible_user_id) ?? null)
    : null;
  return { ...data, responsible };
}

export type Employee = NonNullable<Awaited<ReturnType<typeof getEmployee>>>;

export async function listDepartments(
  companyId: string,
): Promise<{ id: string; name: string; employeeCount: number }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("departments")
    .select("id, name, employees!employees_department_fkey(count)")
    .eq("company_id", companyId)
    .order("name");
  if (error) throw new Error(`Failed to list departments: ${error.message}`);
  return data.map((row) => ({ id: row.id, name: row.name, employeeCount: row.employees[0]?.count ?? 0 }));
}

// Current, non-archived employees who can be chosen (e.g. as a licence owner).
export async function listManagerOptions(
  companyId: string,
): Promise<{ id: string; name: string; employeeNumber: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("employees")
    .select("id, first_name, last_name, employee_number")
    .eq("company_id", companyId)
    .is("archived_at", null)
    .neq("employment_status", "terminated")
    .order("last_name")
    .order("first_name");
  if (error) throw new Error(`Failed to list managers: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    name: `${row.first_name} ${row.last_name}`,
    employeeNumber: row.employee_number,
  }));
}

export type AdminContact ={ id: string; name: string; email: string; hasAccess: boolean };

const collator = new Intl.Collator("sv");

// Admins who may be responsible for the company's employees (hasAccess), plus anyone
// already responsible for one of them. Through company_admin_contacts(): Company
// Admins can't read other admins' profiles.
export const listAdminContacts = cache(async (companyId: string): Promise<AdminContact[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("company_admin_contacts", { p_company_id: companyId });
  if (error) throw new Error(`Failed to list admin contacts: ${error.message}`);
  return data
    .map((row) => ({ id: row.user_id, name: row.full_name || row.email, email: row.email, hasAccess: row.has_access }))
    .sort((a, b) => collator.compare(a.name, b.name));
});
