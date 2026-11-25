import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { setEmployeeArchived } from "@/features/employees/actions";
import { employmentStatusLabels } from "@/features/employees/labels";
import { getEmployee } from "@/features/employees/queries";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Anställd – Företagsportal" };

const timestampFormat = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "short" });

export default async function EmployeePage({ params }: PageProps<"/[companyId]/employees/[employeeId]">) {
  const { companyId: rawCompanyId, employeeId: rawEmployeeId } = await params;
  const companyId = uuidParam(rawCompanyId);
  const employee = await getEmployee(companyId, uuidParam(rawEmployeeId));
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
          Arkiverad {timestampFormat.format(new Date(employee.archived_at!))}. Arkiverade anställda visas inte i listan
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

      <section className="grid gap-2">
        <h3 className="font-medium">Utrustning</h3>
        <p className="text-sm text-muted-foreground">Utlämnad utrustning och historik visas här i en senare fas.</p>
      </section>

      <Link href={basePath} className="text-sm underline-offset-4 hover:underline">
        ← Alla anställda
      </Link>
    </div>
  );
}
