import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { addCustomArea, saveCustomArea, saveFixedArea } from "@/features/responsibilities/actions";
import { AreaRowForm, type AreaCell } from "@/features/responsibilities/components/area-row-form";
import { MoveButtons } from "@/features/responsibilities/components/move-buttons";
import { fixedAreaLabels } from "@/features/responsibilities/labels";
import { getResponsibilityMatrix, listCandidatesByCompany, type MatrixCell } from "@/features/responsibilities/queries";
import { requireHeadAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Redigera områden – Företagsportal" };

export default async function EditResponsibilitiesPage() {
  await requireHeadAdmin();
  const { companies, rows } = await getResponsibilityMatrix();
  const candidates = await listCandidatesByCompany(companies.map((company) => company.id));
  const withCandidates = (cell: MatrixCell): AreaCell => ({ ...cell, candidates: candidates.get(cell.companyId) ?? [] });

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-2">
          <h2 className="text-lg font-semibold">Redigera områden</h2>
          <ul className="max-w-3xl list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>
              <strong className="font-medium text-foreground">Visa</strong> styr om området finns i företaget. För
              Fordon, Verktyg och de andra modulerna är det samma sak som modulen, alltså fliken i företaget.
            </li>
            <li>Ett eget område (t.ex. Hemsida) behöver en ansvarig i varje företag där det är bockat.</li>
            <li>
              Byt namn i fältet längst till vänster. Namnet gäller i alla företag, även på fliken. Töm fältet för att
              få tillbaka standardnamnet.
            </li>
            <li>
              Flytta ett område med pilarna till vänster. Ordningen gäller i listan, på Översikt och för flikarna i
              företagen.
            </li>
            <li>Du kan välja huvudadministratörer och företagets egna administratörer. Spara en rad i taget.</li>
          </ul>
        </div>
        <Link href="/admin/responsibilities" className={buttonVariants()}>
          Klar
        </Link>
      </div>

      <section className="overflow-x-auto">
        <div className="min-w-[48rem]">
          <div className="flex gap-3 border-b pb-2 pl-8 text-sm font-medium text-muted-foreground">
            <div className="w-44 shrink-0">Område</div>
            {companies.map((company) => (
              <div key={company.id} className="min-w-40 flex-1">
                {company.name}
              </div>
            ))}
            <div className="w-24 shrink-0" />
          </div>
          {rows.map((row, index) => (
            // The ▲/▼ forms sit beside the row's form: forms can't be nested.
            <div key={row.key} className="flex items-start gap-1">
              <MoveButtons areaKey={row.key} name={row.label} first={index === 0} last={index === rows.length - 1} />
              <div className="min-w-0 flex-1">
                {row.kind === "fixed" ? (
                  <AreaRowForm
                    name={row.label}
                    defaultName={fixedAreaLabels[row.area]}
                    cells={row.cells.map(withCandidates)}
                    action={saveFixedArea.bind(null, row.area)}
                    emptyLabel="Ingen ansvarig"
                  />
                ) : (
                  <AreaRowForm
                    name={row.name}
                    cells={row.cells.map(withCandidates)}
                    action={saveCustomArea.bind(null, row.name)}
                    emptyLabel="Ingen ansvarig"
                  />
                )}
              </div>
            </div>
          ))}
          <div className="pl-8">
            <AreaRowForm
              cells={companies.map((company) =>
                withCandidates({ companyId: company.id, companyName: company.name, current: null, shown: false, locked: false }),
              )}
              action={addCustomArea}
              emptyLabel="Ingen ansvarig"
              submitLabel="Lägg till"
            />
          </div>
        </div>
      </section>
      <p className="text-sm text-muted-foreground">
        Ta bort ett eget område genom att avbocka Visa för alla företag och spara raden.
      </p>
    </div>
  );
}
