import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { assetOwnershipLabels } from "@/features/assets/labels";
import { ArchiveForm, AssignForm, ReturnForm } from "@/features/assets/components/loan-forms";
import { listAssignableEmployees } from "@/features/assets/queries";
import { assignVehicle, returnVehicle, setVehicleArchived } from "@/features/vehicles/actions";
import { fuelTypeLabels, vehicleStatusLabels } from "@/features/vehicles/labels";
import { getVehicle } from "@/features/vehicles/queries";
import { formatDateTime } from "@/lib/format";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Fordon – Företagsportal" };

export default async function VehiclePage({ params }: PageProps<"/[companyId]/vehicles/[vehicleId]">) {
  const { companyId: rawCompanyId, vehicleId: rawVehicleId } = await params;
  const companyId = uuidParam(rawCompanyId);
  const vehicleId = uuidParam(rawVehicleId);
  const vehicle = await getVehicle(companyId, vehicleId);
  if (!vehicle) notFound();

  const archived = vehicle.archived_at !== null;
  const canLend = !archived && vehicle.status === "in_stock";
  const employees = canLend ? await listAssignableEmployees(companyId) : [];

  const rows: [string, React.ReactNode][] = [
    ["Registreringsnummer", vehicle.registration_number],
    ["Märke och modell", `${vehicle.make} ${vehicle.model ?? ""}`.trim()],
    ["Årsmodell", vehicle.model_year],
    ["Drivmedel", vehicle.fuel_type && fuelTypeLabels[vehicle.fuel_type]],
    ["Status", vehicleStatusLabels[vehicle.status]],
    [
      "Förare",
      vehicle.active && (
        <Link href={`/${companyId}/employees/${vehicle.active.employee.id}`} className="underline-offset-4 hover:underline">
          {vehicle.active.employee.name}
        </Link>
      ),
    ],
    ["Mätarställning", vehicle.mileage !== null ? `${vehicle.mileage.toLocaleString("sv-SE")} km` : null],
    ["Ägandeform", assetOwnershipLabels[vehicle.ownership]],
    ["Leasing upphör", vehicle.lease_end_date],
    ["Försäkringsbolag", vehicle.insurer],
    ["Försäkring förnyas", vehicle.insurance_renewal_date],
    ["Nästa besiktning", vehicle.next_inspection_date],
    ["Drivmedelskort", vehicle.fuel_card_ref],
  ];

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">
          {vehicle.registration_number} <span className="font-normal text-muted-foreground">{vehicle.make}</span>
        </h2>
        <Link href={`/${companyId}/vehicles/${vehicle.id}/edit`} className={buttonVariants({ variant: "outline" })}>
          Redigera
        </Link>
        {vehicle.status !== "assigned" && (
          <ArchiveForm action={setVehicleArchived.bind(null, companyId, vehicle.id, !archived)} archived={archived} />
        )}
      </div>

      {archived && <p className="rounded-lg border bg-muted/50 p-3 text-sm">Arkiverat {formatDateTime(vehicle.archived_at!)}.</p>}

      <dl className="grid max-w-2xl gap-x-6 gap-y-3 text-sm sm:grid-cols-[14rem_1fr]">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{value || "–"}</dd>
          </div>
        ))}
      </dl>

      {vehicle.notes && (
        <section className="grid max-w-2xl gap-2">
          <h3 className="font-medium">Anteckningar</h3>
          <p className="whitespace-pre-wrap text-sm">{vehicle.notes}</p>
        </section>
      )}

      <section className="grid gap-3">
        <h3 className="font-medium">Utlämning</h3>
        {vehicle.active ? (
          <ReturnForm action={returnVehicle.bind(null, companyId, vehicle.id)} statusLabels={vehicleStatusLabels} />
        ) : canLend ? (
          <AssignForm action={assignVehicle.bind(null, companyId, vehicle.id)} employees={employees} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Fordonet kan inte lämnas ut med status {vehicleStatusLabels[vehicle.status].toLowerCase()}
            {archived ? " eller när det är arkiverat" : ""}.
          </p>
        )}
      </section>

      <section className="grid gap-3">
        <h3 className="font-medium">Historik</h3>
        {vehicle.history.length === 0 ? (
          <p className="text-sm text-muted-foreground">Fordonet har inte lämnats ut.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Förare</TableHead>
                <TableHead>Utlämnad</TableHead>
                <TableHead>Återlämnad</TableHead>
                <TableHead>Skick</TableHead>
                <TableHead>Anteckning</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vehicle.history.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link href={`/${companyId}/employees/${row.employee.id}`} className="hover:underline">
                      {row.employee.name}
                    </Link>
                  </TableCell>
                  <TableCell>{formatDateTime(row.assignedAt)}</TableCell>
                  <TableCell>{row.returnedAt ? formatDateTime(row.returnedAt) : "Utlämnat nu"}</TableCell>
                  <TableCell>{row.returnStatus ? vehicleStatusLabels[row.returnStatus] : "–"}</TableCell>
                  <TableCell className="whitespace-normal">{row.notes ?? "–"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
