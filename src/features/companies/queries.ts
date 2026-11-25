import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { CompanyModule } from "./labels";

const collator = new Intl.Collator("sv");

// RLS returns only the companies the signed-in admin may access.
export async function listCompanies(): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("companies").select("id, name").is("archived_at", null);
  if (error) throw new Error(`Failed to list companies: ${error.message}`);
  return data.sort((a, b) => collator.compare(a.name, b.name));
}

export async function listCompaniesWithModules(): Promise<{ id: string; name: string; modules: CompanyModule[] }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("companies")
    .select("id, name, company_modules(module)")
    .is("archived_at", null);
  if (error) throw new Error(`Failed to list companies: ${error.message}`);
  return data
    .map((row) => ({ id: row.id, name: row.name, modules: row.company_modules.map((m) => m.module) }))
    .sort((a, b) => collator.compare(a.name, b.name));
}

// Cached per request: the company layout and its pages both need it.
export const getCompany = cache(
  async (id: string): Promise<{ id: string; name: string; modules: CompanyModule[] } | null> => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("companies")
      .select("id, name, company_modules(module)")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(`Failed to load company: ${error.message}`);
    if (!data) return null;
    return { id: data.id, name: data.name, modules: data.company_modules.map((m) => m.module) };
  },
);
