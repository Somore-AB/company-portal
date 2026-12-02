import "server-only";
import { cache } from "react";
import { listCompaniesWithModules } from "@/features/companies/queries";
import { requireHeadAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { fixedAreaLabels, fixedAreas, isAreaEnabled, type FixedArea, type ResponsibilityArea } from "./labels";

export type Responsibility = {
  id: string;
  area: ResponsibilityArea;
  customName: string | null;
  notes: string | null;
  userId: string;
  name: string;
  email: string;
  // False when the admin was deactivated or lost access to the company after being chosen.
  hasAccess: boolean;
};

export type Candidate = { id: string; name: string };

const collator = new Intl.Collator("sv");

// Through company_responsibilities(): Company Admins can't read other admins'
// profiles, and the function returns only the responsible admins' name and email.
// It returns nothing for a company the caller can't access.
export const getResponsibilities = cache(async (companyId: string): Promise<Responsibility[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("company_responsibilities", { p_company_id: companyId });
  if (error) throw new Error(`Failed to load responsibilities: ${error.message}`);
  return data
    .map((row) => ({
      id: row.id,
      area: row.area,
      // The generated types mark these as non-null; the columns are nullable.
      customName: (row.custom_name as string | null) ?? null,
      notes: (row.notes as string | null) ?? null,
      userId: row.user_id,
      name: row.full_name || row.email,
      email: row.email,
      hasAccess: row.has_access,
    }))
    .sort((a, b) => collator.compare(a.customName ?? "", b.customName ?? ""));
});

// Admins who may be made responsible, per company: active Head Admins plus that
// company's own Company Admins. Head Admin only, since it reads other admins' profiles.
export async function listCandidatesByCompany(companyIds: readonly string[]): Promise<Map<string, Candidate[]>> {
  await requireHeadAdmin();
  const supabase = await createClient();

  const [profiles, heads, companyAdmins] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email").is("deactivated_at", null),
    supabase.from("head_admins").select("user_id"),
    supabase.from("company_admins").select("user_id, company_id"),
  ]);
  if (profiles.error) throw new Error(`Failed to list profiles: ${profiles.error.message}`);
  if (heads.error) throw new Error(`Failed to list head admins: ${heads.error.message}`);
  if (companyAdmins.error) throw new Error(`Failed to list company admins: ${companyAdmins.error.message}`);

  const headIds = new Set(heads.data.map((row) => row.user_id));
  const active = profiles.data
    .map((profile) => ({ id: profile.id, name: profile.full_name || profile.email }))
    .sort((a, b) => collator.compare(a.name, b.name));

  return new Map(
    companyIds.map((companyId) => {
      const own = new Set(companyAdmins.data.filter((row) => row.company_id === companyId).map((row) => row.user_id));
      return [companyId, active.filter((candidate) => headIds.has(candidate.id) || own.has(candidate.id))];
    }),
  );
}

export type MatrixCell = { companyId: string; companyName: string; current: Responsibility | null };
// null = the area doesn't apply to that company (module off, or a custom area it doesn't have).
export type MatrixRow = { key: string; label: string; cells: (MatrixCell | null)[] };

const nameKey = (name: string) => name.toLocaleLowerCase("sv");

// The area × company table for Administration → Ansvariga. Head Admin only.
// Custom areas are rows per company in the database; the same name forms one table row.
export async function getResponsibilityMatrix(): Promise<{
  companies: { id: string; name: string }[];
  fixedRows: (MatrixRow & { area: FixedArea })[];
  customRows: (MatrixRow & { name: string })[];
}> {
  await requireHeadAdmin();
  const companies = await listCompaniesWithModules();
  const perCompany = await Promise.all(companies.map((company) => getResponsibilities(company.id)));
  const cell = (index: number, current: Responsibility | null): MatrixCell => ({
    companyId: companies[index]!.id,
    companyName: companies[index]!.name,
    current,
  });

  // A fixed area gets a cell where the company has the module, or where someone is
  // still set after the module was turned off (so it can be seen and cleared).
  const fixedRows = fixedAreas
    .map((area) => ({
      area,
      key: area,
      label: fixedAreaLabels[area],
      cells: companies.map((company, index) => {
        const current = perCompany[index]!.find((row) => row.area === area) ?? null;
        return isAreaEnabled(area, company.modules) || current ? cell(index, current) : null;
      }),
    }))
    .filter((row) => row.cells.some((c) => c !== null));

  const names = new Map<string, string>();
  for (const row of perCompany.flat()) {
    if (row.area === "other" && row.customName && !names.has(nameKey(row.customName))) {
      names.set(nameKey(row.customName), row.customName);
    }
  }
  const customRows = [...names.values()].sort(collator.compare).map((name) => ({
    name,
    key: nameKey(name),
    label: name,
    cells: companies.map((_, index) => {
      const current =
        perCompany[index]!.find((row) => row.area === "other" && row.customName && nameKey(row.customName) === nameKey(name)) ?? null;
      return current ? cell(index, current) : null;
    }),
  }));

  return { companies: companies.map(({ id, name }) => ({ id, name })), fixedRows, customRows };
}
