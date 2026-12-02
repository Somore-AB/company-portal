import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { billingPeriodSuffix, licensingModelLabels, subscriptionStatusLabels } from "@/features/software/labels";
import { listSubscriptions } from "@/features/software/queries";
import { formatMoney } from "@/lib/format";
import { ManagedBy } from "@/features/responsibilities/components/managed-by";
import { getAreaLabels } from "@/features/responsibilities/queries";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Programvara och licenser – Företagsportal" };

export default async function SoftwarePage({ params, searchParams }: PageProps<"/[companyId]/software">) {
  const companyId = uuidParam((await params).companyId);
  const archived = (await searchParams).archived === "1";
  const subscriptions = await listSubscriptions(companyId, archived);
  const basePath = `/${companyId}/software`;

  const labels = await getAreaLabels();
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="mr-auto text-lg font-semibold">{labels.software}</h2>
        <ManagedBy companyId={companyId} area="software" />
        <Link href={`${basePath}/new`} className={buttonVariants()}>
          Nytt abonnemang
        </Link>
      </div>
      <Link href={archived ? basePath : `${basePath}?archived=1`} className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        {archived ? "Visa aktuella abonnemang" : "Visa arkiverade abonnemang"}
      </Link>

      {subscriptions.length === 0 ? (
        <p className="text-sm text-muted-foreground">Det finns inga abonnemang att visa.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Produkt</TableHead>
              <TableHead>Licensmodell</TableHead>
              <TableHead>Licenser</TableHead>
              <TableHead>Kostnad</TableHead>
              <TableHead>Förnyas</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {subscriptions.map((subscription) => (
              <TableRow key={subscription.id}>
                <TableCell>
                  <Link href={`${basePath}/${subscription.id}`} className="font-medium hover:underline">
                    {subscription.softwareName}
                  </Link>
                  {subscription.planName && <span className="ml-2 text-muted-foreground">{subscription.planName}</span>}
                </TableCell>
                <TableCell>{licensingModelLabels[subscription.licensingModel]}</TableCell>
                <TableCell>
                  {subscription.totalSeats === null
                    ? "–"
                    : `${subscription.usedSeats} av ${subscription.totalSeats} (${subscription.totalSeats - subscription.usedSeats} lediga)`}
                </TableCell>
                <TableCell>
                  {subscription.cost === null
                    ? "–"
                    : `${formatMoney(subscription.cost, subscription.currency)} ${billingPeriodSuffix[subscription.billingPeriod]}`}
                </TableCell>
                <TableCell>{subscription.renewalDate ?? "–"}</TableCell>
                <TableCell>{subscriptionStatusLabels[subscription.status]}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
