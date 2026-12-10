"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMfaSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { fetchIcon } from "./icon";
import { readLogo } from "./logo";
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
  const logo = await readLogo(formData);
  if ("error" in logo) return { status: "error", message: logo.error, values };

  const supabase = await createClient();
  const { error } = await supabase.from("company_links").insert({
    company_id: companyId,
    group_name: parsed.data.groupName,
    name: parsed.data.name,
    url: parsed.data.url,
    // An uploaded logo wins over the site's own icon.
    icon: logo.icon ?? (await fetchIcon(parsed.data.url)),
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
  const logo = await readLogo(formData);
  if ("error" in logo) return { status: "error", message: logo.error, values };

  const supabase = await createClient();
  const current = await supabase
    .from("company_links")
    .select("url, icon")
    .eq("company_id", companyId)
    .eq("id", linkId)
    .maybeSingle();
  if (current.error) return { status: "error", message: dbErrorMessage(current.error), values };
  if (!current.data) return { status: "error", message: "Länken hittades inte.", values };
  // An uploaded logo wins. Otherwise keep the icon (fetched or uploaded earlier), and
  // fetch it again only when the address changed or there was none.
  const icon =
    logo.icon ??
    (current.data.url === parsed.data.url && current.data.icon ? current.data.icon : await fetchIcon(parsed.data.url));

  const { data, error } = await supabase
    .from("company_links")
    .update({ group_name: parsed.data.groupName, name: parsed.data.name, url: parsed.data.url, icon })
    .eq("company_id", companyId)
    .eq("id", linkId)
    .select("id");
  if (error) return { status: "error", message: dbErrorMessage(error), values };
  if (data.length === 0) return { status: "error", message: "Länken hittades inte.", values };

  revalidate(companyId);
  return { status: "success", message: "Sparat." };
}

export async function deleteLink(companyId: string, linkId: string): Promise<void> {
  await requireMfaSession();
  if (!ids.safeParse([companyId, linkId]).success) throw new Error("Invalid delete request");

  const supabase = await createClient();
  const { error } = await supabase.from("company_links").delete().eq("company_id", companyId).eq("id", linkId);
  if (error) throw new Error(`Failed to delete link: ${error.message}`);

  revalidate(companyId);
}
