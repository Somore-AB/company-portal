import type { Metadata } from "next";
import { createVehicle } from "@/features/vehicles/actions";
import { VehicleForm } from "@/features/vehicles/components/vehicle-form";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Nytt fordon – Företagsportal" };

export default async function NewVehiclePage({ params }: PageProps<"/[companyId]/vehicles/new">) {
  const companyId = uuidParam((await params).companyId);

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">Nytt fordon</h2>
      <VehicleForm action={createVehicle.bind(null, companyId)} submitLabel="Spara" cancelHref={`/${companyId}/vehicles`} />
    </div>
  );
}
