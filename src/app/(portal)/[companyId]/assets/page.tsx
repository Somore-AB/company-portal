import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { enabledCategories, findCategory, typesOf } from "@/features/assets/categories";
import { AssetFilters } from "@/features/assets/components/asset-filters";
import { assetStatusLabels, assetTypeLabels } from "@/features/assets/labels";
import { ASSETS_PAGE_SIZE, listAssets } from "@/features/assets/queries";
import { assetListQuerySchema, type AssetListQuery } from "@/features/assets/schemas";
import { getCompany } from "@/features/companies/queries";
import { ManagedBy } from "@/features/responsibilities/components/managed-by";
import { getAreaLabels } from "@/features/responsibilities/queries";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Utrustning – Företagsportal" };

function pageHref(basePath: string, query: AssetListQuery, page: number): string {
  const params = new URLSearchParams();
  for (const key of ["category", "q", "type", "status", "archived"] as const) {
    const value = query[key];
    if (value) params.set(key, value);
  }
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `${basePath}?${search}` : basePath;
}

export default async function AssetsPage({ params, searchParams }: PageProps<"/[companyId]/assets">) {
  const companyId = uuidParam((await params).companyId);
  const company = await getCompany(companyId);
  if (!company) notFound();

  const query = assetListQuerySchema.parse(await searchParams);
  const sections = enabledCategories(company.modules);
  // An unknown or disabled section falls back to all enabled sections.
  const section = findCategory(sections, query.category);
  const types = section ? [...section.types] : typesOf(sections);
  const effectiveQuery = { ...query, category: section?.slug, type: query.type && types.includes(query.type) ? query.type : undefined };

  const basePath = `/${companyId}/assets`;
  const { rows, total, outOfRange } = await listAssets(companyId, effectiveQuery, types);
  const pageCount = Math.max(1, Math.ceil(total / ASSETS_PAGE_SIZE));
  const newHref = section ? `${basePath}/new?category=${section.slug}` : `${basePath}/new`;

  const labels = await getAreaLabels();
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="mr-auto text-lg font-semibold">{section?.module ? labels[section.module] : (section?.label ?? "Utrustning")}</h2>
        {section?.module && <ManagedBy companyId={companyId} area={section.module} />}
        <Link href={newHref} className={buttonVariants()}>
          Ny utrustning
        </Link>
      </div>

      <AssetFilters basePath={basePath} query={effectiveQuery} category={section?.slug} types={types} />

      {outOfRange ? (
        <p className="text-sm text-muted-foreground">
          Sidan finns inte.{" "}
          <Link href={pageHref(basePath, effectiveQuery, 1)} className="underline">
            Till första sidan
          </Link>
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ingen utrustning matchar filtret.</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {total === 1 ? "1 post" : `${total.toLocaleString("sv-SE")} poster`}
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Namn</TableHead>
                <TableHead>Tagg</TableHead>
                <TableHead>Typ</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Innehavare</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((asset) => (
                <TableRow key={asset.id}>
                  <TableCell>
                    <Link href={`${basePath}/${asset.id}`} className="font-medium hover:underline">
                      {asset.name}
                    </Link>
                    {asset.archived && <span className="ml-2 text-xs text-muted-foreground">Arkiverad</span>}
                  </TableCell>
                  <TableCell>{asset.assetTag}</TableCell>
                  <TableCell>{assetTypeLabels[asset.type]}</TableCell>
                  <TableCell>{assetStatusLabels[asset.status]}</TableCell>
                  <TableCell>
                    {asset.holder ? (
                      <Link href={`/${companyId}/employees/${asset.holder.id}`} className="hover:underline">
                        {asset.holder.name}
                      </Link>
                    ) : (
                      "–"
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pageCount > 1 && (
            <nav className="flex items-center gap-3 text-sm" aria-label="Sidor">
              {query.page > 1 && (
                <Link href={pageHref(basePath, effectiveQuery, query.page - 1)} className="underline">
                  Föregående
                </Link>
              )}
              <span className="text-muted-foreground">
                Sida {query.page} av {pageCount}
              </span>
              {query.page < pageCount && (
                <Link href={pageHref(basePath, effectiveQuery, query.page + 1)} className="underline">
                  Nästa
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
