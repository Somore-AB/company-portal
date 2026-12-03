import { notFound } from "next/navigation";
import { enabledCategories } from "@/features/assets/categories";
import { CompanyLogo } from "@/features/companies/components/company-logo";
import { CompanyNav, type NavSection } from "@/features/companies/components/company-nav";
import { getCompany } from "@/features/companies/queries";
import { sortByPosition } from "@/features/responsibilities/labels";
import { getAreaLabels, getAreaPositions } from "@/features/responsibilities/queries";
import { uuidParam } from "@/lib/route-params";

// Pages render in parallel with this layout, so each page still loads its own
// data through RLS; this layout is not an access check.
export default async function CompanyLayout({ children, params }: LayoutProps<"/[companyId]">) {
  const [company, labels, positions] = await Promise.all([
    getCompany(uuidParam((await params).companyId)),
    getAreaLabels(),
    getAreaPositions(),
  ]);
  if (!company) notFound();

  const base = `/${company.id}`;
  const has = (module: (typeof company.modules)[number]) => company.modules.includes(module);
  const categories = enabledCategories(company.modules);

  // One tab per area the company shows, in the order a Head Admin set in Ansvariga.
  // Phone devices are reached from Telefoni rather than having their own tab.
  const areaTabs: (NavSection & { area: string })[] = [
    { area: "employees", href: `${base}/employees`, label: labels.employees, matches: [{ path: "/employees" }] },
    ...categories.flatMap((category) =>
      category.module && category.slug !== "phones"
        ? [
            {
              area: category.module,
              href: `${base}/assets?category=${category.slug}`,
              label: labels[category.module],
              matches: [{ path: "/assets", category: category.slug }],
            },
          ]
        : [],
    ),
    ...(has("phones")
      ? [{ area: "phones", href: `${base}/phones`, label: labels.phones, matches: [{ path: "/phones" }, { path: "/assets", category: "phones" }] }]
      : []),
    ...(has("vehicles") ? [{ area: "vehicles", href: `${base}/vehicles`, label: labels.vehicles, matches: [{ path: "/vehicles" }] }] : []),
    ...(has("software") ? [{ area: "software", href: `${base}/software`, label: labels.software, matches: [{ path: "/software" }] }] : []),
  ];
  const departments: NavSection = { href: `${base}/departments`, label: "Avdelningar", matches: [{ path: "/departments" }] };
  // Asset categories without an area (Övrigt) come last.
  const otherAssets: NavSection[] = categories
    .filter((category) => category.module === null)
    .map((category) => ({
      href: `${base}/assets?category=${category.slug}`,
      label: category.label,
      matches: [{ path: "/assets", category: category.slug }],
    }));

  // Menu sections follow company_modules. Navigation only: RLS decides access.
  const sections: NavSection[] = [
    { href: base, label: "Översikt", matches: [{ path: "" }] },
    // Avdelningar belongs with Anställda, wherever that tab is placed.
    ...sortByPosition(areaTabs, (tab) => tab.area, positions).flatMap(({ area, ...tab }) =>
      area === "employees" ? [tab, departments] : [tab],
    ),
    ...otherAssets,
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
