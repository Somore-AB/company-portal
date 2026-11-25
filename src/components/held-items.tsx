import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";

export type HeldItem = { id: string; href: string; name: string; assignedAt: string; returnedAt: string | null };

// What an employee holds now and has held before, for the employee page.
export function HeldItems({ title, items }: { title: string; items: HeldItem[] }) {
  return (
    <section className="grid gap-2">
      <h3 className="font-medium">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Inga.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Namn</TableHead>
              <TableHead>Från</TableHead>
              <TableHead>Till</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <Link href={item.href} className="font-medium hover:underline">
                    {item.name}
                  </Link>
                </TableCell>
                <TableCell>{formatDateTime(item.assignedAt)}</TableCell>
                <TableCell>{item.returnedAt ? formatDateTime(item.returnedAt) : "Har nu"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
