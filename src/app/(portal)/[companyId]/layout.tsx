import { notFound } from "next/navigation";
import { enabledCategories } from "@/features/assets/categories";
import { CompanyNav } from "@/features/companies/components/company-nav";
import { getCompany } from "@/features/companies/queries";
import { uuidParam } from "@/lib/route-params";

// Pages render in parallel with this layout, so each page still loads its own
// data through RLS; this layout is not an access check.
export default async function CompanyLayout({ children, params }: LayoutProps<"/[companyId]">) {
  const company = await getCompany(uuidParam((await params).companyId));
  if (!company) notFound();

  const assetSections = enabledCategories(company.modules).map(({ slug, label }) => ({ slug, label }));

  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <h1 className="text-xl font-semibold">{company.name}</h1>
        <CompanyNav
          companyId={company.id}
          assetSections={assetSections}
          showSoftware={company.modules.includes("software")}
        />
      </div>
      {children}
    </div>
  );
}
