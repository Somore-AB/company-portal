import "server-only";
import { containsPattern } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";
import type { AssetStatus, AssetType } from "./labels";
import type { AssetListQuery } from "./schemas";

// The company_id filters scope the UI to the company in the URL; RLS decides access.

export const ASSETS_PAGE_SIZE = 25;

type Holder = { id: string; name: string };

export type AssetListItem = {
  id: string;
  assetTag: string;
  name: string;
  type: AssetType;
  status: AssetStatus;
  archived: boolean;
  holder: Holder | null;
};

const ACTIVE_ASSIGNMENT =
  "asset_assignments!asset_assignments_asset_fkey(returned_at, employee:employees!asset_assignments_employee_fkey(id, first_name, last_name))";

export async function listAssets(
  companyId: string,
  query: AssetListQuery,
  types: AssetType[],
): Promise<{ rows: AssetListItem[]; total: number; outOfRange: boolean }> {
  const supabase = await createClient();
  let builder = supabase
    .from("assets")
    .select(`id, asset_tag, name, asset_type, status, archived_at, ${ACTIVE_ASSIGNMENT}`, { count: "exact" })
    .eq("company_id", companyId)
    .is("asset_assignments.returned_at", null)
    .in("asset_type", types);

  if (query.q) builder = builder.ilike("search_text", containsPattern(query.q));
  if (query.type) builder = builder.eq("asset_type", query.type);
  if (query.status) builder = builder.eq("status", query.status);
  builder = query.archived ? builder.not("archived_at", "is", null) : builder.is("archived_at", null);

  const from = (query.page - 1) * ASSETS_PAGE_SIZE;
  const { data, count, error } = await builder
    .order("name")
    .order("asset_tag")
    .range(from, from + ASSETS_PAGE_SIZE - 1);
  if (error?.code === "PGRST103") return { rows: [], total: 0, outOfRange: true };
  if (error) throw new Error(`Failed to list assets: ${error.message}`);

  return {
    rows: data.map((row) => {
      const employee = row.asset_assignments[0]?.employee;
      return {
        id: row.id,
        assetTag: row.asset_tag,
        name: row.name,
        type: row.asset_type,
        status: row.status,
        archived: row.archived_at !== null,
        holder: employee ? { id: employee.id, name: `${employee.first_name} ${employee.last_name}` } : null,
      };
    }),
    total: count ?? 0,
    outOfRange: false,
  };
}

export type AssignmentRow = {
  id: string;
  assignedAt: string;
  returnedAt: string | null;
  returnStatus: AssetStatus | null;
  notes: string | null;
  employee: Holder;
};

export async function getAsset(companyId: string, assetId: string) {
  const supabase = await createClient();
  const { data: asset, error } = await supabase
    .from("assets")
    .select("*")
    .eq("company_id", companyId)
    .eq("id", assetId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load asset: ${error.message}`);
  if (!asset) return null;

  const { data: assignments, error: historyError } = await supabase
    .from("asset_assignments")
    .select(
      "id, assigned_at, returned_at, return_status, notes, employee:employees!asset_assignments_employee_fkey(id, first_name, last_name)",
    )
    .eq("company_id", companyId)
    .eq("asset_id", assetId)
    .order("assigned_at", { ascending: false });
  if (historyError) throw new Error(`Failed to load assignments: ${historyError.message}`);

  const history: AssignmentRow[] = assignments.map((row) => ({
    id: row.id,
    assignedAt: row.assigned_at,
    returnedAt: row.returned_at,
    returnStatus: row.return_status,
    notes: row.notes,
    employee: { id: row.employee.id, name: `${row.employee.first_name} ${row.employee.last_name}` },
  }));

  return { ...asset, history, active: history.find((row) => row.returnedAt === null) ?? null };
}

export type Asset = NonNullable<Awaited<ReturnType<typeof getAsset>>>;

// Current, non-archived employees who can receive equipment.
export async function listAssignableEmployees(companyId: string): Promise<{ id: string; label: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("employees")
    .select("id, first_name, last_name, employee_number")
    .eq("company_id", companyId)
    .is("archived_at", null)
    .neq("employment_status", "terminated")
    .order("last_name")
    .order("first_name");
  if (error) throw new Error(`Failed to list employees: ${error.message}`);
  return data.map((row) => ({ id: row.id, label: `${row.last_name}, ${row.first_name} (${row.employee_number})` }));
}

export type EmployeeAssignment = {
  id: string;
  assignedAt: string;
  returnedAt: string | null;
  returnStatus: AssetStatus | null;
  asset: { id: string; assetTag: string; name: string; type: AssetType };
};

export async function listEmployeeAssignments(companyId: string, employeeId: string): Promise<EmployeeAssignment[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("asset_assignments")
    .select(
      "id, assigned_at, returned_at, return_status, asset:assets!asset_assignments_asset_fkey(id, asset_tag, name, asset_type)",
    )
    .eq("company_id", companyId)
    .eq("employee_id", employeeId)
    .order("assigned_at", { ascending: false });
  if (error) throw new Error(`Failed to list employee assignments: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    assignedAt: row.assigned_at,
    returnedAt: row.returned_at,
    returnStatus: row.return_status,
    asset: { id: row.asset.id, assetTag: row.asset.asset_tag, name: row.asset.name, type: row.asset.asset_type },
  }));
}
