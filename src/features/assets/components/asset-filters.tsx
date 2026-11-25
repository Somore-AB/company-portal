import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { assetStatusLabels, assetStatuses, assetTypeLabels, type AssetType } from "../labels";
import type { AssetListQuery } from "../schemas";

type Props = { basePath: string; query: AssetListQuery; category?: string; types: AssetType[] };

// A plain GET form: filters live in the URL and work without JavaScript.
export function AssetFilters({ basePath, query, category, types }: Props) {
  const clearHref = category ? `${basePath}?category=${category}` : basePath;

  return (
    <form method="get" action={basePath} className="flex flex-wrap items-end gap-3">
      {category && <input type="hidden" name="category" value={category} />}
      <div className="grid gap-1.5">
        <Label htmlFor="q">Sök</Label>
        <Input id="q" name="q" type="search" defaultValue={query.q} placeholder="Tagg, namn, märke, serienr" className="w-64" />
      </div>
      {types.length > 1 && (
        <div className="grid gap-1.5">
          <Label htmlFor="type">Typ</Label>
          <NativeSelect id="type" name="type" defaultValue={query.type ?? ""}>
            <NativeSelectOption value="">Alla</NativeSelectOption>
            {types.map((type) => (
              <NativeSelectOption key={type} value={type}>
                {assetTypeLabels[type]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      )}
      <div className="grid gap-1.5">
        <Label htmlFor="status">Status</Label>
        <NativeSelect id="status" name="status" defaultValue={query.status ?? ""}>
          <NativeSelectOption value="">Alla</NativeSelectOption>
          {assetStatuses.map((status) => (
            <NativeSelectOption key={status} value={status}>
              {assetStatusLabels[status]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <Label className="h-8 font-normal">
        <input type="checkbox" name="archived" value="1" defaultChecked={query.archived === "1"} />
        Visa arkiverade
      </Label>
      <Button type="submit" variant="secondary">
        Filtrera
      </Button>
      <Link href={clearHref} className="h-8 content-center text-sm text-muted-foreground underline-offset-4 hover:underline">
        Rensa
      </Link>
    </form>
  );
}
