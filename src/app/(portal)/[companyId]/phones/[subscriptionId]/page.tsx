import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArchiveForm, AssignForm } from "@/features/assets/components/loan-forms";
import { listAssignableEmployees } from "@/features/assets/queries";
import { assignPhone, returnPhone, setPhoneSubscriptionArchived } from "@/features/phones/actions";
import { simTypeLabels } from "@/features/phones/labels";
import { formatPhoneNumber } from "@/features/phones/phone-number";
import { getPhoneSubscription } from "@/features/phones/queries";
import { ActionButton } from "@/features/software/components/seat-forms";
import { subscriptionStatusLabels } from "@/features/software/labels";
import { formatDateTime, formatMoney } from "@/lib/format";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Mobilabonnemang – Företagsportal" };

export default async function PhonePage({ params }: PageProps<"/[companyId]/phones/[subscriptionId]">) {
  const { companyId: rawCompanyId, subscriptionId: rawSubscriptionId } = await params;
  const companyId = uuidParam(rawCompanyId);
  const subscriptionId = uuidParam(rawSubscriptionId);
  const phone = await getPhoneSubscription(companyId, subscriptionId);
  if (!phone) notFound();

  const archived = phone.archived_at !== null;
  const canAssign = !phone.active && !archived && phone.status === "active";
  const employees = canAssign ? await listAssignableEmployees(companyId) : [];
  const number = formatPhoneNumber(phone.phone_number);

  const rows: [string, React.ReactNode][] = [
    ["Nummer", number],
    [
      "Innehavare",
      phone.active && (
        <Link href={`/${companyId}/employees/${phone.active.employee.id}`} className="underline-offset-4 hover:underline">
          {phone.active.employee.name}
        </Link>
      ),
    ],
    ["Operatör", phone.operator],
    ["Abonnemang", phone.plan_name],
    ["Datamängd", phone.data_allowance],
    ["SIM", simTypeLabels[phone.sim_type]],
    ["Kostnad", phone.monthly_cost !== null ? `${formatMoney(phone.monthly_cost, phone.currency)} / månad` : null],
    ["Avtal från", phone.contract_start],
    ["Avtal till", phone.contract_end],
    ["Status", subscriptionStatusLabels[phone.status]],
  ];

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">{number}</h2>
        <Link href={`/${companyId}/phones/${phone.id}/edit`} className={buttonVariants({ variant: "outline" })}>
          Redigera
        </Link>
        {!phone.active && (
          <ArchiveForm action={setPhoneSubscriptionArchived.bind(null, companyId, phone.id, !archived)} archived={archived} />
        )}
      </div>

      {archived && <p className="rounded-lg border bg-muted/50 p-3 text-sm">Arkiverat {formatDateTime(phone.archived_at!)}.</p>}

      <dl className="grid max-w-2xl gap-x-6 gap-y-3 text-sm sm:grid-cols-[12rem_1fr]">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{value || "–"}</dd>
          </div>
        ))}
      </dl>

      {phone.notes && (
        <section className="grid max-w-2xl gap-2">
          <h3 className="font-medium">Anteckningar</h3>
          <p className="whitespace-pre-wrap text-sm">{phone.notes}</p>
        </section>
      )}

      <section className="grid gap-3">
        <h3 className="font-medium">Innehavare</h3>
        {phone.active ? (
          <ActionButton
            action={returnPhone.bind(null, companyId, phone.id)}
            label="Återlämna numret"
            confirmText={`Återlämna ${number} från ${phone.active.employee.name}?`}
          />
        ) : canAssign ? (
          <AssignForm
            action={assignPhone.bind(null, companyId, phone.id)}
            employees={employees}
            label="Tilldela numret till"
            submitLabel="Tilldela"
            withNotes={false}
          />
        ) : (
          <p className="text-sm text-muted-foreground">Abonnemanget är uppsagt eller arkiverat.</p>
        )}
      </section>

      {phone.history.length > 0 && (
        <section className="grid gap-3">
          <h3 className="font-medium">Historik</h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Anställd</TableHead>
                <TableHead>Från</TableHead>
                <TableHead>Till</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {phone.history.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link href={`/${companyId}/employees/${row.employee.id}`} className="hover:underline">
                      {row.employee.name}
                    </Link>
                  </TableCell>
                  <TableCell>{formatDateTime(row.assignedAt)}</TableCell>
                  <TableCell>{row.returnedAt ? formatDateTime(row.returnedAt) : "Har nu"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}
    </div>
  );
}
