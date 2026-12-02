import type { Metadata } from "next";
import { listCompaniesWithModules } from "@/features/companies/queries";
import { addCustomArea, saveCustomArea, saveFixedArea } from "@/features/responsibilities/actions";
import { AreaRowForm, type AreaCell } from "@/features/responsibilities/components/area-row-form";
import { fixedAreaLabels, fixedAreas, isAreaEnabled } from "@/features/responsibilities/labels";
import { getResponsibilities, listCandidatesByCompany, type Responsibility } from "@/features/responsibilities/queries";
import { requireHeadAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Ansvariga – Företagsportal" };

const collator = new Intl.Collator("sv");
const nameKey = (name: string) => name.toLocaleLowerCase("sv");

export default async function ResponsibilitiesAdminPage() {
  await requireHeadAdmin();
  const companies = await listCompaniesWithModules();
  const [perCompany, candidates] = await Promise.all([
    Promise.all(companies.map((company) => getResponsibilities(company.id))),
    listCandidatesByCompany(companies.map((company) => company.id)),
  ]);

  const cell = (index: number, current: Responsibility | null): AreaCell => {
    const company = companies[index]!;
    return { companyId: company.id, companyName: company.name, current, candidates: candidates.get(company.id) ?? [] };
  };

  // A fixed area gets a cell where the company has the module, or where someone is
  // still set after the module was turned off (so it can be cleared).
  const fixedRows = fixedAreas
    .map((area) => ({
      area,
      cells: companies.map((company, index) => {
        const current = perCompany[index]!.find((row) => row.area === area) ?? null;
        return isAreaEnabled(area, company.modules) || current ? cell(index, current) : null;
      }),
    }))
    .filter((row) => row.cells.some((c) => c !== null));

  // Custom areas are rows per company in the database; the same name forms one table row.
  const customNames = new Map<string, string>();
  for (const row of perCompany.flat()) {
    if (row.area === "other" && row.customName && !customNames.has(nameKey(row.customName))) {
      customNames.set(nameKey(row.customName), row.customName);
    }
  }
  const customRows = [...customNames.values()].sort(collator.compare).map((name) => ({
    name,
    cells: companies.map((_, index) =>
      cell(index, perCompany[index]!.find((row) => row.area === "other" && row.customName && nameKey(row.customName) === nameKey(name)) ?? null),
    ),
  }));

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
      <div className="grid gap-2">
        <h2 className="text-lg font-semibold">Ansvariga</h2>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Vem som hanterar vad i varje företag. Namnet visas som &quot;Hanteras av&quot; på företagets sidor. Du kan välja
          huvudadministratörer och företagets egna administratörer. Spara en rad i taget.
        </p>
      </div>

      <section className="overflow-x-auto">
        <div className="min-w-[48rem]">
          {header}
          {fixedRows.map((row) => (
            <AreaRowForm
              key={row.area}
              label={fixedAreaLabels[row.area]}
              cells={row.cells}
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
              key={nameKey(row.name)}
              customName={row.name}
              cells={row.cells}
              action={saveCustomArea.bind(null, row.name)}
              emptyLabel="Gäller inte"
            />
          ))}
          <AreaRowForm
            cells={companies.map((_, index) => cell(index, null))}
            action={addCustomArea}
            emptyLabel="Gäller inte"
            submitLabel="Lägg till"
          />
        </div>
      </section>
    </div>
  );
}
