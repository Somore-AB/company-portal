import { notFound } from "next/navigation";
import { enabledCategories } from "@/features/assets/categories";
import { CompanyLogo } from "@/features/companies/components/company-logo";
import { CompanyNav, type NavSection } from "@/features/companies/components/company-nav";
import { getCompany } from "@/features/companies/queries";
import { uuidParam } from "@/lib/route-params";

// Pages render in parallel with this layout, so each page still loads its own
// data through RLS; this layout is not an access check.
export default async function CompanyLayout({ children, params }: LayoutProps<"/[companyId]">) {
  const company = await getCompany(uuidParam((await params).companyId));
  if (!company) notFound();

  const base = `/${company.id}`;
  const has = (module: (typeof company.modules)[number]) => company.modules.includes(module);

  // Menu sections follow company_modules. Navigation only: RLS decides access.
  const sections: NavSection[] = [
    { href: base, label: "Översikt", matches: [{ path: "" }] },
    { href: `${base}/employees`, label: "Anställda", matches: [{ path: "/employees" }] },
    { href: `${base}/departments`, label: "Avdelningar", matches: [{ path: "/departments" }] },
    // Phone devices are reached from Telefoni rather than having their own tab.
    ...enabledCategories(company.modules)
      .filter((category) => category.slug !== "phones")
      .map((category) => ({
        href: `${base}/assets?category=${category.slug}`,
        label: category.label,
        matches: [{ path: "/assets", category: category.slug }],
      })),
    ...(has("phones")
      ? [{ href: `${base}/phones`, label: "Telefoni", matches: [{ path: "/phones" }, { path: "/assets", category: "phones" }] }]
      : []),
    ...(has("vehicles") ? [{ href: `${base}/vehicles`, label: "Fordon", matches: [{ path: "/vehicles" }] }] : []),
    ...(has("software")
      ? [{ href: `${base}/software`, label: "Programvara och licenser", matches: [{ path: "/software" }] }]
      : []),
    { href: `${base}/responsibilities`, label: "Ansvariga", matches: [{ path: "/responsibilities" }] },
  ];

  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-semibold">{company.name}</h1>
          <CompanyLogo name={company.name} logoPath={company.logoPath} />
        </div>
        <CompanyNav companyId={company.id} sections={sections} />
      </div>
      {children}
    </div>
  );
}
