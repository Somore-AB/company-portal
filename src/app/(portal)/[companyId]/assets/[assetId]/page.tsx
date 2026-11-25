import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { assignAsset, returnAsset, setAssetArchived } from "@/features/assets/actions";
import { ArchiveForm, AssignForm, ReturnForm } from "@/features/assets/components/loan-forms";
import { detailFields } from "@/features/assets/details";
import { assetOwnershipLabels, assetStatusLabels, assetTypeLabels } from "@/features/assets/labels";
import { getAsset, listAssignableEmployees } from "@/features/assets/queries";
import { formatDateTime, formatMoney } from "@/lib/format";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Utrustning – Företagsportal" };

function detailValue(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  return String(value);
}

export default async function AssetPage({ params }: PageProps<"/[companyId]/assets/[assetId]">) {
  const { companyId: rawCompanyId, assetId: rawAssetId } = await params;
  const companyId = uuidParam(rawCompanyId);
  const assetId = uuidParam(rawAssetId);
  const asset = await getAsset(companyId, assetId);
  if (!asset) notFound();

  const archived = asset.archived_at !== null;
  const canLend = !archived && asset.status === "in_stock";
  const employees = canLend ? await listAssignableEmployees(companyId) : [];
  const details = (asset.details ?? {}) as Record<string, unknown>;

  const rows: [string, React.ReactNode][] = [
    ["Tagg", asset.asset_tag],
    ["Typ", assetTypeLabels[asset.asset_type]],
    ["Status", assetStatusLabels[asset.status]],
    [
      "Innehavare",
      asset.active && (
        <Link href={`/${companyId}/employees/${asset.active.employee.id}`} className="underline-offset-4 hover:underline">
          {asset.active.employee.name}
        </Link>
      ),
    ],
    ["Märke", asset.brand],
    ["Modell", asset.model],
    ["Serienummer", asset.serial_number],
    ["Ägandeform", assetOwnershipLabels[asset.ownership]],
    ["Inköpsdatum", asset.purchase_date],
    ["Inköpspris", asset.purchase_cost !== null ? formatMoney(asset.purchase_cost, asset.currency) : null],
    ["Leverantör", asset.supplier],
    ["Garanti till", asset.warranty_until],
    ["Nästa besiktning/kontroll", asset.next_inspection_date],
    ...detailFields[asset.asset_type].map((field): [string, React.ReactNode] => [field.label, detailValue(details[field.key])]),
  ];

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">{asset.name}</h2>
        <Link href={`/${companyId}/assets/${asset.id}/edit`} className={buttonVariants({ variant: "outline" })}>
          Redigera
        </Link>
        {asset.status !== "assigned" && (
          <ArchiveForm action={setAssetArchived.bind(null, companyId, asset.id, !archived)} archived={archived} />
        )}
      </div>

      {archived && (
        <p className="rounded-lg border bg-muted/50 p-3 text-sm">
          Arkiverad {formatDateTime(asset.archived_at!)}. Arkiverad utrustning kan inte lämnas ut.
        </p>
      )}

      <dl className="grid max-w-2xl gap-x-6 gap-y-3 text-sm sm:grid-cols-[14rem_1fr]">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{value || "–"}</dd>
          </div>
        ))}
      </dl>

      {asset.notes && (
        <section className="grid max-w-2xl gap-2">
          <h3 className="font-medium">Anteckningar</h3>
          <p className="whitespace-pre-wrap text-sm">{asset.notes}</p>
        </section>
      )}

      <section className="grid gap-3">
        <h3 className="font-medium">Utlämning</h3>
        {asset.active ? (
          <ReturnForm action={returnAsset.bind(null, companyId, asset.id)} />
        ) : canLend ? (
          <AssignForm action={assignAsset.bind(null, companyId, asset.id)} employees={employees} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Utrustning med status {assetStatusLabels[asset.status].toLowerCase()}
            {archived ? " som är arkiverad" : ""} kan inte lämnas ut. Ändra status till I lager först.
          </p>
        )}
      </section>

      <section className="grid gap-3">
        <h3 className="font-medium">Historik</h3>
        {asset.history.length === 0 ? (
          <p className="text-sm text-muted-foreground">Utrustningen har inte lämnats ut.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Anställd</TableHead>
                <TableHead>Utlämnad</TableHead>
                <TableHead>Återlämnad</TableHead>
                <TableHead>Skick vid återlämning</TableHead>
                <TableHead>Anteckning</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {asset.history.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link href={`/${companyId}/employees/${row.employee.id}`} className="hover:underline">
                      {row.employee.name}
                    </Link>
                  </TableCell>
                  <TableCell>{formatDateTime(row.assignedAt)}</TableCell>
                  <TableCell>{row.returnedAt ? formatDateTime(row.returnedAt) : "Utlämnad nu"}</TableCell>
                  <TableCell>{row.returnStatus ? assetStatusLabels[row.returnStatus] : "–"}</TableCell>
                  <TableCell className="whitespace-normal">{row.notes ?? "–"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
