import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { employmentStatusLabels, employmentStatuses } from "../labels";
import type { EmployeeListQuery } from "../schemas";

type Props = {
  basePath: string;
  query: EmployeeListQuery;
  departments: { id: string; name: string }[];
};

// A plain GET form: filters live in the URL, so they can be bookmarked and work without JavaScript.
export function EmployeeFilters({ basePath, query, departments }: Props) {
  return (
    <form method="get" action={basePath} className="flex flex-wrap items-end gap-3">
      <div className="grid gap-1.5">
        <Label htmlFor="q">Sök</Label>
        <Input id="q" name="q" type="search" defaultValue={query.q} placeholder="Namn, nummer eller e-post" className="w-64" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="status">Status</Label>
        <NativeSelect id="status" name="status" defaultValue={query.status ?? ""}>
          <NativeSelectOption value="">Alla</NativeSelectOption>
          {employmentStatuses.map((status) => (
            <NativeSelectOption key={status} value={status}>
              {employmentStatusLabels[status]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="department">Avdelning</Label>
        <NativeSelect id="department" name="department" defaultValue={query.department ?? ""}>
          <NativeSelectOption value="">Alla</NativeSelectOption>
          {departments.map((department) => (
            <NativeSelectOption key={department.id} value={department.id}>
              {department.name}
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
      <Link href={basePath} className="h-8 content-center text-sm text-muted-foreground underline-offset-4 hover:underline">
        Rensa
      </Link>
    </form>
  );
}
