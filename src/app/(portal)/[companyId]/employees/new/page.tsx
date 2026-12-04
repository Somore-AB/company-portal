import type { Metadata } from "next";
import { createEmployee } from "@/features/employees/actions";
import { EmployeeForm } from "@/features/employees/components/employee-form";
import { listAdminContacts, listDepartments } from "@/features/employees/queries";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Ny anställd – Företagsportal" };

export default async function NewEmployeePage({ params }: PageProps<"/[companyId]/employees/new">) {
  const companyId = uuidParam((await params).companyId);
  const [departments, contacts] = await Promise.all([listDepartments(companyId), listAdminContacts(companyId)]);

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">Ny anställd</h2>
      <EmployeeForm
        action={createEmployee.bind(null, companyId)}
        departments={departments}
        admins={contacts.filter((contact) => contact.hasAccess)}
        submitLabel="Spara"
        cancelHref={`/${companyId}/employees`}
      />
    </div>
  );
}
