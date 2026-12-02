import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmployeeFilters } from "@/features/employees/components/employee-filters";
import { employmentStatusLabels } from "@/features/employees/labels";
import { EMPLOYEES_PAGE_SIZE, listDepartments, listEmployees } from "@/features/employees/queries";
import { employeeListQuerySchema, type EmployeeListQuery } from "@/features/employees/schemas";
import { ManagedBy } from "@/features/responsibilities/components/managed-by";
import { getAreaLabels } from "@/features/responsibilities/queries";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Anställda – Företagsportal" };

function pageHref(basePath: string, query: EmployeeListQuery, page: number): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.status) params.set("status", query.status);
  if (query.department) params.set("department", query.department);
  if (query.archived) params.set("archived", query.archived);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `${basePath}?${search}` : basePath;
}

export default async function EmployeesPage({ params, searchParams }: PageProps<"/[companyId]/employees">) {
  const companyId = uuidParam((await params).companyId);
  const query = employeeListQuerySchema.parse(await searchParams);
  const basePath = `/${companyId}/employees`;

  const [{ rows, total, outOfRange }, departments] = await Promise.all([
    listEmployees(companyId, query),
    listDepartments(companyId),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / EMPLOYEES_PAGE_SIZE));

  const labels = await getAreaLabels();
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="mr-auto text-lg font-semibold">{labels.employees}</h2>
        <ManagedBy companyId={companyId} area="employees" />
        <Link href={`${basePath}/new`} className={buttonVariants()}>
          Ny anställd
        </Link>
      </div>

      <EmployeeFilters basePath={basePath} query={query} departments={departments} />

      {outOfRange ? (
        <p className="text-sm text-muted-foreground">
          Sidan finns inte. <Link href={pageHref(basePath, query, 1)} className="underline">Till första sidan</Link>
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Inga anställda matchar filtret.</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {total === 1 ? "1 anställd" : `${total.toLocaleString("sv-SE")} anställda`}
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Namn</TableHead>
                <TableHead>Anst.nr</TableHead>
                <TableHead>Befattning</TableHead>
                <TableHead>Avdelning</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((employee) => (
                <TableRow key={employee.id}>
                  <TableCell>
                    <Link href={`${basePath}/${employee.id}`} className="font-medium hover:underline">
                      {employee.lastName}, {employee.firstName}
                    </Link>
                    {employee.archived && <span className="ml-2 text-xs text-muted-foreground">Arkiverad</span>}
                  </TableCell>
                  <TableCell>{employee.employeeNumber}</TableCell>
                  <TableCell>{employee.jobTitle}</TableCell>
                  <TableCell>{employee.departmentName}</TableCell>
                  <TableCell>{employmentStatusLabels[employee.status]}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pageCount > 1 && (
            <nav className="flex items-center gap-3 text-sm" aria-label="Sidor">
              {query.page > 1 && <Link href={pageHref(basePath, query, query.page - 1)} className="underline">Föregående</Link>}
              <span className="text-muted-foreground">
                Sida {query.page} av {pageCount}
              </span>
              {query.page < pageCount && <Link href={pageHref(basePath, query, query.page + 1)} className="underline">Nästa</Link>}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
