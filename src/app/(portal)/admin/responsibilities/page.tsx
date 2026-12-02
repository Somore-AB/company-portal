import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ResponsibleName } from "@/features/responsibilities/components/responsible-name";
import { getResponsibilityMatrix } from "@/features/responsibilities/queries";
import { requireHeadAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Ansvariga – Företagsportal" };

export default async function ResponsibilitiesAdminPage() {
  await requireHeadAdmin();
  const { companies, rows } = await getResponsibilityMatrix();
  // An area no company shows (e.g. a module turned off everywhere) is left out of the list.
  const visible = rows.filter((row) => row.cells.some((cell) => cell.shown));

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-2">
          <h2 className="text-lg font-semibold">Ansvariga</h2>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Vem som hanterar vad i varje företag. Namnet visas som &quot;Hanteras av&quot; på företagets sidor.
          </p>
        </div>
        <Link href="/admin/responsibilities/edit" className={buttonVariants({ variant: "outline" })}>
          Redigera
        </Link>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-44">Område</TableHead>
            {companies.map((company) => (
              <TableHead key={company.id}>{company.name}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((row) => (
            <TableRow key={row.key}>
              <TableCell className="font-medium">{row.label}</TableCell>
              {row.cells.map((cell) => (
                <TableCell key={cell.companyId} className="align-top">
                  {!cell.shown ? (
                    <span className="text-muted-foreground" aria-label="Visas inte">
                      –
                    </span>
                  ) : cell.current ? (
                    <div className="grid gap-0.5">
                      <span>
                        <ResponsibleName responsibility={cell.current} />
                      </span>
                      {cell.current.notes && (
                        <span className="text-xs whitespace-normal text-muted-foreground">{cell.current.notes}</span>
                      )}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">Ingen ansvarig</span>
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
