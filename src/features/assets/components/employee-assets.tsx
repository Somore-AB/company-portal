import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import { assetStatusLabels, assetTypeLabels } from "../labels";
import type { EmployeeAssignment } from "../queries";

type Props = { companyId: string; assignments: EmployeeAssignment[] };

// Everything an employee holds now, and what they have held before.
export function EmployeeAssets({ companyId, assignments }: Props) {
  const current = assignments.filter((row) => row.returnedAt === null);
  const history = assignments.filter((row) => row.returnedAt !== null);

  return (
    <div className="grid gap-6">
      <section className="grid gap-2">
        <h3 className="font-medium">Utlämnad utrustning</h3>
        {current.length === 0 ? (
          <p className="text-sm text-muted-foreground">Inget utlämnat just nu.</p>
        ) : (
          <AssignmentTable companyId={companyId} rows={current} showReturn={false} />
        )}
      </section>
      <section className="grid gap-2">
        <h3 className="font-medium">Historik</h3>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ingen tidigare utrustning.</p>
        ) : (
          <AssignmentTable companyId={companyId} rows={history} showReturn />
        )}
      </section>
    </div>
  );
}

function AssignmentTable({ companyId, rows, showReturn }: { companyId: string; rows: EmployeeAssignment[]; showReturn: boolean }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Utrustning</TableHead>
          <TableHead>Tagg</TableHead>
          <TableHead>Typ</TableHead>
          <TableHead>Utlämnad</TableHead>
          {showReturn && <TableHead>Återlämnad</TableHead>}
          {showReturn && <TableHead>Skick</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>
              <Link href={`/${companyId}/assets/${row.asset.id}`} className="font-medium hover:underline">
                {row.asset.name}
              </Link>
            </TableCell>
            <TableCell>{row.asset.assetTag}</TableCell>
            <TableCell>{assetTypeLabels[row.asset.type]}</TableCell>
            <TableCell>{formatDateTime(row.assignedAt)}</TableCell>
            {showReturn && <TableCell>{row.returnedAt ? formatDateTime(row.returnedAt) : "–"}</TableCell>}
            {showReturn && <TableCell>{row.returnStatus ? assetStatusLabels[row.returnStatus] : "–"}</TableCell>}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
