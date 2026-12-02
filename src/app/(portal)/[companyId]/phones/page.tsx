import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatPhoneNumber } from "@/features/phones/phone-number";
import { listPhoneSubscriptions } from "@/features/phones/queries";
import { subscriptionStatusLabels } from "@/features/software/labels";
import { formatMoney } from "@/lib/format";
import { ManagedBy } from "@/features/responsibilities/components/managed-by";
import { getAreaLabels } from "@/features/responsibilities/queries";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Telefoni – Företagsportal" };

export default async function PhonesPage({ params, searchParams }: PageProps<"/[companyId]/phones">) {
  const companyId = uuidParam((await params).companyId);
  const archived = (await searchParams).archived === "1";
  const phones = await listPhoneSubscriptions(companyId, archived);
  const basePath = `/${companyId}/phones`;

  const labels = await getAreaLabels();
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="mr-auto text-lg font-semibold">{labels.phones}</h2>
        <ManagedBy companyId={companyId} area="phones" />
        <Link href={`${basePath}/new`} className={buttonVariants()}>
          Nytt abonnemang
        </Link>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <Link href={`/${companyId}/assets?category=phones`} className="underline-offset-4 hover:underline">
          Mobiltelefoner (enheter) →
        </Link>
        <Link href={archived ? basePath : `${basePath}?archived=1`} className="text-muted-foreground underline-offset-4 hover:underline">
          {archived ? "Visa aktuella abonnemang" : "Visa arkiverade abonnemang"}
        </Link>
      </div>

      {phones.length === 0 ? (
        <p className="text-sm text-muted-foreground">Inga abonnemang att visa.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nummer</TableHead>
              <TableHead>Innehavare</TableHead>
              <TableHead>Operatör</TableHead>
              <TableHead>Kostnad</TableHead>
              <TableHead>Avtal till</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {phones.map((phone) => (
              <TableRow key={phone.id}>
                <TableCell>
                  <Link href={`${basePath}/${phone.id}`} className="font-medium hover:underline">
                    {formatPhoneNumber(phone.phoneNumber)}
                  </Link>
                </TableCell>
                <TableCell>
                  {phone.holder ? (
                    <Link href={`/${companyId}/employees/${phone.holder.id}`} className="hover:underline">
                      {phone.holder.name}
                    </Link>
                  ) : (
                    "–"
                  )}
                </TableCell>
                <TableCell>
                  {phone.operator}
                  {phone.planName && <span className="ml-2 text-muted-foreground">{phone.planName}</span>}
                </TableCell>
                <TableCell>{phone.monthlyCost !== null ? `${formatMoney(phone.monthlyCost, phone.currency)} / månad` : "–"}</TableCell>
                <TableCell>{phone.contractEnd ?? "–"}</TableCell>
                <TableCell>{subscriptionStatusLabels[phone.status]}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
