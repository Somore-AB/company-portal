import type { Metadata } from "next";
import { createPhoneSubscription } from "@/features/phones/actions";
import { PhoneForm } from "@/features/phones/components/phone-form";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Nytt mobilabonnemang – Företagsportal" };

export default async function NewPhonePage({ params }: PageProps<"/[companyId]/phones/new">) {
  const companyId = uuidParam((await params).companyId);

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">Nytt mobilabonnemang</h2>
      <PhoneForm action={createPhoneSubscription.bind(null, companyId)} submitLabel="Spara" cancelHref={`/${companyId}/phones`} />
    </div>
  );
}
