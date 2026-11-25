import type { Metadata } from "next";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AuditChanges } from "@/features/audit/components/audit-changes";
import { AuditFilters } from "@/features/audit/components/audit-filters";
import { auditActionLabel, auditTableLabel } from "@/features/audit/labels";
import { AUDIT_PAGE_SIZE, listAuditEntries } from "@/features/audit/queries";
import { auditQuerySchema, type AuditQuery } from "@/features/audit/schemas";
import { listCompanies } from "@/features/companies/queries";
import { requireHeadAdmin } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Granskningslogg – Företagsportal" };

function pageHref(query: AuditQuery, page: number): string {
  const params = new URLSearchParams();
  for (const key of ["company", "table", "action", "from", "to"] as const) {
    const value = query[key];
    if (value) params.set(key, value);
  }
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `/admin/audit?${search}` : "/admin/audit";
}

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  await requireHeadAdmin();
  const query = auditQuerySchema.parse(await searchParams);
  const [{ rows, total, outOfRange }, companies] = await Promise.all([listAuditEntries(query), listCompanies()]);
  const companyNames = new Map(companies.map((company) => [company.id, company.name]));
  const pageCount = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">Granskningslogg</h2>
      <AuditFilters query={query} companies={companies} />

      {outOfRange ? (
        <p className="text-sm text-muted-foreground">
          Sidan finns inte. <Link href={pageHref(query, 1)} className="underline">Till första sidan</Link>
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Inga händelser matchar filtret.</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {total === 1 ? "1 händelse" : `${total.toLocaleString("sv-SE")} händelser`}
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tid</TableHead>
                <TableHead>Utförd av</TableHead>
                <TableHead>Företag</TableHead>
                <TableHead>Typ</TableHead>
                <TableHead>Händelse</TableHead>
                <TableHead>Ändringar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id} className="align-top">
                  <TableCell>{formatDateTime(row.createdAt)}</TableCell>
                  <TableCell>{row.actorId ? (row.actorName ?? "Borttagen användare") : "System"}</TableCell>
                  <TableCell>{row.companyId ? (companyNames.get(row.companyId) ?? "–") : "–"}</TableCell>
                  <TableCell>{auditTableLabel(row.tableName)}</TableCell>
                  <TableCell>{auditActionLabel(row.action)}</TableCell>
                  <TableCell className="whitespace-normal">
                    <AuditChanges oldData={row.oldData} newData={row.newData} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pageCount > 1 && (
            <nav className="flex items-center gap-3 text-sm" aria-label="Sidor">
              {query.page > 1 && <Link href={pageHref(query, query.page - 1)} className="underline">Föregående</Link>}
              <span className="text-muted-foreground">
                Sida {query.page} av {pageCount}
              </span>
              {query.page < pageCount && <Link href={pageHref(query, query.page + 1)} className="underline">Nästa</Link>}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
