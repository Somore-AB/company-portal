import type { Metadata } from "next";
import { createEmployee } from "@/features/employees/actions";
import { EmployeeForm } from "@/features/employees/components/employee-form";
import { listDepartments, listManagerOptions } from "@/features/employees/queries";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Ny anställd – Företagsportal" };

export default async function NewEmployeePage({ params }: PageProps<"/[companyId]/employees/new">) {
  const companyId = uuidParam((await params).companyId);
  const [departments, managers] = await Promise.all([listDepartments(companyId), listManagerOptions(companyId)]);

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">Ny anställd</h2>
      <EmployeeForm
        action={createEmployee.bind(null, companyId)}
        departments={departments}
        managers={managers}
        submitLabel="Spara"
        cancelHref={`/${companyId}/employees`}
      />
    </div>
  );
}
