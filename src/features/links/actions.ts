"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMfaSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { fetchIcon } from "./icon";
import { linkFormFields, linkSchema } from "./schemas";

// Ids bound to these actions come back from the client, so they are validated
// like any other input. RLS decides whether the caller may touch the company.

export type FormState = {
  status: "idle" | "success" | "error";
  message: string | null;
  values?: Record<string, string>;
};

const ids = z.array(z.uuid());

function dbErrorMessage(error: PostgrestError): string {
  switch (error.code) {
    case "23505":
      return "Det finns redan en länk med det namnet i gruppen.";
    case "23514":
      return "Adressen godtogs inte. Använd en https-adress utan inloggningsuppgifter.";
    case "42501":
      return "Du saknar behörighet att ändra i det här företaget.";
    default:
      console.error("Database write failed", { code: error.code, message: error.message });
      return "Något gick fel. Försök igen.";
  }
}

function readLinkForm(formData: FormData): Record<string, string> {
  return Object.fromEntries(linkFormFields.map((field) => [field, String(formData.get(field) ?? "")]));
}

function revalidate(companyId: string) {
  revalidatePath(`/${companyId}`);
  revalidatePath(`/${companyId}/links`);
}

export async function createLink(companyId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId]).success) return { status: "error", message: "Ogiltig förfrågan." };

  const values = readLinkForm(formData);
  const parsed = linkSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null, values };

  const supabase = await createClient();
  const { error } = await supabase.from("company_links").insert({
    company_id: companyId,
    group_name: parsed.data.groupName,
    name: parsed.data.name,
    url: parsed.data.url,
    icon: await fetchIcon(parsed.data.url),
    icon_checked_at: new Date().toISOString(),
  });
  if (error) return { status: "error", message: dbErrorMessage(error), values };

  revalidate(companyId);
  return { status: "success", message: `Länken ${parsed.data.name} har lagts till.` };
}

export async function updateLink(
  companyId: string,
  linkId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, linkId]).success) return { status: "error", message: "Ogiltig förfrågan." };

  const values = readLinkForm(formData);
  const parsed = linkSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null, values };

  const supabase = await createClient();
  const current = await supabase
    .from("company_links")
    .select("url, icon")
    .eq("company_id", companyId)
    .eq("id", linkId)
    .maybeSingle();
  if (current.error) return { status: "error", message: dbErrorMessage(current.error), values };
  if (!current.data) return { status: "error", message: "Länken hittades inte.", values };
  // Keep the icon, and fetch it again only when the address changed or there was none.
  const keepIcon = current.data.url === parsed.data.url && current.data.icon !== null;
  const iconUpdate = keepIcon ? {} : { icon: await fetchIcon(parsed.data.url), icon_checked_at: new Date().toISOString() };

  const { data, error } = await supabase
    .from("company_links")
    .update({ group_name: parsed.data.groupName, name: parsed.data.name, url: parsed.data.url, ...iconUpdate })
    .eq("company_id", companyId)
    .eq("id", linkId)
    .select("id");
  if (error) return { status: "error", message: dbErrorMessage(error), values };
  if (data.length === 0) return { status: "error", message: "Länken hittades inte.", values };

  revalidate(companyId);
  return { status: "success", message: "Sparat." };
}

const ICON_RETRY_MS = 24 * 60 * 60 * 1000;
const ICON_FILL_LIMIT = 20;

// Called from Översikt when some links have no icon (saved before icons existed, or
// the site was unreachable). Each link is tried at most once a day. True when at
// least one icon was stored, so the page can show it.
export async function fillMissingIcons(companyId: string): Promise<boolean> {
  await requireMfaSession();
  if (!ids.safeParse([companyId]).success) return false;

  const supabase = await createClient();
  const retryBefore = new Date(Date.now() - ICON_RETRY_MS).toISOString();
  const { data, error } = await supabase
    .from("company_links")
    .select("id, url")
    .eq("company_id", companyId)
    .is("icon", null)
    .or(`icon_checked_at.is.null,icon_checked_at.lt.${retryBefore}`)
    .limit(ICON_FILL_LIMIT);
  if (error) throw new Error(`Failed to list links without an icon: ${error.message}`);

  const stored = await Promise.all(
    data.map(async (link) => {
      const icon = await fetchIcon(link.url);
      const { error: updateError } = await supabase
        .from("company_links")
        .update({ icon, icon_checked_at: new Date().toISOString() })
        .eq("company_id", companyId)
        .eq("id", link.id)
        // Never overwrite an icon saved in the meantime.
        .is("icon", null);
      if (updateError) {
        console.error("Storing link icon failed", { code: updateError.code, message: updateError.message });
        return false;
      }
      return icon !== null;
    }),
  );
  if (!stored.includes(true)) return false;

  revalidate(companyId);
  return true;
}

export async function deleteLink(companyId: string, linkId: string): Promise<void> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, linkId]).success) throw new Error("Invalid delete request");

  const supabase = await createClient();
  const { error } = await supabase.from("company_links").delete().eq("company_id", companyId).eq("id", linkId);
  if (error) throw new Error(`Failed to delete link: ${error.message}`);

  revalidate(companyId);
}
