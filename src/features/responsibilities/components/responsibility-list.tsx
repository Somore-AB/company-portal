import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CompanyModule } from "@/features/companies/labels";
import { getCurrentAdmin } from "@/lib/auth/session";
import { customAreaKey, fixedAreas, isAreaEnabled, sortByPosition } from "../labels";
import { getAreaLabels, getAreaPositions, getResponsibilities, type Responsibility } from "../queries";
import { ResponsibleName } from "./responsible-name";

// Read-only "who handles what" for one company, for the company overview.
// Editing happens only in Administration → Ansvariga.
export async function ResponsibilityList({ companyId, modules }: { companyId: string; modules: readonly CompanyModule[] }) {
  const [responsibilities, admin, labels, positions] = await Promise.all([
    getResponsibilities(companyId),
    getCurrentAdmin(),
    getAreaLabels(),
    getAreaPositions(),
  ]);

  const unsorted: { key: string; label: string; current: Responsibility | null }[] = [
    ...fixedAreas
      .filter((area) => isAreaEnabled(area, modules))
      .map((area) => ({
        key: area,
        label: labels[area],
        current: responsibilities.find((row) => row.area === area) ?? null,
      })),
    ...responsibilities
      .filter((row) => row.area === "other")
      .map((row) => ({ key: customAreaKey(row.customName ?? ""), label: row.customName ?? "", current: row })),
  ];
  const rows = sortByPosition(unsorted, (row) => row.key, positions);

  return (
    <section className="grid gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">Ansvariga</h2>
        {admin.isHeadAdmin && (
          <Link href="/admin/responsibilities" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
            Ändra ansvariga
          </Link>
        )}
      </div>
      <p className="text-sm text-muted-foreground">Vem du ska kontakta om respektive område.</p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Område</TableHead>
            <TableHead>Hanteras av</TableHead>
            <TableHead>Anteckning</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.key}>
              <TableCell className="font-medium">{row.label}</TableCell>
              <TableCell>
                {row.current ? (
                  <ResponsibleName responsibility={row.current} />
                ) : (
                  <span className="text-muted-foreground">Ingen ansvarig</span>
                )}
              </TableCell>
              <TableCell className="text-muted-foreground">{row.current?.notes}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}
