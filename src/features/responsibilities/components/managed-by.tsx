import Link from "next/link";
import { getCurrentAdmin } from "@/lib/auth/session";
import type { FixedArea } from "../labels";
import { getResponsibilities } from "../queries";
import { ResponsibleName } from "./responsible-name";

// "Hanteras av" for a section page. Both queries are request-cached, so this adds
// at most one database call per page.
export async function ManagedBy({ companyId, area }: { companyId: string; area: FixedArea }) {
  const [responsibilities, admin] = await Promise.all([getResponsibilities(companyId), getCurrentAdmin()]);
  const responsibility = responsibilities.find((row) => row.area === area);

  return (
    <p className="text-sm text-muted-foreground">
      Hanteras av{" "}
      {responsibility ? (
        <ResponsibleName responsibility={responsibility} />
      ) : admin.isHeadAdmin ? (
        // Only Head Admins can open Administration.
        <Link href="/admin/responsibilities" className="underline underline-offset-4">
          ingen ansvarig
        </Link>
      ) : (
        "ingen ansvarig"
      )}
    </p>
  );
}
