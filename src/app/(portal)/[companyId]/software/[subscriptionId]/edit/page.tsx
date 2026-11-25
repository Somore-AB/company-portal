import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listManagerOptions } from "@/features/employees/queries";
import { updateSubscription } from "@/features/software/actions";
import { SubscriptionForm } from "@/features/software/components/subscription-form";
import { getSubscription, listCatalog } from "@/features/software/queries";
import { moneyInputValue } from "@/lib/money";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Redigera abonnemang – Företagsportal" };

export default async function EditSubscriptionPage({ params }: PageProps<"/[companyId]/software/[subscriptionId]/edit">) {
  const { companyId: rawCompanyId, subscriptionId: rawSubscriptionId } = await params;
  const companyId = uuidParam(rawCompanyId);
  const subscriptionId = uuidParam(rawSubscriptionId);
  const [subscription, catalog, employees] = await Promise.all([
    getSubscription(companyId, subscriptionId),
    listCatalog(),
    listManagerOptions(companyId),
  ]);
  if (!subscription) notFound();

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">Redigera {subscription.software.name}</h2>
      <SubscriptionForm
        action={updateSubscription.bind(null, companyId, subscriptionId)}
        products={catalog.map(({ id, name }) => ({ id, name }))}
        employees={employees.map((e) => ({ id: e.id, label: `${e.name} (${e.employeeNumber})` }))}
        initialValues={{
          softwareId: subscription.software_id,
          planName: subscription.plan_name ?? "",
          licensingModel: subscription.licensing_model,
          totalSeats: subscription.total_seats !== null ? String(subscription.total_seats) : "",
          cost: moneyInputValue(subscription.cost),
          billingPeriod: subscription.billing_period,
          renewalDate: subscription.renewal_date ?? "",
          ownerEmployeeId: subscription.owner_employee_id ?? "",
          status: subscription.status,
          notes: subscription.notes ?? "",
        }}
        submitLabel="Spara ändringar"
        cancelHref={`/${companyId}/software/${subscriptionId}`}
      />
    </div>
  );
}
