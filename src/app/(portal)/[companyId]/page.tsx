import { notFound } from "next/navigation";
import { z } from "zod";
import { getCompany } from "@/features/companies/queries";
import { moduleLabels } from "@/features/companies/labels";

export default async function CompanyPage({ params }: PageProps<"/[companyId]">) {
  const companyId = z.uuid().safeParse((await params).companyId);
  if (!companyId.success) notFound();

  // Null both when the company doesn't exist and when RLS hides it.
  const company = await getCompany(companyId.data);
  if (!company) notFound();

  return (
    <div className="grid gap-4">
      <h1 className="text-xl font-semibold">{company.name}</h1>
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
