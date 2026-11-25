import type { Metadata } from "next";
import { createCatalogItem, deleteCatalogItem, updateCatalogItem } from "@/features/software/actions";
import { CatalogRow, NewCatalogForm } from "@/features/software/components/catalog-forms";
import { listCatalog } from "@/features/software/queries";
import { requireHeadAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Programvarukatalog – Företagsportal" };

export default async function SoftwareCatalogPage() {
  await requireHeadAdmin();
  const items = await listCatalog();

  return (
    <div className="grid max-w-4xl gap-6">
      <div className="grid gap-1">
        <h2 className="text-lg font-semibold">Programvarukatalog</h2>
        <p className="text-sm text-muted-foreground">
          Katalogen är gemensam för alla företag. Företagsadministratörer kan välja produkter härifrån men inte ändra dem.
        </p>
      </div>
      <NewCatalogForm action={createCatalogItem} />
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Katalogen är tom.</p>
      ) : (
        <ul className="grid gap-2">
          {items.map((item) => (
            <CatalogRow
              key={item.id}
              item={item}
              updateAction={updateCatalogItem.bind(null, item.id)}
              deleteAction={deleteCatalogItem.bind(null, item.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
