import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listManagerOptions } from "@/features/employees/queries";
import { assignSeat, setSubscriptionArchived, unassignSeat } from "@/features/software/actions";
import { ActionButton, AssignSeatForm } from "@/features/software/components/seat-forms";
import { billingPeriodSuffix, licensingModelLabels, subscriptionStatusLabels } from "@/features/software/labels";
import { getSubscription } from "@/features/software/queries";
import { formatDateTime, formatMoney } from "@/lib/format";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Abonnemang – Företagsportal" };

export default async function SubscriptionPage({ params }: PageProps<"/[companyId]/software/[subscriptionId]">) {
  const { companyId: rawCompanyId, subscriptionId: rawSubscriptionId } = await params;
  const companyId = uuidParam(rawCompanyId);
  const subscriptionId = uuidParam(rawSubscriptionId);
  const subscription = await getSubscription(companyId, subscriptionId);
  if (!subscription) notFound();

  const archived = subscription.archived_at !== null;
  const perSeat = subscription.licensing_model === "per_seat";
  const seatsLeft = perSeat ? (subscription.total_seats ?? 0) - subscription.usedSeats : 0;
  const canAssign = perSeat && !archived && subscription.status === "active" && seatsLeft > 0;
  const holders = new Set(subscription.active.map((seat) => seat.employee.id));
  const employees = canAssign
    ? (await listManagerOptions(companyId))
        .filter((e) => !holders.has(e.id))
        .map((e) => ({ id: e.id, label: `${e.name} (${e.employeeNumber})` }))
    : [];

  const rows: [string, React.ReactNode][] = [
    ["Produkt", subscription.software.name],
    ["Leverantör", subscription.software.vendor],
    [
      "Webbplats",
      subscription.software.website && (
        <a href={subscription.software.website} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
          {subscription.software.website}
        </a>
      ),
    ],
    ["Plan", subscription.plan_name],
    ["Licensmodell", licensingModelLabels[subscription.licensing_model]],
    ["Licenser", perSeat ? `${subscription.usedSeats} av ${subscription.total_seats} (${seatsLeft} lediga)` : "Gäller hela företaget"],
    [
      "Kostnad",
      subscription.cost !== null &&
        `${formatMoney(subscription.cost, subscription.currency)} ${billingPeriodSuffix[subscription.billing_period]}`,
    ],
    ["Förnyas", subscription.renewal_date],
    [
      "Ansvarig",
      subscription.owner && (
        <Link href={`/${companyId}/employees/${subscription.owner.id}`} className="underline-offset-4 hover:underline">
          {subscription.owner.first_name} {subscription.owner.last_name}
        </Link>
      ),
    ],
    ["Status", subscriptionStatusLabels[subscription.status]],
  ];

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">
          {subscription.software.name}
          {subscription.plan_name && <span className="ml-2 font-normal text-muted-foreground">{subscription.plan_name}</span>}
        </h2>
        <Link href={`/${companyId}/software/${subscription.id}/edit`} className={buttonVariants({ variant: "outline" })}>
          Redigera
        </Link>
        <ActionButton
          action={setSubscriptionArchived.bind(null, companyId, subscription.id, !archived)}
          label={archived ? "Återställ" : "Arkivera"}
        />
      </div>

      {archived && (
        <p className="rounded-lg border bg-muted/50 p-3 text-sm">Arkiverat {formatDateTime(subscription.archived_at!)}.</p>
      )}

      <dl className="grid max-w-2xl gap-x-6 gap-y-3 text-sm sm:grid-cols-[12rem_1fr]">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{value || "–"}</dd>
          </div>
        ))}
      </dl>

      {subscription.notes && (
        <section className="grid max-w-2xl gap-2">
          <h3 className="font-medium">Anteckningar</h3>
          <p className="whitespace-pre-wrap text-sm">{subscription.notes}</p>
        </section>
      )}

      {perSeat && (
        <section className="grid gap-3">
          <h3 className="font-medium">Licensinnehavare</h3>
          {subscription.active.length === 0 ? (
            <p className="text-sm text-muted-foreground">Inga licenser är tilldelade.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Anställd</TableHead>
                  <TableHead>Tilldelad</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {subscription.active.map((seat) => (
                  <TableRow key={seat.id}>
                    <TableCell>
                      <Link href={`/${companyId}/employees/${seat.employee.id}`} className="hover:underline">
                        {seat.employee.name}
                      </Link>
                    </TableCell>
                    <TableCell>{formatDateTime(seat.assignedAt)}</TableCell>
                    <TableCell className="text-right">
                      <ActionButton
                        action={unassignSeat.bind(null, companyId, subscription.id, seat.id)}
                        label="Avsluta licens"
                        confirmText={`Avsluta licensen för ${seat.employee.name}?`}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {canAssign ? (
            <AssignSeatForm action={assignSeat.bind(null, companyId, subscription.id)} employees={employees} />
          ) : (
            <p className="text-sm text-muted-foreground">
              {archived || subscription.status !== "active"
                ? "Abonnemanget är uppsagt eller arkiverat, så inga nya licenser kan tilldelas."
                : "Alla licenser är tilldelade. Öka antalet licenser eller avsluta en tilldelning."}
            </p>
          )}
        </section>
      )}

      {subscription.history.length > 0 && (
        <section className="grid gap-3">
          <h3 className="font-medium">Tidigare licensinnehavare</h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Anställd</TableHead>
                <TableHead>Tilldelad</TableHead>
                <TableHead>Avslutad</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subscription.history.map((seat) => (
                <TableRow key={seat.id}>
                  <TableCell>{seat.employee.name}</TableCell>
                  <TableCell>{formatDateTime(seat.assignedAt)}</TableCell>
                  <TableCell>{seat.unassignedAt ? formatDateTime(seat.unassignedAt) : "–"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}
    </div>
  );
}
