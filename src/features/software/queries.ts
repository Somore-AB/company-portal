import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { BillingPeriod, LicensingModel, SubscriptionStatus } from "./labels";

// The company_id filters scope the UI to the company in the URL; RLS decides access.

const collator = new Intl.Collator("sv");

export type CatalogItem = { id: string; name: string; vendor: string | null; website: string | null; usage: number };

// Usage counts only subscriptions the caller can see (RLS); the page is Head Admin only.
export async function listCatalog(): Promise<CatalogItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("software_catalog")
    .select("id, name, vendor, website, software_subscriptions(count)")
    .order("name");
  if (error) throw new Error(`Failed to list catalog: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    vendor: row.vendor,
    website: row.website,
    usage: row.software_subscriptions[0]?.count ?? 0,
  }));
}

export type SubscriptionListItem = {
  id: string;
  softwareName: string;
  planName: string | null;
  licensingModel: LicensingModel;
  totalSeats: number | null;
  usedSeats: number;
  cost: number | null;
  currency: string;
  billingPeriod: BillingPeriod;
  renewalDate: string | null;
  status: SubscriptionStatus;
  archived: boolean;
};

async function seatsBySubscription(companyId: string): Promise<Map<string, number>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("software_subscription_seats")
    .select("subscription_id, used_seats")
    .eq("company_id", companyId);
  if (error) throw new Error(`Failed to load seats: ${error.message}`);
  return new Map(data.map((row) => [row.subscription_id ?? "", row.used_seats ?? 0]));
}

export async function listSubscriptions(companyId: string, archived: boolean): Promise<SubscriptionListItem[]> {
  const supabase = await createClient();
  let builder = supabase
    .from("software_subscriptions")
    .select(
      "id, plan_name, licensing_model, total_seats, cost, currency, billing_period, renewal_date, status, archived_at, software:software_catalog(name)",
    )
    .eq("company_id", companyId);
  builder = archived ? builder.not("archived_at", "is", null) : builder.is("archived_at", null);

  const [{ data, error }, seats] = await Promise.all([builder, seatsBySubscription(companyId)]);
  if (error) throw new Error(`Failed to list subscriptions: ${error.message}`);

  return data
    .map((row) => ({
      id: row.id,
      softwareName: row.software.name,
      planName: row.plan_name,
      licensingModel: row.licensing_model,
      totalSeats: row.total_seats,
      usedSeats: seats.get(row.id) ?? 0,
      cost: row.cost,
      currency: row.currency,
      billingPeriod: row.billing_period,
      renewalDate: row.renewal_date,
      status: row.status,
      archived: row.archived_at !== null,
    }))
    .sort((a, b) => collator.compare(a.softwareName, b.softwareName) || collator.compare(a.planName ?? "", b.planName ?? ""));
}

export type SeatRow = {
  id: string;
  assignedAt: string;
  unassignedAt: string | null;
  employee: { id: string; name: string };
};

export async function getSubscription(companyId: string, subscriptionId: string) {
  const supabase = await createClient();
  const { data: subscription, error } = await supabase
    .from("software_subscriptions")
    .select("*, software:software_catalog(id, name, vendor, website), owner:employees!software_subscriptions_owner_fkey(id, first_name, last_name)")
    .eq("company_id", companyId)
    .eq("id", subscriptionId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load subscription: ${error.message}`);
  if (!subscription) return null;

  const { data: assignments, error: seatError } = await supabase
    .from("software_assignments")
    .select("id, assigned_at, unassigned_at, employee:employees!software_assignments_employee_fkey(id, first_name, last_name)")
    .eq("company_id", companyId)
    .eq("subscription_id", subscriptionId)
    .order("assigned_at", { ascending: false });
  if (seatError) throw new Error(`Failed to load seats: ${seatError.message}`);

  const seats: SeatRow[] = assignments.map((row) => ({
    id: row.id,
    assignedAt: row.assigned_at,
    unassignedAt: row.unassigned_at,
    employee: { id: row.employee.id, name: `${row.employee.first_name} ${row.employee.last_name}` },
  }));
  const active = seats.filter((seat) => seat.unassignedAt === null);
  return { ...subscription, active, history: seats.filter((seat) => seat.unassignedAt !== null), usedSeats: active.length };
}

export type Subscription = NonNullable<Awaited<ReturnType<typeof getSubscription>>>;

export type EmployeeLicence = {
  id: string;
  assignedAt: string;
  unassignedAt: string | null;
  subscription: { id: string; softwareName: string; planName: string | null };
};

export async function listEmployeeLicences(companyId: string, employeeId: string): Promise<EmployeeLicence[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("software_assignments")
    .select(
      "id, assigned_at, unassigned_at, subscription:software_subscriptions!software_assignments_subscription_fkey(id, plan_name, software:software_catalog(name))",
    )
    .eq("company_id", companyId)
    .eq("employee_id", employeeId)
    .order("assigned_at", { ascending: false });
  if (error) throw new Error(`Failed to list licences: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    assignedAt: row.assigned_at,
    unassignedAt: row.unassigned_at,
    subscription: { id: row.subscription.id, softwareName: row.subscription.software.name, planName: row.subscription.plan_name },
  }));
}
