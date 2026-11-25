import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { auditActionLabels, auditTableLabels, type AuditAction, type AuditTable } from "../labels";
import type { AuditQuery } from "../schemas";

type Props = { query: AuditQuery; companies: { id: string; name: string }[] };

export function AuditFilters({ query, companies }: Props) {
  return (
    <form method="get" action="/admin/audit" className="flex flex-wrap items-end gap-3">
      <div className="grid gap-1.5">
        <Label htmlFor="company">Företag</Label>
        <NativeSelect id="company" name="company" defaultValue={query.company ?? ""}>
          <NativeSelectOption value="">Alla</NativeSelectOption>
          {companies.map((company) => (
            <NativeSelectOption key={company.id} value={company.id}>
              {company.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="table">Typ</Label>
        <NativeSelect id="table" name="table" defaultValue={query.table ?? ""}>
          <NativeSelectOption value="">Alla</NativeSelectOption>
          {(Object.keys(auditTableLabels) as AuditTable[]).map((table) => (
            <NativeSelectOption key={table} value={table}>
              {auditTableLabels[table]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="action">Händelse</Label>
        <NativeSelect id="action" name="action" defaultValue={query.action ?? ""}>
          <NativeSelectOption value="">Alla</NativeSelectOption>
          {(Object.keys(auditActionLabels) as AuditAction[]).map((action) => (
            <NativeSelectOption key={action} value={action}>
              {auditActionLabels[action]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="from">Från</Label>
        <Input id="from" name="from" type="date" defaultValue={query.from} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="to">Till</Label>
        <Input id="to" name="to" type="date" defaultValue={query.to} />
      </div>
      <Button type="submit" variant="secondary">
        Filtrera
      </Button>
      <Link href="/admin/audit" className="h-8 content-center text-sm text-muted-foreground underline-offset-4 hover:underline">
        Rensa
      </Link>
    </form>
  );
}
