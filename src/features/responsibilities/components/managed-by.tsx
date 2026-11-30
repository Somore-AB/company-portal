import Link from "next/link";
import type { FixedArea } from "../labels";
import { getResponsibilities } from "../queries";
import { ResponsibleName } from "./responsible-name";

// "Hanteras av" for a section page. Loads through the request-cached query, so
// several uses on one page cost a single database call.
export async function ManagedBy({ companyId, area }: { companyId: string; area: FixedArea }) {
  const responsibility = (await getResponsibilities(companyId)).find((row) => row.area === area);

  return (
    <p className="text-sm text-muted-foreground">
      Hanteras av{" "}
      {responsibility ? (
        <ResponsibleName responsibility={responsibility} />
      ) : (
        <Link href={`/${companyId}/responsibilities`} className="underline underline-offset-4">
          ingen ansvarig
        </Link>
      )}
    </p>
  );
}
