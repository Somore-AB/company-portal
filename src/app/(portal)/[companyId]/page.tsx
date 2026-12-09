import Link from "next/link";
import { notFound } from "next/navigation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCompany } from "@/features/companies/queries";
import { EXPIRY_WINDOW_DAYS, getOverview } from "@/features/dashboard/queries";
import { CompanyLinks } from "@/features/links/components/company-links";
import { ResponsibilityList } from "@/features/responsibilities/components/responsibility-list";
import { uuidParam } from "@/lib/route-params";

export default async function CompanyOverviewPage({ params }: PageProps<"/[companyId]">) {
  const companyId = uuidParam((await params).companyId);
  // Null both when the company doesn't exist and when RLS hides it.
  const [company, overview] = await Promise.all([getCompany(companyId), getOverview(companyId)]);
  if (!company) notFound();

  return (
    <div className="grid gap-8">
      <CompanyLinks companyId={companyId} />

      <ResponsibilityList companyId={companyId} modules={company.modules} />

      <section className="grid gap-2">
        <h2 className="font-semibold">Att samla in</h2>
        <p className="text-sm text-muted-foreground">Utlämnat till anställda som har slutat eller arkiverats.</p>
        {overview.toCollect.length === 0 ? (
          <p className="text-sm">Inget att samla in.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Typ</TableHead>
                <TableHead>Vad</TableHead>
                <TableHead>Hos</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {overview.toCollect.map((item) => (
                <TableRow key={item.key}>
                  <TableCell>{item.kind}</TableCell>
                  <TableCell>
                    <Link href={item.href} className="font-medium hover:underline">
                      {item.name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link href={`/${companyId}/employees/${item.employee.id}`} className="hover:underline">
                      {item.employee.name}
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <section className="grid gap-2">
        <h2 className="font-semibold">Kommande {EXPIRY_WINDOW_DAYS} dagar</h2>
        <p className="text-sm text-muted-foreground">Besiktningar, försäkringar, avtal, förnyelser och garantier. Försenade visas först.</p>
        {overview.expiries.length === 0 ? (
          <p className="text-sm">Inget som löper ut.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Datum</TableHead>
                <TableHead>Vad</TableHead>
                <TableHead>Gäller</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {overview.expiries.map((item) => (
                <TableRow key={item.key}>
                  <TableCell className={item.overdue ? "font-medium text-destructive" : undefined}>
                    {item.date}
                    {item.overdue && " (försenad)"}
                  </TableCell>
                  <TableCell>{item.kind}</TableCell>
                  <TableCell>
                    <Link href={item.href} className="hover:underline">
                      {item.name}
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
