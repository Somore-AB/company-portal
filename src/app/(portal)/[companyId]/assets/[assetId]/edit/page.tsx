import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { updateAsset } from "@/features/assets/actions";
import { enabledCategories, typesOf } from "@/features/assets/categories";
import { AssetForm } from "@/features/assets/components/asset-form";
import { getAsset } from "@/features/assets/queries";
import { getCompany } from "@/features/companies/queries";
import { moneyInputValue } from "@/lib/money";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Redigera utrustning – Företagsportal" };

export default async function EditAssetPage({ params }: PageProps<"/[companyId]/assets/[assetId]/edit">) {
  const { companyId: rawCompanyId, assetId: rawAssetId } = await params;
  const companyId = uuidParam(rawCompanyId);
  const assetId = uuidParam(rawAssetId);
  const [company, asset] = await Promise.all([getCompany(companyId), getAsset(companyId, assetId)]);
  if (!company || !asset) notFound();

  // Keep the asset's own type selectable even if its module has been turned off.
  const enabled = typesOf(enabledCategories(company.modules));
  const types = enabled.includes(asset.asset_type) ? enabled : [asset.asset_type, ...enabled];
  const details = (asset.details ?? {}) as Record<string, unknown>;

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">Redigera {asset.name}</h2>
      <AssetForm
        action={updateAsset.bind(null, companyId, assetId)}
        allowedTypes={types}
        isAssigned={asset.status === "assigned"}
        initialValues={{
          assetTag: asset.asset_tag,
          assetType: asset.asset_type,
          name: asset.name,
          brand: asset.brand ?? "",
          model: asset.model ?? "",
          serialNumber: asset.serial_number ?? "",
          ownership: asset.ownership,
          status: asset.status,
          purchaseDate: asset.purchase_date ?? "",
          purchaseCost: moneyInputValue(asset.purchase_cost),
          supplier: asset.supplier ?? "",
          warrantyUntil: asset.warranty_until ?? "",
          nextInspectionDate: asset.next_inspection_date ?? "",
          notes: asset.notes ?? "",
          ...Object.fromEntries(Object.entries(details).map(([key, value]) => [`details.${key}`, String(value)])),
        }}
        submitLabel="Spara ändringar"
        cancelHref={`/${companyId}/assets/${assetId}`}
      />
    </div>
  );
}
