import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { updateEmployee } from "@/features/employees/actions";
import { EmployeeForm } from "@/features/employees/components/employee-form";
import { getEmployee, listAdminContacts, listDepartments } from "@/features/employees/queries";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Redigera anställd – Företagsportal" };

export default async function EditEmployeePage({ params }: PageProps<"/[companyId]/employees/[employeeId]/edit">) {
  const { companyId: rawCompanyId, employeeId: rawEmployeeId } = await params;
  const companyId = uuidParam(rawCompanyId);
  const employeeId = uuidParam(rawEmployeeId);

  const [employee, departments, contacts] = await Promise.all([
    getEmployee(companyId, employeeId),
    listDepartments(companyId),
    listAdminContacts(companyId),
  ]);
  if (!employee) notFound();

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">
        Redigera {employee.first_name} {employee.last_name}
      </h2>
      <EmployeeForm
        action={updateEmployee.bind(null, companyId, employeeId)}
        departments={departments}
        admins={contacts.filter((contact) => contact.hasAccess || contact.id === employee.responsible_user_id)}
        initialValues={{
          employeeNumber: employee.employee_number,
          firstName: employee.first_name,
          lastName: employee.last_name,
          workEmail: employee.work_email ?? "",
          workPhone: employee.work_phone ?? "",
          jobTitle: employee.job_title ?? "",
          departmentId: employee.department_id ?? "",
          responsibleId: employee.responsible_user_id ?? "",
          employmentStatus: employee.employment_status,
          startDate: employee.start_date ?? "",
          endDate: employee.end_date ?? "",
          notes: employee.notes ?? "",
        }}
        submitLabel="Spara ändringar"
        cancelHref={`/${companyId}/employees/${employeeId}`}
      />
    </div>
  );
}
