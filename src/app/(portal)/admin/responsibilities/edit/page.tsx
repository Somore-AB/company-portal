import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { addCustomArea, saveCustomArea, saveFixedArea } from "@/features/responsibilities/actions";
import { AreaRowForm, type AreaCell } from "@/features/responsibilities/components/area-row-form";
import { getResponsibilityMatrix, listCandidatesByCompany, type MatrixCell } from "@/features/responsibilities/queries";
import { requireHeadAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Redigera ansvariga – Företagsportal" };

export default async function EditResponsibilitiesPage() {
  await requireHeadAdmin();
  const { companies, fixedRows, customRows } = await getResponsibilityMatrix();
  const candidates = await listCandidatesByCompany(companies.map((company) => company.id));

  const withCandidates = (cell: MatrixCell): AreaCell => ({ ...cell, candidates: candidates.get(cell.companyId) ?? [] });
  // Every company can be given a custom area, so empty cells still get a choice.
  const emptyCell = (index: number): AreaCell =>
    withCandidates({ companyId: companies[index]!.id, companyName: companies[index]!.name, current: null });

  const header = (
    <div className="flex gap-3 border-b pb-2 text-sm font-medium text-muted-foreground">
      <div className="w-44 shrink-0">Område</div>
      {companies.map((company) => (
        <div key={company.id} className="min-w-40 flex-1">
          {company.name}
        </div>
      ))}
      <div className="w-24 shrink-0" />
    </div>
  );

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-2">
          <h2 className="text-lg font-semibold">Redigera ansvariga</h2>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Du kan välja huvudadministratörer och företagets egna administratörer. Spara en rad i taget.
          </p>
        </div>
        <Link href="/admin/responsibilities" className={buttonVariants()}>
          Klar
        </Link>
      </div>

      <section className="overflow-x-auto">
        <div className="min-w-[48rem]">
          {header}
          {fixedRows.map((row) => (
            <AreaRowForm
              key={row.key}
              label={row.label}
              cells={row.cells.map((cell) => (cell ? withCandidates(cell) : null))}
              action={saveFixedArea.bind(null, row.area)}
              emptyLabel="Ingen ansvarig"
            />
          ))}
        </div>
      </section>

      <section className="grid gap-2 overflow-x-auto">
        <h3 className="font-medium">Egna områden</h3>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Till exempel hemsida, domäner eller larm. Välj en ansvarig för de företag området gäller. Välj &quot;Gäller
          inte&quot; för alla företag och spara för att ta bort området.
        </p>
        <div className="min-w-[48rem]">
          {header}
          {customRows.map((row) => (
            <AreaRowForm
              key={row.key}
              customName={row.name}
              cells={row.cells.map((cell, index) => (cell ? withCandidates(cell) : emptyCell(index)))}
              action={saveCustomArea.bind(null, row.name)}
              emptyLabel="Gäller inte"
            />
          ))}
          <AreaRowForm
            cells={companies.map((_, index) => emptyCell(index))}
            action={addCustomArea}
            emptyLabel="Gäller inte"
            submitLabel="Lägg till"
          />
        </div>
      </section>
    </div>
  );
}
