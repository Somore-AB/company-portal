import type { Metadata } from "next";
import { CreateAccountForm } from "@/features/admin-users/components/create-account-form";
import { listCompanies } from "@/features/companies/queries";
import { requireHeadAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Skapa konto – Företagsportal" };

export default async function CreateAccountPage() {
  await requireHeadAdmin();
  const companies = await listCompanies();

  return (
    <div className="grid gap-4">
      <h2 className="text-lg font-semibold">Skapa konto</h2>
      <p className="max-w-md text-sm text-muted-foreground">
        Portalen skapar ett tillfälligt lösenord som du lämnar till personen. Vid första inloggningen väljer de ett eget
        lösenord och ställer in tvåstegsverifiering.
      </p>
      <CreateAccountForm companies={companies} />
    </div>
  );
}
