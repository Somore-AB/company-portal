import type { Metadata } from "next";
import { createDepartment, deleteDepartment, renameDepartment } from "@/features/employees/actions";
import { DepartmentRow } from "@/features/employees/components/department-row";
import { NewDepartmentForm } from "@/features/employees/components/new-department-form";
import { listDepartments } from "@/features/employees/queries";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Avdelningar – Företagsportal" };

export default async function DepartmentsPage({ params }: PageProps<"/[companyId]/departments">) {
  const companyId = uuidParam((await params).companyId);
  const departments = await listDepartments(companyId);

  return (
    <div className="grid gap-6">
      <h2 className="text-lg font-semibold">Avdelningar</h2>
      <NewDepartmentForm action={createDepartment.bind(null, companyId)} />
      {departments.length === 0 ? (
        <p className="text-sm text-muted-foreground">Det finns inga avdelningar ännu.</p>
      ) : (
        <ul className="grid max-w-2xl gap-2">
          {departments.map((department) => (
            <DepartmentRow
              key={department.id}
              department={department}
              renameAction={renameDepartment.bind(null, companyId, department.id)}
              deleteAction={deleteDepartment.bind(null, companyId, department.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
