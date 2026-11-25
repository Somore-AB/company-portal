import "server-only";
import type { SubscriptionStatus } from "@/features/software/labels";
import { createClient } from "@/lib/supabase/server";

// The company_id filters scope the UI to the company in the URL; RLS decides access.

export type PhoneListItem = {
  id: string;
  phoneNumber: string;
  operator: string;
  planName: string | null;
  monthlyCost: number | null;
  currency: string;
  contractEnd: string | null;
  status: SubscriptionStatus;
  holder: { id: string; name: string } | null;
};

export async function listPhoneSubscriptions(companyId: string, archived: boolean): Promise<PhoneListItem[]> {
  const supabase = await createClient();
  let builder = supabase
    .from("phone_subscriptions")
    .select(
      "id, phone_number, operator, plan_name, monthly_cost, currency, contract_end, status, phone_subscription_assignments!phone_subscription_assignments_subscription_fkey(returned_at, employee:employees!phone_subscription_assignments_employee_fkey(id, first_name, last_name))",
    )
    .eq("company_id", companyId)
    .is("phone_subscription_assignments.returned_at", null);
  builder = archived ? builder.not("archived_at", "is", null) : builder.is("archived_at", null);

  const { data, error } = await builder.order("phone_number").limit(1000);
  if (error) throw new Error(`Failed to list phone subscriptions: ${error.message}`);
  return data.map((row) => {
    const employee = row.phone_subscription_assignments[0]?.employee;
    return {
      id: row.id,
      phoneNumber: row.phone_number,
      operator: row.operator,
      planName: row.plan_name,
      monthlyCost: row.monthly_cost,
      currency: row.currency,
      contractEnd: row.contract_end,
      status: row.status,
      holder: employee ? { id: employee.id, name: `${employee.first_name} ${employee.last_name}` } : null,
    };
  });
}

export type PhoneHolder = {
  id: string;
  assignedAt: string;
  returnedAt: string | null;
  employee: { id: string; name: string };
};

export async function getPhoneSubscription(companyId: string, subscriptionId: string) {
  const supabase = await createClient();
  const { data: subscription, error } = await supabase
    .from("phone_subscriptions")
    .select("*")
    .eq("company_id", companyId)
    .eq("id", subscriptionId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load phone subscription: ${error.message}`);
  if (!subscription) return null;

  const { data: holders, error: holderError } = await supabase
    .from("phone_subscription_assignments")
    .select("id, assigned_at, returned_at, employee:employees!phone_subscription_assignments_employee_fkey(id, first_name, last_name)")
    .eq("company_id", companyId)
    .eq("subscription_id", subscriptionId)
    .order("assigned_at", { ascending: false });
  if (holderError) throw new Error(`Failed to load holders: ${holderError.message}`);

  const history: PhoneHolder[] = holders.map((row) => ({
    id: row.id,
    assignedAt: row.assigned_at,
    returnedAt: row.returned_at,
    employee: { id: row.employee.id, name: `${row.employee.first_name} ${row.employee.last_name}` },
  }));
  return { ...subscription, history, active: history.find((row) => row.returnedAt === null) ?? null };
}

export type EmployeePhone = {
  id: string;
  assignedAt: string;
  returnedAt: string | null;
  subscription: { id: string; phoneNumber: string; operator: string };
};

export async function listEmployeePhones(companyId: string, employeeId: string): Promise<EmployeePhone[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("phone_subscription_assignments")
    .select(
      "id, assigned_at, returned_at, subscription:phone_subscriptions!phone_subscription_assignments_subscription_fkey(id, phone_number, operator)",
    )
    .eq("company_id", companyId)
    .eq("employee_id", employeeId)
    .order("assigned_at", { ascending: false });
  if (error) throw new Error(`Failed to list employee phone numbers: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    assignedAt: row.assigned_at,
    returnedAt: row.returned_at,
    subscription: { id: row.subscription.id, phoneNumber: row.subscription.phone_number, operator: row.subscription.operator },
  }));
}
