import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { updatePhoneSubscription } from "@/features/phones/actions";
import { PhoneForm } from "@/features/phones/components/phone-form";
import { formatPhoneNumber } from "@/features/phones/phone-number";
import { getPhoneSubscription } from "@/features/phones/queries";
import { moneyInputValue } from "@/lib/money";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Redigera mobilabonnemang – Företagsportal" };

export default async function EditPhonePage({ params }: PageProps<"/[companyId]/phones/[subscriptionId]/edit">) {
  const { companyId: rawCompanyId, subscriptionId: rawSubscriptionId } = await params;
  const companyId = uuidParam(rawCompanyId);
  const subscriptionId = uuidParam(rawSubscriptionId);
  const phone = await getPhoneSubscription(companyId, subscriptionId);
  if (!phone) notFound();

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">Redigera {formatPhoneNumber(phone.phone_number)}</h2>
      <PhoneForm
        action={updatePhoneSubscription.bind(null, companyId, subscriptionId)}
        initialValues={{
          phoneNumber: phone.phone_number,
          operator: phone.operator,
          planName: phone.plan_name ?? "",
          dataAllowance: phone.data_allowance ?? "",
          simType: phone.sim_type,
          monthlyCost: moneyInputValue(phone.monthly_cost),
          contractStart: phone.contract_start ?? "",
          contractEnd: phone.contract_end ?? "",
          status: phone.status,
          notes: phone.notes ?? "",
        }}
        submitLabel="Spara ändringar"
        cancelHref={`/${companyId}/phones/${subscriptionId}`}
      />
    </div>
  );
}
