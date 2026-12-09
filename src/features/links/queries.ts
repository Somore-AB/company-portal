import "server-only";
import { createClient } from "@/lib/supabase/server";

// The company_id filter scopes the page to the company in the URL; RLS decides access.

// iconVersion changes when the link is saved, so browsers fetch a new icon.
export type CompanyLink = { id: string; groupName: string; name: string; url: string; host: string; iconVersion: string | null };
export type LinkGroup = { name: string; links: CompanyLink[] };

// Grouped by heading; headings and names in Swedish alphabetical order (column collation).
export async function listLinkGroups(companyId: string): Promise<LinkGroup[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("company_links")
    .select("id, group_name, name, url, icon, updated_at")
    .eq("company_id", companyId)
    .order("group_name")
    .order("name");
  if (error) throw new Error(`Failed to list links: ${error.message}`);

  // "hemsidor" and "Hemsidor" form one group, shown as first written.
  const groups = new Map<string, LinkGroup>();
  for (const row of data) {
    const key = row.group_name.toLocaleLowerCase("sv");
    const group = groups.get(key) ?? { name: row.group_name, links: [] };
    group.links.push({
      id: row.id,
      groupName: row.group_name,
      name: row.name,
      url: row.url,
      host: new URL(row.url).host,
      iconVersion: row.icon ? String(Date.parse(row.updated_at)) : null,
    });
    groups.set(key, group);
  }
  return [...groups.values()];
}

// The stored icon of one link, or null. RLS returns nothing for other companies.
export async function getLinkIcon(companyId: string, linkId: string): Promise<{ type: string; bytes: Buffer } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("company_links")
    .select("icon")
    .eq("company_id", companyId)
    .eq("id", linkId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load link icon: ${error.message}`);
  const match = data?.icon?.match(/^data:(image\/[a-z-]+);base64,([A-Za-z0-9+/]+={0,2})$/);
  return match ? { type: match[1]!, bytes: Buffer.from(match[2]!, "base64") } : null;
}
