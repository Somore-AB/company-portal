import type { Metadata } from "next";
import { InviteForm } from "@/features/admin-users/components/invite-form";
import { listCompanies } from "@/features/companies/queries";
import { requireHeadAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Bjud in administratör – Företagsportal" };

export default async function InvitePage() {
  await requireHeadAdmin();
  const companies = await listCompanies();

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">Bjud in administratör</h2>
      <p className="max-w-md text-sm text-muted-foreground">
        Personen får ett mejl med en länk för att välja lösenord och aktivera tvåstegsverifiering.
      </p>
      <InviteForm companies={companies} />
    </div>
  );
}
