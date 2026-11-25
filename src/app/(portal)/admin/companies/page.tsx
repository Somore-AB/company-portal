import type { Metadata } from "next";
import { updateCompanyModules } from "@/features/companies/actions";
import { CompanyModulesForm } from "@/features/companies/components/company-modules-form";
import { listCompaniesWithModules } from "@/features/companies/queries";
import { requireHeadAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Företag och moduler – Företagsportal" };

export default async function CompaniesAdminPage() {
  await requireHeadAdmin();
  const companies = await listCompaniesWithModules();

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">Företag och moduler</h2>
      <p className="max-w-2xl text-sm text-muted-foreground">
        Modulerna styr vilka delar som visas i menyn för varje företag. Befintliga uppgifter tas inte bort när en
        modul stängs av.
      </p>
      <div className="grid max-w-2xl gap-4">
        {companies.map((company) => (
          <CompanyModulesForm
            key={company.id}
            company={company}
            action={updateCompanyModules.bind(null, company.id)}
          />
        ))}
      </div>
    </div>
  );
}
