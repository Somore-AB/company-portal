import "server-only";
import { cache } from "react";
import { requireHeadAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { ResponsibilityArea } from "./labels";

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
