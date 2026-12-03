import "server-only";
import { cache } from "react";
import { listCompaniesWithModules } from "@/features/companies/queries";
import { requireHeadAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  customAreaKey,
  fixedAreaLabels,
  fixedAreas,
  isAreaEnabled,
  sortByPosition,
  type FixedArea,
  type ResponsibilityArea,
} from "./labels";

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

export type AreaLabels = Record<FixedArea, string>;

// Display names for the fixed areas: a Head Admin's own name (area_labels) or the
// built-in one. Readable by any signed-in admin; cached per request.
// The order a Head Admin set with ▲/▼ (area key → position). Any admin; cached per request.
export const getAreaPositions = cache(async (): Promise<Map<string, number>> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("area_positions").select("area_key, position");
  if (error) throw new Error(`Failed to load area order: ${error.message}`);
  return new Map(data.map((row) => [row.area_key, row.position]));
});

export const getAreaLabels = cache(async (): Promise<AreaLabels> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("area_labels").select("area, label");
  if (error) throw new Error(`Failed to load area names: ${error.message}`);
  const labels: AreaLabels = { ...fixedAreaLabels };
  for (const row of data) {
    if (row.area !== "other") labels[row.area] = row.label;
  }
  return labels;
});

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


// shown: the area is visible in that company. For a module area that is the module
// (its tab); for a custom area, that the company has it. locked: always shown (Anställda).
export type MatrixCell = {
  companyId: string;
  companyName: string;
  current: Responsibility | null;
  shown: boolean;
  locked: boolean;
};
export type MatrixRow = { key: string; label: string; cells: MatrixCell[] } & (
  | { kind: "fixed"; area: FixedArea }
  | { kind: "custom"; name: string }
);

const nameKey = (name: string) => name.toLocaleLowerCase("sv");

// The area × company table for Administration → Ansvariga: module areas first, then
// custom areas, in one list. Head Admin only. Custom areas are rows per company in
// the database; the same name forms one table row.
export async function getResponsibilityMatrix(): Promise<{ companies: { id: string; name: string }[]; rows: MatrixRow[] }> {
  await requireHeadAdmin();
  const [companies, labels, positions] = await Promise.all([listCompaniesWithModules(), getAreaLabels(), getAreaPositions()]);
  const perCompany = await Promise.all(companies.map((company) => getResponsibilities(company.id)));

  const fixedRows: MatrixRow[] = fixedAreas.map((area) => ({
    kind: "fixed",
    area,
    key: area,
    label: labels[area],
    cells: companies.map((company, index) => ({
      companyId: company.id,
      companyName: company.name,
      current: perCompany[index]!.find((row) => row.area === area) ?? null,
      shown: isAreaEnabled(area, company.modules),
      locked: area === "employees",
    })),
  }));

  const names = new Map<string, string>();
  for (const row of perCompany.flat()) {
    if (row.area === "other" && row.customName && !names.has(nameKey(row.customName))) {
      names.set(nameKey(row.customName), row.customName);
    }
  }
  const customRows: MatrixRow[] = [...names.values()].sort(collator.compare).map((name) => ({
    kind: "custom",
    name,
    key: customAreaKey(name),
    label: name,
    cells: companies.map((company, index) => {
      const current =
        perCompany[index]!.find((row) => row.area === "other" && row.customName && nameKey(row.customName) === nameKey(name)) ?? null;
      return { companyId: company.id, companyName: company.name, current, shown: current !== null, locked: false };
    }),
  }));

  return {
    companies: companies.map(({ id, name }) => ({ id, name })),
    rows: sortByPosition([...fixedRows, ...customRows], (row) => row.key, positions),
  };
}
