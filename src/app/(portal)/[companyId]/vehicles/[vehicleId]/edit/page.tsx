import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { updateVehicle } from "@/features/vehicles/actions";
import { VehicleForm } from "@/features/vehicles/components/vehicle-form";
import { getVehicle } from "@/features/vehicles/queries";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Redigera fordon – Företagsportal" };

export default async function EditVehiclePage({ params }: PageProps<"/[companyId]/vehicles/[vehicleId]/edit">) {
  const { companyId: rawCompanyId, vehicleId: rawVehicleId } = await params;
  const companyId = uuidParam(rawCompanyId);
  const vehicleId = uuidParam(rawVehicleId);
  const vehicle = await getVehicle(companyId, vehicleId);
  if (!vehicle) notFound();

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">Redigera {vehicle.registration_number}</h2>
      <VehicleForm
        action={updateVehicle.bind(null, companyId, vehicleId)}
        isAssigned={vehicle.status === "assigned"}
        initialValues={{
          registrationNumber: vehicle.registration_number,
          make: vehicle.make,
          model: vehicle.model ?? "",
          modelYear: vehicle.model_year !== null ? String(vehicle.model_year) : "",
          fuelType: vehicle.fuel_type ?? "",
          ownership: vehicle.ownership,
          leaseEndDate: vehicle.lease_end_date ?? "",
          insurer: vehicle.insurer ?? "",
          insuranceRenewalDate: vehicle.insurance_renewal_date ?? "",
          nextInspectionDate: vehicle.next_inspection_date ?? "",
          mileage: vehicle.mileage !== null ? String(vehicle.mileage) : "",
          status: vehicle.status,
          fuelCardRef: vehicle.fuel_card_ref ?? "",
          notes: vehicle.notes ?? "",
        }}
        submitLabel="Spara ändringar"
        cancelHref={`/${companyId}/vehicles/${vehicleId}`}
      />
    </div>
  );
}
