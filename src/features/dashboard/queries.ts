import "server-only";
import type { AssetStatus } from "@/features/assets/labels";
import { addDays, todayInStockholm } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

// Company overview (spec §7). RLS limits everything to companies the caller may see.

export const EXPIRY_WINDOW_DAYS = 60;

// Loans to archived or terminated employees: items to collect. Constant filter, no user input.
const LEFT_COMPANY = "archived_at.not.is.null,employment_status.eq.terminated";

export type CollectItem = { key: string; kind: string; name: string; href: string; employee: { id: string; name: string } };

export type Expiry = { key: string; kind: string; name: string; date: string; href: string; overdue: boolean };

export type Overview = {
  employeeCount: number;
  assetStatusCounts: Partial<Record<AssetStatus, number>>;
  toCollect: CollectItem[];
  expiries: Expiry[];
};

function fail(what: string, error: { message: string }): never {
  throw new Error(`Failed to load ${what}: ${error.message}`);
}

const name = (person: { first_name: string; last_name: string }) => `${person.first_name} ${person.last_name}`;

export async function getOverview(companyId: string, today = todayInStockholm()): Promise<Overview> {
  const supabase = await createClient();
  const until = addDays(today, EXPIRY_WINDOW_DAYS);
  const base = `/${companyId}`;

  const [employees, assets, assetLoans, vehicleLoans, phoneHolders, vehicles, software, phones] = await Promise.all([
    supabase.from("employees").select("id", { count: "exact", head: true }).eq("company_id", companyId).is("archived_at", null),
    supabase
      .from("assets")
      .select("id, name, asset_tag, status, warranty_until, next_inspection_date")
      .eq("company_id", companyId)
      .is("archived_at", null),
    supabase
      .from("asset_assignments")
      .select("id, asset:assets!asset_assignments_asset_fkey(id, name, asset_tag), employee:employees!asset_assignments_employee_fkey!inner(id, first_name, last_name)")
      .eq("company_id", companyId)
      .is("returned_at", null)
      .or(LEFT_COMPANY, { referencedTable: "employee" }),
    supabase
      .from("vehicle_assignments")
      .select("id, vehicle:vehicles!vehicle_assignments_vehicle_fkey(id, registration_number, make), employee:employees!vehicle_assignments_employee_fkey!inner(id, first_name, last_name)")
      .eq("company_id", companyId)
      .is("returned_at", null)
      .or(LEFT_COMPANY, { referencedTable: "employee" }),
    supabase
      .from("phone_subscription_assignments")
      .select("id, subscription:phone_subscriptions!phone_subscription_assignments_subscription_fkey(id, phone_number), employee:employees!phone_subscription_assignments_employee_fkey!inner(id, first_name, last_name)")
      .eq("company_id", companyId)
      .is("returned_at", null)
      .or(LEFT_COMPANY, { referencedTable: "employee" }),
    supabase
      .from("vehicles")
      .select("id, registration_number, make, next_inspection_date, insurance_renewal_date, lease_end_date")
      .eq("company_id", companyId)
      .is("archived_at", null)
      .or(`next_inspection_date.lte.${until},insurance_renewal_date.lte.${until},lease_end_date.lte.${until}`),
    supabase
      .from("software_subscriptions")
      .select("id, renewal_date, plan_name, software:software_catalog(name)")
      .eq("company_id", companyId)
      .eq("status", "active")
      .is("archived_at", null)
      .lte("renewal_date", until),
    supabase
      .from("phone_subscriptions")
      .select("id, phone_number, contract_end")
      .eq("company_id", companyId)
      .eq("status", "active")
      .is("archived_at", null)
      .lte("contract_end", until),
  ]);

  if (employees.error) fail("employees", employees.error);
  if (assets.error) fail("assets", assets.error);
  if (assetLoans.error) fail("asset loans", assetLoans.error);
  if (vehicleLoans.error) fail("vehicle loans", vehicleLoans.error);
  if (phoneHolders.error) fail("phone holders", phoneHolders.error);
  if (vehicles.error) fail("vehicles", vehicles.error);
  if (software.error) fail("software", software.error);
  if (phones.error) fail("phones", phones.error);

  const assetStatusCounts: Partial<Record<AssetStatus, number>> = {};
  for (const asset of assets.data) assetStatusCounts[asset.status] = (assetStatusCounts[asset.status] ?? 0) + 1;

  const toCollect: CollectItem[] = [
    ...assetLoans.data.map((row) => ({
      key: `asset-${row.id}`,
      kind: "Utrustning",
      name: `${row.asset.name} (${row.asset.asset_tag})`,
      href: `${base}/assets/${row.asset.id}`,
      employee: { id: row.employee.id, name: name(row.employee) },
    })),
    ...vehicleLoans.data.map((row) => ({
      key: `vehicle-${row.id}`,
      kind: "Fordon",
      name: `${row.vehicle.registration_number} ${row.vehicle.make}`,
      href: `${base}/vehicles/${row.vehicle.id}`,
      employee: { id: row.employee.id, name: name(row.employee) },
    })),
    ...phoneHolders.data.map((row) => ({
      key: `phone-${row.id}`,
      kind: "Telefonnummer",
      name: row.subscription.phone_number,
      href: `${base}/phones/${row.subscription.id}`,
      employee: { id: row.employee.id, name: name(row.employee) },
    })),
  ];

  const expiries: Expiry[] = [];
  // Inspections, insurance, renewals and contracts show when overdue too;
  // warranties only while they are still running out.
  const add = (key: string, kind: string, itemName: string, date: string | null, href: string, includeOverdue: boolean) => {
    if (!date || date > until) return;
    if (date < today && !includeOverdue) return;
    expiries.push({ key, kind, name: itemName, date, href, overdue: date < today });
  };

  for (const asset of assets.data) {
    const label = `${asset.name} (${asset.asset_tag})`;
    const href = `${base}/assets/${asset.id}`;
    if (asset.status !== "retired" && asset.status !== "lost") {
      add(`asset-inspection-${asset.id}`, "Kontroll/kalibrering", label, asset.next_inspection_date, href, true);
    }
    add(`asset-warranty-${asset.id}`, "Garanti upphör", label, asset.warranty_until, href, false);
  }
  for (const vehicle of vehicles.data) {
    const label = `${vehicle.registration_number} ${vehicle.make}`;
    const href = `${base}/vehicles/${vehicle.id}`;
    add(`vehicle-inspection-${vehicle.id}`, "Besiktning", label, vehicle.next_inspection_date, href, true);
    add(`vehicle-insurance-${vehicle.id}`, "Försäkring förnyas", label, vehicle.insurance_renewal_date, href, true);
    add(`vehicle-lease-${vehicle.id}`, "Leasing upphör", label, vehicle.lease_end_date, href, true);
  }
  for (const subscription of software.data) {
    const label = subscription.plan_name ? `${subscription.software.name} ${subscription.plan_name}` : subscription.software.name;
    add(`software-${subscription.id}`, "Programvara förnyas", label, subscription.renewal_date, `${base}/software/${subscription.id}`, true);
  }
  for (const phone of phones.data) {
    add(`phone-${phone.id}`, "Mobilavtal upphör", phone.phone_number, phone.contract_end, `${base}/phones/${phone.id}`, true);
  }
  expiries.sort((a, b) => a.date.localeCompare(b.date));

  return { employeeCount: employees.count ?? 0, assetStatusCounts, toCollect, expiries };
}
