import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InviteForm } from "@/features/admin-users/components/invite-form";
import { listCompanies } from "@/features/companies/queries";
import { getCurrentAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Bjud in administratör – Företagsportal" };

export default async function InvitePage() {
  const admin = await getCurrentAdmin();
  if (!admin.isHeadAdmin) notFound();

  const companies = await listCompanies();

  return (
    <div className="grid gap-4">
      <h1 className="text-xl font-semibold">Bjud in administratör</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Personen får ett mejl med en länk för att välja lösenord och aktivera tvåstegsverifiering.
      </p>
      <InviteForm companies={companies} />
    </div>
  );
}
