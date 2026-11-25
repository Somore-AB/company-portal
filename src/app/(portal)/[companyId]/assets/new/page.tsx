import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createAsset } from "@/features/assets/actions";
import { enabledCategories, findCategory, typesOf } from "@/features/assets/categories";
import { AssetForm } from "@/features/assets/components/asset-form";
import type { AssetType } from "@/features/assets/labels";
import { getCompany } from "@/features/companies/queries";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Ny utrustning – Företagsportal" };

export default async function NewAssetPage({ params, searchParams }: PageProps<"/[companyId]/assets/new">) {
  const companyId = uuidParam((await params).companyId);
  const company = await getCompany(companyId);
  if (!company) notFound();

  const sections = enabledCategories(company.modules);
  const section = findCategory(sections, (await searchParams).category);
  // The section's types come first so the form starts on one of them.
  const allTypes = typesOf(sections);
  const sectionTypes = new Set<AssetType>(section?.types ?? []);
  const types = [...allTypes.filter((t) => sectionTypes.has(t)), ...allTypes.filter((t) => !sectionTypes.has(t))];
  const listHref = section ? `/${companyId}/assets?category=${section.slug}` : `/${companyId}/assets`;

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">Ny utrustning</h2>
      <AssetForm
        action={createAsset.bind(null, companyId)}
        allowedTypes={types}
        submitLabel="Spara"
        cancelHref={listHref}
      />
    </div>
  );
}
