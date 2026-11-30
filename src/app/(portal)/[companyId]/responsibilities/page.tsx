import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCompany } from "@/features/companies/queries";
import { addCustomArea, deleteCustomArea, setAreaResponsible, updateCustomArea } from "@/features/responsibilities/actions";
import { ResponsibilityForm } from "@/features/responsibilities/components/responsibility-form";
import { ResponsibleName } from "@/features/responsibilities/components/responsible-name";
import { fixedAreaLabels, fixedAreas, isAreaEnabled } from "@/features/responsibilities/labels";
import { getResponsibilities, listCandidates, type Responsibility } from "@/features/responsibilities/queries";
import { getCurrentAdmin } from "@/lib/auth/session";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Ansvariga – Företagsportal" };

export default async function ResponsibilitiesPage({ params }: PageProps<"/[companyId]/responsibilities">) {
  const companyId = uuidParam((await params).companyId);
  const [company, responsibilities, admin] = await Promise.all([
    getCompany(companyId),
    getResponsibilities(companyId),
    getCurrentAdmin(),
  ]);
  if (!company) notFound();

  // Areas of disabled modules still show while someone is set, so they can be cleared.
  const fixed = fixedAreas
    .filter((area) => isAreaEnabled(area, company.modules) || responsibilities.some((row) => row.area === area))
    .map((area) => ({ area, label: fixedAreaLabels[area], current: responsibilities.find((row) => row.area === area) ?? null }));
  const custom = responsibilities.filter((row) => row.area === "other");

  const intro = (
    <p className="max-w-2xl text-sm text-muted-foreground">
      Vem som hanterar vad i {company.name}. Kontakta den ansvariga vid frågor om området.
    </p>
  );

  if (!admin.isHeadAdmin) {
    const rows: { key: string; label: string; current: Responsibility | null }[] = [
      ...fixed.map((row) => ({ key: row.area, label: row.label, current: row.current })),
      ...custom.map((row) => ({ key: row.id, label: row.customName ?? "", current: row })),
    ];
    return (
      <div className="grid gap-4">
        <h2 className="text-lg font-semibold">Ansvariga</h2>
        {intro}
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
        <p className="text-sm text-muted-foreground">Ansvariga väljs av en huvudadministratör.</p>
      </div>
    );
  }

  const candidates = await listCandidates(companyId);

  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <h2 className="text-lg font-semibold">Ansvariga</h2>
        {intro}
        <p className="max-w-2xl text-sm text-muted-foreground">
          Du kan välja huvudadministratörer och företagets egna administratörer.
        </p>
      </div>

      <section className="grid max-w-4xl gap-2">
        {fixed.map((row) => (
          <ResponsibilityForm
            key={row.area}
            label={row.label}
            current={row.current}
            candidates={candidates}
            action={setAreaResponsible.bind(null, companyId, row.area)}
          />
        ))}
      </section>

      <section className="grid max-w-4xl gap-2">
        <h3 className="font-medium">Egna områden</h3>
        <p className="text-sm text-muted-foreground">Till exempel hemsida, domäner eller larm.</p>
        {custom.map((row) => (
          <ResponsibilityForm
            key={row.id}
            current={row}
            candidates={candidates}
            action={updateCustomArea.bind(null, companyId, row.id)}
            deleteAction={deleteCustomArea.bind(null, companyId, row.id)}
          />
        ))}
        <ResponsibilityForm
          current={null}
          candidates={candidates}
          action={addCustomArea.bind(null, companyId)}
          submitLabel="Lägg till"
        />
      </section>
    </div>
  );
}
