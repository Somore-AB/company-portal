import type { Metadata } from "next";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { roleLabels, userStatusLabels } from "@/features/admin-users/labels";
import { listAdminUsers } from "@/features/admin-users/queries";
import { listCompanies } from "@/features/companies/queries";
import { requireHeadAdmin } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Användare – Företagsportal" };

export default async function UsersPage() {
  await requireHeadAdmin();
  const [users, companies] = await Promise.all([listAdminUsers(), listCompanies()]);
  const companyNames = new Map(companies.map((company) => [company.id, company.name]));

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">Användare</h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Namn</TableHead>
            <TableHead>Behörighet</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Tvåstegsverifiering</TableHead>
            <TableHead>Senast inloggad</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell>
                <Link href={`/admin/users/${user.id}`} className="font-medium hover:underline">
                  {user.fullName || user.email}
                </Link>
                <div className="text-xs text-muted-foreground">{user.email}</div>
              </TableCell>
              <TableCell className="whitespace-normal">
                {user.isHeadAdmin
                  ? roleLabels.head_admin
                  : user.companyIds.length > 0
                    ? `${roleLabels.company_admin}: ${user.companyIds.map((id) => companyNames.get(id) ?? "–").join(", ")}`
                    : "Ingen"}
              </TableCell>
              <TableCell>{userStatusLabels[user.status]}</TableCell>
              <TableCell>{user.mfaEnabled ? "Aktiverad" : "Inte aktiverad"}</TableCell>
              <TableCell>{user.lastSignInAt ? formatDateTime(user.lastSignInAt) : "–"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
