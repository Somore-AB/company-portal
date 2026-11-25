"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { moduleLabels, type CompanyModule } from "./labels";

export type ModulesState = { status: "idle" | "success" | "error"; message: string | null };

const modulesSchema = z.array(z.enum(Object.keys(moduleLabels) as [CompanyModule, ...CompanyModule[]]));

// Writes with the caller's session: RLS only lets Head Admins change company_modules.
export async function updateCompanyModules(
  companyId: string,
  _prev: ModulesState,
  formData: FormData,
): Promise<ModulesState> {
  const admin = await getCurrentAdmin();
  if (!admin.isHeadAdmin) return { status: "error", message: "Du saknar behörighet." };
  if (!z.uuid().safeParse(companyId).success) return { status: "error", message: "Ogiltig förfrågan." };

  const parsed = modulesSchema.safeParse(formData.getAll("modules").map(String));
  if (!parsed.success) return { status: "error", message: "Ogiltig modul." };
  const wanted = new Set(parsed.data);

  const supabase = await createClient();
  const { data: current, error: readError } = await supabase
    .from("company_modules")
    .select("module")
    .eq("company_id", companyId);
  if (readError) throw new Error(`Failed to load modules: ${readError.message}`);

  const currentModules = new Set(current.map((row) => row.module));
  const toAdd = [...wanted].filter((module) => !currentModules.has(module));
  const toRemove = [...currentModules].filter((module) => !wanted.has(module));

  if (toAdd.length > 0) {
    const { error } = await supabase
      .from("company_modules")
      .insert(toAdd.map((module) => ({ company_id: companyId, module })));
    if (error) {
      console.error("Enabling modules failed", { code: error.code });
      return { status: "error", message: "Modulerna kunde inte sparas. Försök igen." };
    }
  }
  if (toRemove.length > 0) {
    const { error } = await supabase
      .from("company_modules")
      .delete()
      .eq("company_id", companyId)
      .in("module", toRemove);
    if (error) {
      console.error("Disabling modules failed", { code: error.code });
      return { status: "error", message: "Modulerna kunde inte sparas. Försök igen." };
    }
  }

  revalidatePath("/admin/companies");
  revalidatePath(`/${companyId}`);
  return { status: "success", message: toAdd.length + toRemove.length === 0 ? "Inga ändringar." : "Modulerna har sparats." };
}
