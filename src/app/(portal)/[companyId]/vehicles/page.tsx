import type { Metadata } from "next";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { vehicleStatusLabels } from "@/features/vehicles/labels";
import { listVehicles } from "@/features/vehicles/queries";
import { ManagedBy } from "@/features/responsibilities/components/managed-by";
import { getAreaLabels } from "@/features/responsibilities/queries";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Fordon – Företagsportal" };

export default async function VehiclesPage({ params, searchParams }: PageProps<"/[companyId]/vehicles">) {
  const companyId = uuidParam((await params).companyId);
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.slice(0, 20) : "";
  const archived = query.archived === "1";
  const vehicles = await listVehicles(companyId, { q, archived });
  const basePath = `/${companyId}/vehicles`;

  const labels = await getAreaLabels();
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="mr-auto text-lg font-semibold">{labels.vehicles}</h2>
        <ManagedBy companyId={companyId} area="vehicles" />
        <Link href={`${basePath}/new`} className={buttonVariants()}>
          Nytt fordon
        </Link>
      </div>

      <form method="get" action={basePath} className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="q">Registreringsnummer</Label>
          <Input id="q" name="q" type="search" defaultValue={q} className="w-48" />
        </div>
        <Label className="h-8 font-normal">
          <input type="checkbox" name="archived" value="1" defaultChecked={archived} />
          Visa arkiverade
        </Label>
        <Button type="submit" variant="secondary">
          Sök
        </Button>
      </form>

      {vehicles.length === 0 ? (
        <p className="text-sm text-muted-foreground">Inga fordon att visa.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Reg.nr</TableHead>
              <TableHead>Fordon</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Förare</TableHead>
              <TableHead>Nästa besiktning</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {vehicles.map((vehicle) => (
              <TableRow key={vehicle.id}>
                <TableCell>
                  <Link href={`${basePath}/${vehicle.id}`} className="font-medium hover:underline">
                    {vehicle.registrationNumber}
                  </Link>
                </TableCell>
                <TableCell>
                  {vehicle.make} {vehicle.model}
                </TableCell>
                <TableCell>{vehicleStatusLabels[vehicle.status]}</TableCell>
                <TableCell>
                  {vehicle.holder ? (
                    <Link href={`/${companyId}/employees/${vehicle.holder.id}`} className="hover:underline">
                      {vehicle.holder.name}
                    </Link>
                  ) : (
                    "–"
                  )}
                </TableCell>
                <TableCell>{vehicle.nextInspectionDate ?? "–"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
