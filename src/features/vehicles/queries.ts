import "server-only";
import type { AssetStatus } from "@/features/assets/labels";
import { createClient } from "@/lib/supabase/server";
import { normalizeRegistration } from "./schemas";

// The company_id filters scope the UI to the company in the URL; RLS decides access.

export type VehicleListItem = {
  id: string;
  registrationNumber: string;
  make: string;
  model: string | null;
  status: AssetStatus;
  nextInspectionDate: string | null;
  archived: boolean;
  holder: { id: string; name: string } | null;
};

export async function listVehicles(
  companyId: string,
  options: { q: string; archived: boolean },
): Promise<VehicleListItem[]> {
  const supabase = await createClient();
  let builder = supabase
    .from("vehicles")
    .select(
      "id, registration_number, make, model, status, next_inspection_date, archived_at, vehicle_assignments!vehicle_assignments_vehicle_fkey(returned_at, employee:employees!vehicle_assignments_employee_fkey(id, first_name, last_name))",
    )
    .eq("company_id", companyId)
    .is("vehicle_assignments.returned_at", null);

  // Normalized to letters and digits, so the input can't contain LIKE wildcards.
  const q = normalizeRegistration(options.q);
  if (q) builder = builder.ilike("registration_number", `%${q}%`);
  builder = options.archived ? builder.not("archived_at", "is", null) : builder.is("archived_at", null);

  const { data, error } = await builder.order("registration_number").limit(500);
  if (error) throw new Error(`Failed to list vehicles: ${error.message}`);
  return data.map((row) => {
    const employee = row.vehicle_assignments[0]?.employee;
    return {
      id: row.id,
      registrationNumber: row.registration_number,
      make: row.make,
      model: row.model,
      status: row.status,
      nextInspectionDate: row.next_inspection_date,
      archived: row.archived_at !== null,
      holder: employee ? { id: employee.id, name: `${employee.first_name} ${employee.last_name}` } : null,
    };
  });
}

export type VehicleLoan = {
  id: string;
  assignedAt: string;
  returnedAt: string | null;
  returnStatus: AssetStatus | null;
  notes: string | null;
  employee: { id: string; name: string };
};

export async function getVehicle(companyId: string, vehicleId: string) {
  const supabase = await createClient();
  const { data: vehicle, error } = await supabase
    .from("vehicles")
    .select("*")
    .eq("company_id", companyId)
    .eq("id", vehicleId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load vehicle: ${error.message}`);
  if (!vehicle) return null;

  const { data: loans, error: loanError } = await supabase
    .from("vehicle_assignments")
    .select(
      "id, assigned_at, returned_at, return_status, notes, employee:employees!vehicle_assignments_employee_fkey(id, first_name, last_name)",
    )
    .eq("company_id", companyId)
    .eq("vehicle_id", vehicleId)
    .order("assigned_at", { ascending: false });
  if (loanError) throw new Error(`Failed to load vehicle loans: ${loanError.message}`);

  const history: VehicleLoan[] = loans.map((row) => ({
    id: row.id,
    assignedAt: row.assigned_at,
    returnedAt: row.returned_at,
    returnStatus: row.return_status,
    notes: row.notes,
    employee: { id: row.employee.id, name: `${row.employee.first_name} ${row.employee.last_name}` },
  }));
  return { ...vehicle, history, active: history.find((row) => row.returnedAt === null) ?? null };
}

export type EmployeeVehicle = {
  id: string;
  assignedAt: string;
  returnedAt: string | null;
  vehicle: { id: string; registrationNumber: string; make: string; model: string | null };
};

export async function listEmployeeVehicles(companyId: string, employeeId: string): Promise<EmployeeVehicle[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vehicle_assignments")
    .select("id, assigned_at, returned_at, vehicle:vehicles!vehicle_assignments_vehicle_fkey(id, registration_number, make, model)")
    .eq("company_id", companyId)
    .eq("employee_id", employeeId)
    .order("assigned_at", { ascending: false });
  if (error) throw new Error(`Failed to list employee vehicles: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    assignedAt: row.assigned_at,
    returnedAt: row.returned_at,
    vehicle: { id: row.vehicle.id, registrationNumber: row.vehicle.registration_number, make: row.vehicle.make, model: row.vehicle.model },
  }));
}
