import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import type { EmployeeLicence } from "../queries";

// Per-seat licences only; company-wide subscriptions cover everyone and aren't listed per person.
export function EmployeeLicences({ companyId, licences }: { companyId: string; licences: EmployeeLicence[] }) {
  const current = licences.filter((licence) => licence.unassignedAt === null);
  const history = licences.filter((licence) => licence.unassignedAt !== null);

  return (
    <section className="grid gap-2">
      <h3 className="font-medium">Licenser</h3>
      {licences.length === 0 ? (
        <p className="text-sm text-muted-foreground">Inga licenser.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Programvara</TableHead>
              <TableHead>Tilldelad</TableHead>
              <TableHead>Avslutad</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...current, ...history].map((licence) => (
              <TableRow key={licence.id}>
                <TableCell>
                  <Link href={`/${companyId}/software/${licence.subscription.id}`} className="font-medium hover:underline">
                    {licence.subscription.softwareName}
                  </Link>
                  {licence.subscription.planName && (
                    <span className="ml-2 text-muted-foreground">{licence.subscription.planName}</span>
                  )}
                </TableCell>
                <TableCell>{formatDateTime(licence.assignedAt)}</TableCell>
                <TableCell>{licence.unassignedAt ? formatDateTime(licence.unassignedAt) : "Aktiv"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
