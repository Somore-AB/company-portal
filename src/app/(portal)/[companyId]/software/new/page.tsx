import type { Metadata } from "next";
import { listManagerOptions } from "@/features/employees/queries";
import { createSubscription } from "@/features/software/actions";
import { SubscriptionForm } from "@/features/software/components/subscription-form";
import { listCatalog } from "@/features/software/queries";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Nytt abonnemang – Företagsportal" };

export default async function NewSubscriptionPage({ params }: PageProps<"/[companyId]/software/new">) {
  const companyId = uuidParam((await params).companyId);
  const [catalog, employees] = await Promise.all([listCatalog(), listManagerOptions(companyId)]);

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">Nytt abonnemang</h2>
      {catalog.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Programvarukatalogen är tom. Be en huvudadministratör lägga till produkten först.
        </p>
      ) : (
        <SubscriptionForm
          action={createSubscription.bind(null, companyId)}
          products={catalog.map(({ id, name }) => ({ id, name }))}
          employees={employees.map((e) => ({ id: e.id, label: `${e.name} (${e.employeeNumber})` }))}
          submitLabel="Spara"
          cancelHref={`/${companyId}/software`}
        />
      )}
    </div>
  );
}
