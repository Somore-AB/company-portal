import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CompanyLogo } from "@/features/companies/components/company-logo";
import { listCompanies } from "@/features/companies/queries";
import { getCurrentAdmin, homePath } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Välj företag – Företagsportal" };

export default async function CompanySwitcherPage() {
  const home = homePath(await getCurrentAdmin());
  if (home !== "/") redirect(home);
  const companies = await listCompanies();

  return (
    <div className="grid gap-4">
      <h1 className="text-xl font-semibold">Välj företag</h1>
      {companies.length === 0 ? (
        <p className="text-sm text-muted-foreground">Det finns inga företag att visa.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {companies.map((company) => (
            <li key={company.id}>
              <Link
                href={`/${company.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border p-4 font-medium transition-colors hover:bg-muted"
              >
                {company.name}
                <CompanyLogo name={company.name} logoPath={company.logoPath} size="sm" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
