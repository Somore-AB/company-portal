import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HeldItems } from "@/components/held-items";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmployeeAssets } from "@/features/assets/components/employee-assets";
import { listEmployeeAssignments } from "@/features/assets/queries";
import { setEmployeeArchived } from "@/features/employees/actions";
import { employmentStatusLabels } from "@/features/employees/labels";
import { getEmployee } from "@/features/employees/queries";
import { formatPhoneNumber } from "@/features/phones/phone-number";
import { listEmployeePhones } from "@/features/phones/queries";
import { EmployeeLicences } from "@/features/software/components/employee-licences";
import { listEmployeeLicences } from "@/features/software/queries";
import { listEmployeeVehicles } from "@/features/vehicles/queries";
import { formatDateTime } from "@/lib/format";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Anställd – Företagsportal" };

export default async function EmployeePage({ params }: PageProps<"/[companyId]/employees/[employeeId]">) {
  const { companyId: rawCompanyId, employeeId: rawEmployeeId } = await params;
  const companyId = uuidParam(rawCompanyId);
  const employeeId = uuidParam(rawEmployeeId);
  const [employee, assignments, licences, vehicles, phones] = await Promise.all([
    getEmployee(companyId, employeeId),
    listEmployeeAssignments(companyId, employeeId),
    listEmployeeLicences(companyId, employeeId),
    listEmployeeVehicles(companyId, employeeId),
    listEmployeePhones(companyId, employeeId),
  ]);
  if (!employee) notFound();

  const basePath = `/${companyId}/employees`;
  const archived = employee.archived_at !== null;
  const details: [string, React.ReactNode][] = [
    ["Anställningsnummer", employee.employee_number],
    ["Befattning", employee.job_title],
    ["Avdelning", employee.department?.name],
    [
      "Chef",
      employee.manager && (
        <Link href={`${basePath}/${employee.manager.id}`} className="underline-offset-4 hover:underline">
          {employee.manager.first_name} {employee.manager.last_name}
        </Link>
      ),
    ],
    ["Status", employmentStatusLabels[employee.employment_status]],
    ["E-post (arbete)", employee.work_email],
    ["Telefon (arbete)", employee.work_phone],
    ["Startdatum", employee.start_date],
    ["Slutdatum", employee.end_date],
  ];

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">
          {employee.first_name} {employee.last_name}
        </h2>
        <Link href={`${basePath}/${employee.id}/edit`} className={buttonVariants({ variant: "outline" })}>
          Redigera
        </Link>
        <form action={setEmployeeArchived.bind(null, companyId, employee.id, !archived)}>
          <Button type="submit" variant="outline">
            {archived ? "Återställ" : "Arkivera"}
          </Button>
        </form>
      </div>

      {archived && (
        <p className="rounded-lg border bg-muted/50 p-3 text-sm">
          Arkiverad {formatDateTime(employee.archived_at!)}. Arkiverade anställda visas inte i listan
          som standard.
        </p>
      )}

      <dl className="grid max-w-2xl gap-x-6 gap-y-3 text-sm sm:grid-cols-[12rem_1fr]">
        {details.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{value || "–"}</dd>
          </div>
        ))}
      </dl>

      {employee.notes && (
        <section className="grid max-w-2xl gap-2">
          <h3 className="font-medium">Anteckningar</h3>
          <p className="whitespace-pre-wrap text-sm">{employee.notes}</p>
        </section>
      )}

      <EmployeeAssets companyId={companyId} assignments={assignments} />
      <EmployeeLicences companyId={companyId} licences={licences} />
      <HeldItems
        title="Fordon"
        items={vehicles.map((row) => ({
          id: row.id,
          href: `/${companyId}/vehicles/${row.vehicle.id}`,
          name: `${row.vehicle.registrationNumber} ${row.vehicle.make} ${row.vehicle.model ?? ""}`.trim(),
          assignedAt: row.assignedAt,
          returnedAt: row.returnedAt,
        }))}
      />
      <HeldItems
        title="Telefonnummer"
        items={phones.map((row) => ({
          id: row.id,
          href: `/${companyId}/phones/${row.subscription.id}`,
          name: `${formatPhoneNumber(row.subscription.phoneNumber)} (${row.subscription.operator})`,
          assignedAt: row.assignedAt,
          returnedAt: row.returnedAt,
        }))}
      />

      <Link href={basePath} className="text-sm underline-offset-4 hover:underline">
        ← Alla anställda
      </Link>
    </div>
  );
}
