import { notFound } from "next/navigation";
import { moduleLabels } from "@/features/companies/labels";
import { getCompany } from "@/features/companies/queries";
import { uuidParam } from "@/lib/route-params";

export default async function CompanyPage({ params }: PageProps<"/[companyId]">) {
  // Null both when the company doesn't exist and when RLS hides it.
  const company = await getCompany(uuidParam((await params).companyId));
  if (!company) notFound();

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">Översikten byggs i en senare fas.</p>
      <section className="grid gap-2">
        <h2 className="font-medium">Aktiva moduler</h2>
        {company.modules.length === 0 ? (
          <p className="text-sm text-muted-foreground">Inga moduler är aktiverade.</p>
        ) : (
          <ul className="list-disc pl-5 text-sm">
            {company.modules.map((module) => (
              <li key={module}>{moduleLabels[module]}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
